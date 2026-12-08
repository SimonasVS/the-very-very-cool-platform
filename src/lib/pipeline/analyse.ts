/**
 * Steps 2 and 3 per market: the six analysis modules, then the critic that
 * sets the verdict and turns the riskiest assumptions into cheap tests.
 *
 * All calls share one cached context (playbook + company profile + evidence),
 * so only the short module instruction differs between calls.
 */
import type { GateResult } from "../domain/sufficiency";
import {
  type CompanyProfile,
  type Evidence,
  type HumanJudgement,
  type ModuleId,
  ModuleOutput,
  type ModuleResult,
  VerdictOutput,
} from "../domain/schema";
import { ADVISOR_PLAYBOOK, MODULE_SPECS } from "../domain/theory";
import type { ContextBlock, LLM } from "../llm/types";

export function sharedContext(p: CompanyProfile, market: string, evidence: Evidence[], extra: ContextBlock[] = []): ContextBlock[] {
  const evidenceText = evidence
    .map((e) => `[${e.id}] (${e.topic}${e.verified ? "" : "; UNVERIFIED, no source"}) ${e.claim}${e.sources[0] ? ` (source: ${e.sources[0].title ?? e.sources[0].url})` : ""}`)
    .join("\n");
  return [
    ...extra,
    {
      kind: "text",
      text: `# Company profile (JSON)\n${JSON.stringify(p, null, 2)}\n\n# Target market under analysis\n${market}${
        p.analysisAsOfYear ? ` (as of ${p.analysisAsOfYear}, before launch)` : ""
      }\n\n# Evidence list (cite these ids)\n${evidenceText || "(no evidence found)"}`,
    },
  ];
}

export function moduleTask(moduleId: ModuleId, limitations: string[]): string {
  const s = MODULE_SPECS[moduleId];
  return `Run the "${s.title}" analysis (CAGE dimension: ${s.cage}).

Question: ${s.question}

Look for:
${s.lookFor.map((l) => `- ${l}`).join("\n")}

${limitations.length ? `The user did not provide everything. Work with what you have, lower your confidence where it matters, and do not invent the missing numbers:\n${limitations.map((l) => `- ${l}`).join("\n")}\n` : ""}
Return 2 to 5 findings, the assumptions in the plan that this analysis puts at risk (0 to 3), 1 to 3 fixes (each labelled with its 4Ps innovation type), and one human check: the judgement call that desk research cannot settle and a local person can.
If this area shows no material risk, say so with riskLevel "none" or "low" and keep it short.`;
}

export async function runModule(
  llm: LLM,
  ctx: ContextBlock[],
  moduleId: ModuleId,
  market: string,
  limitations: string[],
): Promise<ModuleResult> {
  const out = await llm.structured({
    system: ADVISOR_PLAYBOOK,
    context: ctx,
    task: moduleTask(moduleId, limitations),
    schema: ModuleOutput,
    effort: "medium",
    label: `module:${market}:${moduleId}`,
  });
  return { ...out, moduleId, market, status: limitations.length ? "limited" : "complete", limitations };
}

export function verdictTask(modules: ModuleResult[], gate: GateResult, judgements: HumanJudgement[], draft?: VerdictOutput): string {
  const moduleSummary = modules.map((m) => ({
    module: m.moduleId,
    status: m.status,
    risk: m.riskLevel,
    cageDistance: m.cageDistance,
    headline: m.headline,
    findings: m.findings,
    assumptionsAtRisk: m.assumptionsAtRisk,
    fixes: m.fixes,
    humanCheck: m.humanCheck,
    limitations: m.limitations,
  }));
  const blocked = gate.modules.filter((m) => m.status === "blocked").map((m) => `${m.moduleId}: missing ${m.missingRequired.join(", ")}`);

  const judgementBlock =
    draft && judgements.length
      ? `\n# Human judgement (people with local knowledge answered your checks; this outranks desk research)\n${judgements
          .map((j) => {
            const q = draft.humanChecks.find((h) => h.id === j.checkId);
            return `- ${q?.question ?? j.checkId}: ${j.answer.toUpperCase()}${j.note ? `. Note: ${j.note}` : ""}`;
          })
          .join("\n")}\n\nYour earlier draft verdict was "${draft.verdict}": ${draft.oneLiner}\nRevise the verdict, risks and tests in light of these answers. Keep the same humanChecks ids and questions.\n`
      : "";

  return `You are the critic. Read the module results below, challenge them (what did they miss, what is overstated), then decide.

# Module results
${JSON.stringify(moduleSummary, null, 2)}
${blocked.length ? `\n# Modules that could not run (missing input)\n${blocked.join("\n")}\n` : ""}${judgementBlock}
# Decide
Verdict, defined by the state of the evidence:
- go: no critical or high risk found; launch as planned, but still watch the risks.
- adapt: we already know what must change; name the changes in adaptations.
- test_first: at least one critical assumption is unverified; run the cheap tests before committing to scale.
- kill: a critical risk is confirmed by evidence and no affordable fix exists; say why in killReasons.

Then:
1. Score the five Rogers attributes for this product in this market (1 to 5, cite evidence ids).
2. Pick the 3 riskiest assumptions across all modules, most dangerous first. For each, design ONE cheap test a small team could start next week. Choose the Houde and Hill prototype type by the question the test answers, and prefer role and look and feel tests before implementation or integration pilots. Give a cost range in the target market's currency, a duration, a success metric with a number, and a kill criterion with a number. Where young customers matter, say how to read their online verdict during the test.
3. List adaptations (4Ps type each) if any are already clear.
4. Write exactly 3 human checks with ids "h1", "h2", "h3": the judgement calls a person with local knowledge must make, each tied to a risky assumption.
5. List modules with no material risk in cleanModules.`;
}

export async function runVerdict(
  llm: LLM,
  ctx: ContextBlock[],
  modules: ModuleResult[],
  gate: GateResult,
  market: string,
  judgements: HumanJudgement[] = [],
  draft?: VerdictOutput,
): Promise<VerdictOutput> {
  return llm.structured({
    system: ADVISOR_PLAYBOOK,
    context: ctx,
    task: verdictTask(modules, gate, judgements, draft),
    schema: VerdictOutput,
    effort: "high",
    label: `verdict:${market}${draft ? ":final" : ""}`,
  });
}

/** Drop evidence ids the model invented: every cited id must exist. */
export function scrubEvidenceIds<T>(value: T, known: Set<string>): T {
  if (Array.isArray(value)) return value.map((v) => scrubEvidenceIds(v, known)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = k === "evidenceIds" && Array.isArray(v) ? v.filter((id) => known.has(id)) : scrubEvidenceIds(v, known);
    }
    return out as T;
  }
  return value;
}
