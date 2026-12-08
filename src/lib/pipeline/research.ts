/**
 * Step 1 per market: desk research with live web search.
 *
 * The model writes its findings as short standalone lines under CAGE headings.
 * Each cited text piece becomes one Evidence item with its sources. Text the
 * model wrote without a citation is kept but marked unverified, so the UI can
 * show it as such and the analysis can weigh it lower.
 */
import type { CompanyProfile, Evidence } from "../domain/schema";
import { ADVISOR_PLAYBOOK } from "../domain/theory";
import type { CitedText, LLM } from "../llm/types";

export const RESEARCH_SECTIONS = [
  "Cultural fit and habits",
  "Prices and willingness to pay",
  "Local competitors and attitude to foreign brands",
  "Rules and regulation",
  "Operations and logistics",
  "Young customers and online sentiment",
] as const;

export function researchPrompt(p: CompanyProfile, market: string): string {
  const asOf = p.analysisAsOfYear
    ? `\nIMPORTANT: analyse the market as it was in ${p.analysisAsOfYear}, before launch. Prefer sources about that period. Do NOT report anything about ${p.company.name || "this company"}'s own later results in ${market}: we are testing whether the problems were visible beforehand.\n`
    : "";
  return `Research ${market} as a market for this product. Use web search. Be concrete: name local competitors, real prices, real habits, real rules.
${asOf}
Product: ${p.product.name || "(unnamed)"}: ${p.product.description}
Why people buy it at home (${p.company.homeCountry || "home market"}): ${p.product.coreValue || "not stated"}
Home usage habit: ${p.customers.homeUsageHabit || "not stated"}
Industry: ${p.company.industry || "not stated"}
Price at home: ${fmtMoney(p.pricing.homePrice)}; planned local price: ${fmtMoney(p.pricing.plannedLocalPrice)}
Planned entry: ${p.entry.mode ?? "not stated"}${p.targetMarkets.find((m) => m.country === market)?.cities.length ? `; cities: ${p.targetMarkets.find((m) => m.country === market)!.cities.join(", ")}` : ""}

Write your answer as exactly these sections, each a markdown heading "## <name>":
${RESEARCH_SECTIONS.map((s) => `- ${s}`).join("\n")}

Under each heading, write 3 to 6 findings. Each finding is ONE standalone sentence that makes sense on its own, with a number or a name where possible, on its own line starting with "- ". Only state what your sources support. If you could not find evidence for something, write one line saying what is unknown. No introduction and no conclusion.`;
}

function fmtMoney(m: CompanyProfile["pricing"]["homePrice"]) {
  return m ? `${m.amount} ${m.currency} ${m.unit}` : "not stated";
}

/** Turn the model's cited text pieces into Evidence items. Pure: unit tested. */
export function toEvidence(pieces: CitedText[], market: string, opts: { hindsightTerms?: string[] } = {}): Evidence[] {
  const out: Evidence[] = [];
  let topic = "General";
  let n = 0;
  const marketKey = market.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 3) || "mkt";
  const add = (claim: string, sources: Evidence["sources"]) => {
    const clean = claim.replace(/^[-*•\s]+/, "").replace(/\s+/g, " ").trim();
    if (clean.length < 12) return;
    out.push({ id: `${marketKey}-${++n}`, market, topic, claim: clean, sources, verified: sources.length > 0 });
  };

  // Cited pieces are usually fragments of a line; uncited pieces carry headings,
  // bullets and connecting text. Rebuild lines, keeping citations attached.
  let buffer = "";
  let bufferSources: Evidence["sources"] = [];
  const flush = () => {
    if (buffer.trim()) add(buffer, dedupeSources(bufferSources));
    buffer = "";
    bufferSources = [];
  };

  for (const piece of pieces) {
    const parts = piece.text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) flush();
      const heading = part.match(/^\s*#{1,6}\s+(.*)$/);
      if (heading) {
        flush();
        topic = heading[1].trim();
        return;
      }
      buffer += part;
      if (piece.citations.length && part.trim()) bufferSources.push(...piece.citations);
    });
  }
  flush();

  const terms = (opts.hindsightTerms ?? []).map((t) => t.toLowerCase()).filter((t) => t.length > 2);
  return terms.length ? out.filter((e) => !terms.some((t) => e.claim.toLowerCase().includes(t))) : out;
}

function dedupeSources(s: Evidence["sources"]): Evidence["sources"] {
  const seen = new Set<string>();
  return s.filter((x) => (seen.has(x.url + x.quote) ? false : (seen.add(x.url + x.quote), true)));
}

export async function researchMarket(llm: LLM, p: CompanyProfile, market: string): Promise<Evidence[]> {
  const pieces = await llm.research({
    system: ADVISOR_PLAYBOOK,
    prompt: researchPrompt(p, market),
    maxSearches: Number(process.env.MAX_SEARCHES_PER_MARKET || 8),
    label: `research:${market}`,
  });
  // Hindsight guard for "what if" runs set in the past: drop claims naming the company.
  const hindsightTerms = p.analysisAsOfYear && p.company.name ? [p.company.name] : [];
  return toEvidence(pieces, market, { hindsightTerms });
}
