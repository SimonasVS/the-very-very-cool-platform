/**
 * Step 1 per market: desk research with live web search.
 *
 * The model writes its findings as short standalone lines under fixed
 * headings. Each line becomes one Evidence item with the sources cited for it.
 * A line written without a citation is kept but marked unverified, so the UI
 * can show it as such and the analysis can weigh it lower.
 */
import type { CompanyProfile, Evidence } from "../domain/schema";
import { advisorPlaybook } from "../domain/theory";
import { BOUNDARY, type CitedText, type LLM } from "../llm/types";

export const RESEARCH_SECTIONS = [
  "Cultural fit and habits",
  "Prices and willingness to pay",
  "Local competitors and attitude to foreign brands",
  "Foreign brands that entered before",
  "Rules and regulation",
  "Operations and logistics",
  "Young customers and online sentiment",
  "Evidence against our concerns",
] as const;

/** For runs set in the past, the company is anonymised so the search does not surface its later fate. */
export function researchSubject(p: CompanyProfile): { name: string; anonymised: boolean } {
  if (p.analysisAsOfYear) return { name: `a ${p.company.homeCountry || "foreign"} ${p.company.industry || "company"} brand`.toLowerCase(), anonymised: true };
  return { name: p.product.name || p.company.name || "the product", anonymised: false };
}

export function researchPrompt(p: CompanyProfile, market: string): string {
  const subject = researchSubject(p);
  const cities = p.targetMarkets.find((m) => m.country === market)?.cities ?? [];
  const asOf = p.analysisAsOfYear
    ? `\nIMPORTANT: analyse ${market} as it was in ${p.analysisAsOfYear}, before this launch. Prefer sources about that period and earlier. Ignore anything about later events.\n`
    : "";
  return `Research ${market} as a market for ${subject.name}. Use web search. Be concrete: name local competitors, real prices in local currency, real habits, real rules.
${asOf}
Product: ${p.product.description}
Why people buy it at home (${p.company.homeCountry || "home market"}): ${p.product.coreValue || "not stated"}
Home usage habit: ${p.customers.homeUsageHabit || "not stated"}
Industry: ${p.company.industry || "not stated"}
Price at home: ${fmtMoney(p.pricing.homePrice)}; planned local price: ${fmtMoney(p.pricing.plannedLocalPrice)}
Planned entry: ${p.entry.mode ?? "not stated"}${cities.length ? `; cities: ${cities.join(", ")}` : ""}

Write your answer as exactly these sections, each a markdown heading "## <name>":
${RESEARCH_SECTIONS.map((s) => `- ${s}`).join("\n")}

Under each heading, write 2 to 5 findings. Each finding is ONE standalone sentence that makes sense on its own, with a number or a name where possible, on its own line starting with "- ". End every finding with the page it came from as a markdown link, like this: "- Claim sentence. [Publisher or page title](https://full.url/page)". A finding without a link is shown to the user as unverified. Only state what your sources support. If you could not find evidence for something, write one line saying what is unknown. In "Evidence against our concerns", list anything suggesting the product could do well here. No introduction and no conclusion.`;
}

function fmtMoney(m: CompanyProfile["pricing"]["homePrice"]) {
  return m ? `${m.amount} ${m.currency} ${m.unit}` : "not stated";
}

/**
 * Turn the model's cited text pieces into Evidence items. Pure and unit tested.
 * `BOUNDARY` pieces (a search or a resume happened between text) always end a line.
 */
export function toEvidence(pieces: CitedText[], market: string, opts: { idPrefix?: string; hindsightTerms?: string[] } = {}): Evidence[] {
  const out: Evidence[] = [];
  let topic = "General";
  let n = 0;
  const prefix = opts.idPrefix ?? "m1";

  let buffer = "";
  let bufferSources: Evidence["sources"] = [];
  const flush = () => {
    const { text, links } = splitInlineSources(buffer.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, ""));
    const claim = text.replace(/\s+/g, " ").trim();
    const sources = dedupeSources([...bufferSources, ...links]);
    if (claim.length >= 12) out.push({ id: `${prefix}-${++n}`, market, topic, claim, sources, verified: sources.length > 0 });
    buffer = "";
    bufferSources = [];
  };

  for (const piece of pieces) {
    if (piece === BOUNDARY || piece.text === BOUNDARY.text) {
      flush();
      continue;
    }
    const parts = piece.text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) flush();
      // A heading only counts at the start of a line, in uncited text.
      const heading = buffer.trim() === "" && piece.citations.length === 0 ? part.match(/^\s*#{1,6}\s+(.*)$/) : null;
      if (heading) {
        topic = heading[1].trim();
        return;
      }
      buffer += part;
      if (piece.citations.length && part.trim()) bufferSources.push(...piece.citations);
    });
  }
  flush();

  const terms = (opts.hindsightTerms ?? []).map((t) => t.toLowerCase()).filter((t) => t.length > 2);
  if (!terms.length) return out;
  const mentions = (e: Evidence) =>
    [e.claim, ...e.sources.flatMap((s) => [s.title ?? "", s.quote, s.url])].some((text) => terms.some((t) => text.toLowerCase().includes(t)));
  return out.filter((e) => !mentions(e));
}

/**
 * With dynamic web search the model sometimes writes its sources as markdown
 * links ("[Source: [Title](https://...)]") instead of attaching citations.
 * Take those links out of the claim and keep them as sources.
 */
export function splitInlineSources(raw: string): { text: string; links: Evidence["sources"] } {
  const links: Evidence["sources"] = [];
  const linkRe = /\[([^\[\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const collect = (chunk: string) => {
    for (const m of chunk.matchAll(linkRe)) links.push({ url: m[2], title: m[1].trim(), quote: "" });
  };
  // "[Source: ...]" / "[Sources: ...]" blocks are removed whole.
  let text = raw.replace(/\s*\[Sources?:\s*((?:[^\[\]]|\[[^\[\]]*\])*)\]/gi, (_all, inner: string) => {
    collect(inner);
    return "";
  });
  // Any other link keeps its words in the claim.
  text = text.replace(linkRe, (_all, title: string, url: string) => {
    links.push({ url, title: title.trim(), quote: "" });
    return title;
  });
  return { text, links };
}

function dedupeSources(s: Evidence["sources"]): Evidence["sources"] {
  const seen = new Set<string>();
  return s.filter((x) => (seen.has(x.url) ? false : (seen.add(x.url), true)));
}

/** Words that identify the company, for the hindsight guard. Drops legal suffixes. */
export function hindsightTerms(p: CompanyProfile): string[] {
  if (!p.analysisAsOfYear) return [];
  const words = [p.company.name, p.product.name]
    .join(" ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 3 && !/^(inc|corp|corporation|company|limited|ltd|group|coffee|coffeehouse|holdings|home|store|stores|shop|shops|market|retail|supercenter|superstore|warehouse|improvement|discount)$/i.test(w));
  return [...new Set(words)];
}

export async function researchMarket(llm: LLM, p: CompanyProfile, market: string, idPrefix: string, label: string): Promise<Evidence[]> {
  const pieces = await llm.research({
    system: advisorPlaybook({ asOfYear: p.analysisAsOfYear }),
    prompt: researchPrompt(p, market),
    maxSearches: Number(process.env.MAX_SEARCHES_PER_MARKET || 12),
    label,
  });
  return toEvidence(pieces, market, { idPrefix, hindsightTerms: hindsightTerms(p) });
}
