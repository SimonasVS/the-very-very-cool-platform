/**
 * Orchestrates a full analysis run and emits progress events.
 *
 * Per market (markets run in parallel):
 *   research -> first module (writes the prompt cache) -> remaining modules in
 *   parallel (read the cache) -> critic verdict (draft, awaiting human checks).
 * Then `applyJudgements` re-runs only the verdict once a person has answered
 * the three human checks (the jagged frontier hand-off).
 */
import { randomUUID } from "node:crypto";
import { evaluateGate } from "../domain/sufficiency";
import {
  type BlockedModule,
  type CompanyProfile,
  type HumanJudgement,
  type MarketReport,
  MODULE_IDS,
  type ModuleResult,
  type ProvenanceMap,
  type Report,
  type RunEvent,
} from "../domain/schema";
import type { CostTracker } from "../llm/cost";
import type { ContextBlock, LLM } from "../llm/types";
import { runModule, runVerdict, scrubEvidenceIds, sharedContext } from "./analyse";
import { researchMarket } from "./research";

export type Emit = (e: RunEvent) => void;

export class InsufficientInputError extends Error {
  constructor(public missing: string[]) {
    super(`Add these before running: ${missing.join(", ")}.`);
  }
}

export async function runAnalysis(opts: {
  llm: LLM;
  tracker: CostTracker;
  profile: CompanyProfile;
  provenance: ProvenanceMap;
  files?: ContextBlock[];
  emit: Emit;
  mode: Report["mode"];
}): Promise<Report> {
  const { llm, tracker, profile, emit } = opts;
  const gate = evaluateGate(profile);
  if (!gate.canRun) throw new InsufficientInputError(gate.missingHardMinimum);

  const markets = profile.targetMarkets.map((m) => m.country).filter(Boolean);

  const marketReports = await Promise.all(
    markets.map(async (market): Promise<MarketReport> => {
      emit({ type: "stage", market, stage: "research", message: `Researching ${market}` });
      const evidence = await researchMarket(llm, profile, market);
      for (const e of evidence.filter((x) => x.verified).slice(0, 12)) {
        emit({ type: "finding", market, claim: e.claim, source: e.sources[0] ? { url: e.sources[0].url, title: e.sources[0].title } : undefined });
      }
      emit({ type: "cost", usd: tracker.cost.usd });

      const ctx = sharedContext(profile, market, evidence, opts.files);
      const known = new Set(evidence.map((e) => e.id));
      const runnable = gate.modules.filter((g) => g.status !== "blocked");
      const blocked: BlockedModule[] = gate.modules
        .filter((g) => g.status === "blocked")
        .map((g) => ({ moduleId: g.moduleId, market, status: "blocked" as const, missing: g.missingRequired }));
      blocked.forEach((b) => emit({ type: "blocked", market, moduleId: b.moduleId, missing: b.missing }));

      emit({ type: "stage", market, stage: "modules", message: `Analysing ${market} through ${runnable.length} lenses` });
      const runOne = async (g: (typeof runnable)[number]) => {
        const r = scrubEvidenceIds(await runModule(llm, ctx, g.moduleId, market, g.limitations), known);
        emit({ type: "module", market, moduleId: r.moduleId, headline: r.headline, riskLevel: r.riskLevel, status: r.status });
        emit({ type: "cost", usd: tracker.cost.usd });
        return r;
      };
      const [first, ...rest] = runnable;
      const modules: ModuleResult[] = first ? [await runOne(first), ...(await Promise.all(rest.map(runOne)))] : [];
      modules.sort((a, b) => MODULE_IDS.indexOf(a.moduleId) - MODULE_IDS.indexOf(b.moduleId));

      emit({ type: "stage", market, stage: "verdict", message: `Weighing the risks for ${market}` });
      const draftVerdict = scrubEvidenceIds(await runVerdict(llm, ctx, modules, gate, market), known);
      emit({ type: "verdict", market, verdict: draftVerdict.verdict, oneLiner: draftVerdict.oneLiner, final: false });
      emit({ type: "cost", usd: tracker.cost.usd });

      return { market, evidence, modules, blocked, draftVerdict, finalVerdict: null, judgements: [] };
    }),
  );

  return {
    runId: randomUUID(),
    createdAt: new Date().toISOString(),
    mode: opts.mode,
    profile,
    provenance: opts.provenance,
    markets: marketReports,
    cost: tracker.cost,
  };
}

/** Re-run only the critic with the human answers. Cheap: the context is cached. */
export async function applyJudgements(opts: {
  llm: LLM;
  tracker: CostTracker;
  report: Report;
  market: string;
  judgements: HumanJudgement[];
  emit: Emit;
}): Promise<Report> {
  const { llm, report, market, judgements, emit } = opts;
  const mr = report.markets.find((m) => m.market === market);
  if (!mr) throw new Error(`No market "${market}" in this report.`);

  emit({ type: "stage", market, stage: "judgement", message: "Updating the verdict with your local judgement" });
  const gate = evaluateGate(report.profile);
  const ctx = sharedContext(report.profile, market, mr.evidence);
  const known = new Set(mr.evidence.map((e) => e.id));
  const finalVerdict = scrubEvidenceIds(await runVerdict(llm, ctx, mr.modules, gate, market, judgements, mr.draftVerdict), known);
  emit({ type: "verdict", market, verdict: finalVerdict.verdict, oneLiner: finalVerdict.oneLiner, final: true });

  const cost = {
    inputTokens: report.cost.inputTokens + opts.tracker.cost.inputTokens,
    outputTokens: report.cost.outputTokens + opts.tracker.cost.outputTokens,
    cacheReadTokens: report.cost.cacheReadTokens + opts.tracker.cost.cacheReadTokens,
    cacheWriteTokens: report.cost.cacheWriteTokens + opts.tracker.cost.cacheWriteTokens,
    webSearches: report.cost.webSearches + opts.tracker.cost.webSearches,
    usd: report.cost.usd + opts.tracker.cost.usd,
  };
  return {
    ...report,
    cost,
    markets: report.markets.map((m) => (m.market === market ? { ...m, finalVerdict, judgements } : m)),
  };
}
