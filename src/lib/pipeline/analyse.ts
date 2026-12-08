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
  ROGERS_KEYS,
  VerdictDecision,
  type VerdictOutput,
  VerdictPlan,
} from "../domain/schema";
import { advisorPlaybook, MODULE_SPECS } from "../domain/theory";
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
Return 2 to 5 findings, the assumptions in the plan that this analysis puts at risk (0 to 3), 1 to 3 fixes (each labelled with its 4Ps innovation type, and flag any that would change something the company said must stay the same), the early warning signal to watch after launch, and one human check: the judgement call that desk research cannot settle and a local person can.
If this area shows no material risk, say so with riskLevel "none" or "low" and keep it short.`;
}

export async function runModule(
  llm: LLM,
  ctx: ContextBlock[],
  moduleId: ModuleId,
  market: string,
  limitations: string[],
  opts: { asOfYear: number | null; label: string },
): Promise<ModuleResult> {
  const out = await llm.structured({
    system: advisorPlaybook({ asOfYear: opts.asOfYear }),
    context: ctx,
    task: moduleTask(moduleId, limitations),
    schema: ModuleOutput,
    effort: "medium",
    label: opts.label,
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
          .join("\n")}\n\nYour earlier draft verdict was "${draft.verdict}": ${draft.oneLiner}\nRevise the verdict and risks in light of these answers.\n`
      : "";

  return `You are the critic. Read the module results below, challenge them (what did they miss, what is overstated), then decide.

# Module results
${JSON.stringify(moduleSummary, null, 2)}
${blocked.length ? `\n# Modules that could not run (missing input)\n${blocked.join("\n")}\n` : ""}${judgementBlock}
# Decide
First write your critique: what the modules missed, what they overstated, and a direct challenge to the founder's "why it will work" and to what they said must stay the same.

Then:
1. Score the five Rogers attributes for this product in this market (1 to 5, cite evidence ids).
2. Pick the 3 riskiest assumptions across all modules, most dangerous first, and name the Rogers attribute each one most threatens. (The cheap tests for them come in a later step.)
3. List adaptations (4Ps type each) if any are already clear.
4. List modules with no material risk in cleanModules.
5. Say the most the company should commit now, before the tests pass, and the next gate: what must be proven before committing more. If the profile gives a maximum affordable loss, keep the commitment and the test costs well inside it; if it gives a success target or a decision date, tie the kill lines and the plan to them.
6. Only then decide the verdict, by the state of the evidence, in this order of precedence:
   - kill: a critical risk is confirmed by evidence and no affordable fix exists. Say whether the plan or scale should die (this_plan) or the market itself (this_market), and why in killReasons.
   - test_first: at least one critical or high assumption is still unverified; run the cheap tests before committing to scale.
   - adapt: the risks are known and the changes that fix them are clear; name them in adaptations.
   - go: no critical or high risk; launch as planned, but still watch the early warning signals.
   Set confidence lower when much of the evidence is unverified or modules were limited or missing.`;
}

export function planTask(decision: VerdictDecision): string {
  const risks = decision.riskyAssumptions.map((a, i) => `${i + 1}. ${a.assumption} (${a.severity}, ${a.evidenceState}, threatens ${a.rogersAttribute})`).join("\n");
  return `The critic has decided. Verdict: ${decision.verdict}. ${decision.oneLiner}
Most to commit now: ${decision.maxCommitmentNow}
Next gate: ${decision.nextGate}

# Risky assumptions, most dangerous first
${risks || "(none)"}

# Your job
1. For each risky assumption above, in the same order, design ONE cheap test a small team could start next week:
   - Choose the Houde and Hill prototype type by the question the test answers. Prefer role and look and feel tests before implementation or integration pilots.
   - Measure behaviour (pre-orders, paid trials, repeat visits), not stated intent. Name the sample and the place.
   - Give a cost range in the target market's currency that is a small fraction of the launch budget, a duration, a success metric with a number, a kill criterion with a number, and a local benchmark where one exists.
   - If the profile gives a maximum affordable loss, keep test costs well inside it; if it gives a success target or a decision date, tie the kill lines to them.
   - Where young customers matter, say how to count their online verdict during the test (posts and sentiment ratio within 7 to 14 days).
2. Write exactly 3 human checks with ids "h1", "h2", "h3": the judgement calls a person with local knowledge must make, each tied to one risky assumption. These are the things desk research cannot settle.
3. Write the Monday plan: 3 to 5 actions for the next 7 days, in order, each with an owner role and what to spend. Start the first tests in it.`;
}

/** Join the two critic answers into one verdict. Tests pair with risks by order. */
export function mergeVerdict(d: VerdictDecision, p: VerdictPlan): VerdictOutput {
  const rogers = Object.fromEntries(
    ROGERS_KEYS.map((k) => {
      const r = d.rogers.find((x) => x.attribute === k);
      return [k, r ? { score: r.score, rationale: r.rationale, evidenceIds: r.evidenceIds } : { score: 3, rationale: "Not assessed.", evidenceIds: [] }];
    }),
  ) as VerdictOutput["rogers"];
  const riskyAssumptions = d.riskyAssumptions.slice(0, p.tests.length).map((a, i) => ({ ...a, test: p.tests[i] }));
  if (d.riskyAssumptions.length > 0 && riskyAssumptions.length === 0) throw new Error("The test plan came back empty.");
  const { rogers: _r, riskyAssumptions: _a, ...rest } = d;
  return { ...rest, rogers, riskyAssumptions, humanChecks: p.humanChecks, mondayPlan: p.mondayPlan };
}

export async function runVerdict(
  llm: LLM,
  ctx: ContextBlock[],
  modules: ModuleResult[],
  gate: GateResult,
  judgements: HumanJudgement[],
  draft: VerdictOutput | undefined,
  opts: { asOfYear: number | null; label: string },
): Promise<VerdictOutput> {
  const system = advisorPlaybook({ asOfYear: opts.asOfYear });
  const decision = await llm.structured({
    system,
    context: ctx,
    task: verdictTask(modules, gate, judgements, draft),
    schema: VerdictDecision,
    effort: "high",
    label: opts.label,
  });
  const plan = await llm.structured({
    system,
    context: ctx,
    task: planTask(decision),
    schema: VerdictPlan,
    effort: "medium",
    label: `${opts.label}:plan`,
  });
  // After local checks, keep the questions people actually answered.
  return normaliseVerdict(mergeVerdict(decision, draft ? { ...plan, humanChecks: draft.humanChecks } : plan));
}

/**
 * Make the verdict safe for the UI and consistent with its own evidence:
 * exactly three human checks with ids h1 to h3, at most three risky
 * assumptions, and never "go" while a critical or high assumption is unverified.
 */
export function normaliseVerdict(v: VerdictOutput): VerdictOutput {
  const humanChecks = v.humanChecks.slice(0, 3).map((h, i) => ({ ...h, id: `h${i + 1}` }));
  while (humanChecks.length < 3) {
    const a = v.riskyAssumptions[humanChecks.length];
    humanChecks.push({
      id: `h${humanChecks.length + 1}`,
      question: a ? `Does this hold locally: ${a.assumption}?` : "Is there anything a local would see that this analysis missed?",
      whyAICannotJudge: "Desk research cannot replace lived local knowledge.",
      whoToAsk: "Someone who lives in and buys in this market",
      relatedAssumption: a?.assumption ?? "",
    });
  }
  const riskyAssumptions = v.riskyAssumptions.slice(0, 3);
  const unverifiedSerious = riskyAssumptions.some((a) => a.evidenceState === "unverified" && a.severity !== "medium");
  const verdict = v.verdict === "go" && unverifiedSerious ? "test_first" : v.verdict;
  return { ...v, humanChecks, riskyAssumptions, verdict, killScope: verdict === "kill" ? (v.killScope === "none" ? "this_plan" : v.killScope) : "none" };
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
