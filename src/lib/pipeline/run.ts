/**
 * Orchestrates a full analysis run and emits progress events.
 *
 * Per market (markets run in parallel, at most MAX_MARKETS):
 *   research -> first module (writes the prompt cache) -> remaining modules in
 *   parallel (read the cache) -> critic verdict (draft, awaiting human checks).
 * A failed module or market never sinks the run: it is recorded as failed and
 * the rest of the report is still saved. Then `applyJudgements` re-runs only the
 * verdict once a person has answered the three human checks (the jagged
 * frontier hand-off).
 */
import { randomUUID } from "node:crypto";
import { evaluateGate } from "../domain/sufficiency";
import {
  type BlockedModule,
  type CompanyProfile,
  type FailedModule,
  type HumanJudgement,
  type MarketReport,
  MODULE_IDS,
  type ModuleResult,
  type ProvenanceMap,
  type Report,
  type RunEvent,
} from "../domain/schema";
import { BudgetExceededError, type CostTracker } from "../llm/cost";
import type { ContextBlock, LLM } from "../llm/types";
import { runModule, runVerdict, scrubEvidenceIds, sharedContext } from "./analyse";
import { researchMarket } from "./research";

export type Emit = (e: RunEvent) => void;

export const MAX_MARKETS = 3;

export class InsufficientInputError extends Error {
  constructor(public missing: string[]) {
    super(`Add these before running: ${missing.join(", ")}.`);
  }
}

/** Stable call labels: recordings and replays depend on them. */
export const labels = {
  research: (i: number) => `m${i + 1}:research`,
  module: (i: number, id: string) => `m${i + 1}:module:${id}`,
  verdict: (i: number) => `m${i + 1}:verdict`,
  final: (i: number) => `m${i + 1}:verdict:final`,
};

export function uniqueMarkets(p: CompanyProfile): string[] {
  const seen = new Set<string>();
  return p.targetMarkets
    .map((m) => m.country.trim())
    .filter((c) => c && !seen.has(c.toLowerCase()) && (seen.add(c.toLowerCase()), true))
    .slice(0, MAX_MARKETS);
}

const reason = (e: unknown) => (e instanceof Error ? e.message : "Unknown error");
const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export async function runAnalysis(opts: {
  llm: LLM;
  tracker: CostTracker;
  profile: CompanyProfile;
  provenance: ProvenanceMap;
  files?: ContextBlock[];
  emit: Emit;
  mode: Report["mode"];
  runId?: string;
}): Promise<Report> {
  const { llm, tracker, profile, emit } = opts;
  const gate = evaluateGate(profile);
  if (!gate.canRun) throw new InsufficientInputError(gate.missingHardMinimum);

  const runId = opts.runId ?? randomUUID();
  const markets = uniqueMarkets(profile);
  const runnable = gate.modules.filter((g) => g.status !== "blocked");
  // research + modules + verdict, per market
  const totalSteps = markets.length * (runnable.length + 2);
  let step = 0;
  const tick = () => emit({ type: "progress", step: ++step, totalSteps, percent: Math.round((step / totalSteps) * 100) });
  const asOfYear = profile.analysisAsOfYear;

  emit({ type: "run_started", runId, markets, modulesPlanned: runnable.map((g) => g.moduleId), totalSteps });

  const settled = await Promise.allSettled(
    markets.map(async (market, mi): Promise<MarketReport> => {
      emit({ type: "stage", market, stage: "research", message: `Researching ${market}` });
      const evidence = await researchMarket(llm, profile, market, `m${mi + 1}`, labels.research(mi));
      for (const e of [...evidence.filter((x) => x.verified), ...evidence.filter((x) => !x.verified)].slice(0, 16)) {
        const s = e.sources[0];
        emit({ type: "finding", market, claim: e.claim, topic: e.topic, verified: e.verified, source: s ? { url: s.url, title: s.title, domain: domainOf(s.url) } : undefined });
      }
      tick();
      emit({ type: "cost", usd: tracker.cost.usd });

      const ctx = sharedContext(profile, market, evidence, opts.files);
      const known = new Set(evidence.map((e) => e.id));
      const blocked: BlockedModule[] = gate.modules
        .filter((g) => g.status === "blocked")
        .map((g) => ({ moduleId: g.moduleId, market, status: "blocked" as const, missing: g.missingRequired }));
      blocked.forEach((b) => emit({ type: "blocked", market, moduleId: b.moduleId, missing: b.missing }));

      emit({ type: "stage", market, stage: "modules", message: `Analysing ${market} through ${runnable.length} lenses` });
      const failed: FailedModule[] = [];
      const runOne = async (g: (typeof runnable)[number]): Promise<ModuleResult | null> => {
        emit({ type: "module_start", market, moduleId: g.moduleId });
        try {
          const r = scrubEvidenceIds(await runModule(llm, ctx, g.moduleId, market, g.limitations, { asOfYear, label: labels.module(mi, g.moduleId) }), known);
          const top = [...r.assumptionsAtRisk].sort((a, b) => sev(b.severity) - sev(a.severity))[0];
          emit({ type: "module", market, moduleId: r.moduleId, headline: r.headline, riskLevel: r.riskLevel, status: r.status, topAssumption: top?.assumption ?? null });
          return r;
        } catch (e) {
          failed.push({ moduleId: g.moduleId, market, status: "failed", reason: reason(e) });
          emit({ type: "module_failed", market, moduleId: g.moduleId, reason: reason(e) });
          return null;
        } finally {
          tick();
          emit({ type: "cost", usd: tracker.cost.usd });
        }
      };
      const [first, ...rest] = runnable;
      const results = first ? [await runOne(first), ...(await Promise.all(rest.map(runOne)))] : [];
      const modules = results.filter((r): r is ModuleResult => r !== null);
      modules.sort((a, b) => MODULE_IDS.indexOf(a.moduleId) - MODULE_IDS.indexOf(b.moduleId));
      if (modules.length === 0) throw new Error("None of the analyses could finish.");

      emit({ type: "stage", market, stage: "verdict", message: `Weighing the risks for ${market}` });
      const draftVerdict = scrubEvidenceIds(await runVerdict(llm, ctx, modules, gate, [], undefined, { asOfYear, label: labels.verdict(mi) }), known);
      tick();
      emit({ type: "verdict", market, verdict: draftVerdict.verdict, oneLiner: draftVerdict.oneLiner, final: false });
      emit({ type: "cost", usd: tracker.cost.usd });

      return { market, evidence, modules, blocked, failed, draftVerdict, finalVerdict: null, judgements: [] };
    }),
  );

  const marketReports: MarketReport[] = [];
  const failedMarkets: Report["failedMarkets"] = [];
  settled.forEach((s, i) => {
    if (s.status === "fulfilled") marketReports.push(s.value);
    else {
      failedMarkets.push({ market: markets[i], reason: reason(s.reason) });
      emit({
        type: "error",
        market: markets[i],
        message: `${markets[i]}: ${reason(s.reason)}`,
        code: s.reason instanceof BudgetExceededError ? "budget_exceeded" : "market_failed",
        retryable: !(s.reason instanceof BudgetExceededError),
      });
    }
  });

  return {
    runId,
    createdAt: new Date().toISOString(),
    mode: opts.mode,
    profile,
    provenance: opts.provenance,
    markets: marketReports,
    failedMarkets,
    cost: { ...tracker.cost },
  };
}

const sev = (s: string) => ["low", "medium", "high", "critical"].indexOf(s);

/** Re-run only the critic with the human answers. */
export async function applyJudgements(opts: {
  llm: LLM;
  tracker: CostTracker;
  report: Report;
  market: string;
  judgements: HumanJudgement[];
  emit: Emit;
}): Promise<Report> {
  const { llm, report, market, judgements, emit } = opts;
  const mi = report.markets.findIndex((m) => m.market === market);
  if (mi < 0) throw new Error(`No market "${market}" in this report.`);
  const mr = report.markets[mi];
  // Labels follow the market's position in the original run, which uniqueMarkets defines.
  const labelIndex = uniqueMarkets(report.profile).indexOf(market);

  emit({ type: "stage", market, stage: "judgement", message: "Updating the verdict with your local judgement" });
  const gate = evaluateGate(report.profile);
  const ctx = sharedContext(report.profile, market, mr.evidence);
  const known = new Set(mr.evidence.map((e) => e.id));
  const finalVerdict = scrubEvidenceIds(
    await runVerdict(llm, ctx, mr.modules, gate, judgements, mr.draftVerdict, {
      asOfYear: report.profile.analysisAsOfYear,
      label: labels.final(labelIndex < 0 ? mi : labelIndex),
    }),
    known,
  );
  emit({ type: "verdict", market, verdict: finalVerdict.verdict, oneLiner: finalVerdict.oneLiner, final: true });

  const add = opts.tracker.cost;
  const cost = {
    inputTokens: report.cost.inputTokens + add.inputTokens,
    outputTokens: report.cost.outputTokens + add.outputTokens,
    cacheReadTokens: report.cost.cacheReadTokens + add.cacheReadTokens,
    cacheWriteTokens: report.cost.cacheWriteTokens + add.cacheWriteTokens,
    webSearches: report.cost.webSearches + add.webSearches,
    usd: report.cost.usd + add.usd,
  };
  return { ...report, cost, markets: report.markets.map((m, i) => (i === mi ? { ...m, finalVerdict, judgements } : m)) };
}
