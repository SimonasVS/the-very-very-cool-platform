/**
 * Core domain model for the fit check pipeline.
 *
 * Everything the AI produces is validated against these schemas, so the UI can
 * rely on the shape and every claim can be traced back to evidence or to the
 * user's own data.
 */
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Intake: what the company tells us                                   */
/* ------------------------------------------------------------------ */

export const ENTRY_MODES = [
  "wholly_owned",
  "joint_venture",
  "franchise",
  "licensing",
  "export_distributor",
  "ecommerce_direct",
  "acquire_local",
  "invest_in_local",
  "undecided",
] as const;

export const MUST_STAY_SAME = [
  "product_recipe_or_spec",
  "brand_name",
  "price_tier",
  "store_or_channel_format",
  "customer_experience",
  "supply_chain",
  "none",
] as const;

export const PRODUCT_FORMS = ["physical", "digital", "service", "mixed"] as const;

export const Money = z.object({
  amount: z.number(),
  currency: z.string().describe("ISO 4217 code, e.g. USD"),
  unit: z.string().describe("What the amount is per, e.g. 'per cup', 'per month'"),
});
export type Money = z.infer<typeof Money>;

export const TargetMarket = z.object({
  country: z.string(),
  cities: z.array(z.string()).default([]),
});

export const CompanyProfile = z.object({
  company: z.object({
    name: z.string().default(""),
    homeCountry: z.string().default(""),
    industry: z.string().default(""),
    yearsOperating: z.number().nullable().default(null),
  }).prefault({}),
  product: z.object({
    name: z.string().default(""),
    description: z.string().default(""),
    coreValue: z.string().default("").describe("Why customers at home buy it"),
    form: z.enum(PRODUCT_FORMS).nullable().default(null),
  }).prefault({}),
  targetMarkets: z.array(TargetMarket).default([]),
  /** Optional: when the analysis is a "what if" set in the past (e.g. the Starbucks 2000 demo). */
  analysisAsOfYear: z.number().nullable().default(null),
  pricing: z.object({
    homePrice: Money.nullable().default(null),
    plannedLocalPrice: Money.nullable().default(null),
    unitCost: Money.nullable().default(null),
    grossMarginPct: z.number().nullable().default(null),
  }).prefault({}),
  scale: z.object({
    plannedLocations: z.number().nullable().default(null),
    plannedUnitsYear1: z.number().nullable().default(null),
    launchBudget: Money.nullable().default(null),
    timelineMonths: z.number().nullable().default(null),
  }).prefault({}),
  entry: z.object({
    mode: z.enum(ENTRY_MODES).nullable().default(null),
    mustStaySame: z.array(z.enum(MUST_STAY_SAME)).default([]),
  }).prefault({}),
  customers: z.object({
    homeSegment: z.string().default("").describe("Who buys at home"),
    targetSegment: z.string().default("").describe("Who they expect to buy in the new market"),
    homeUsageHabit: z.string().default("").describe("When/how customers use it at home"),
  }).prefault({}),
  operations: z.object({
    supplyChain: z.string().default(""),
    importsKeyInputs: z.boolean().nullable().default(null),
  }).prefault({}),
  financials: z.object({
    annualRevenueHome: Money.nullable().default(null),
    notes: z.string().default(""),
  }).prefault({}),
  /** The decision this analysis feeds, so commitments and kill lines fit the founder's real situation. */
  decision: z.object({
    maxAffordableLoss: Money.nullable().default(null).describe("The most the company can lose on this market without serious harm"),
    decideBy: z.string().default("").describe("When the go or no-go decision must be made"),
    successLooksLike: z.string().default("").describe("What success means in year 1, e.g. a revenue or share target"),
    knownCompetitors: z.string().default(""),
  }).prefault({}),
  /** The founder's own theory of why it will work there. Gold for the critic. */
  whyItWillWork: z.string().default(""),
});
export type CompanyProfile = z.infer<typeof CompanyProfile>;

export const PROVENANCE = ["user", "file", "inferred"] as const;
export type Provenance = (typeof PROVENANCE)[number];

/** Field path (dot notation, e.g. "pricing.unitCost") to where the value came from. */
export const ProvenanceMap = z.record(z.string(), z.enum(PROVENANCE));
export type ProvenanceMap = z.infer<typeof ProvenanceMap>;

/* ------------------------------------------------------------------ */
/* Research: evidence with sources                                     */
/* ------------------------------------------------------------------ */

export const CAGE = ["cultural", "administrative", "geographic", "economic"] as const;

export const Source = z.object({
  url: z.string(),
  title: z.string().nullable(),
  quote: z.string().describe("The exact text the claim rests on"),
});

export const Evidence = z.object({
  id: z.string(),
  market: z.string(),
  topic: z.string().describe("Research section the claim came from"),
  claim: z.string(),
  sources: z.array(Source),
  /** false when the model wrote it without a citation: shown as "unverified". */
  verified: z.boolean(),
});
export type Evidence = z.infer<typeof Evidence>;

/* ------------------------------------------------------------------ */
/* Analysis modules                                                    */
/* ------------------------------------------------------------------ */

export const MODULE_IDS = [
  "habit_fit",
  "price_wtp",
  "local_competition_entry",
  "regulation",
  "operations",
  "genz_signal",
] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export const RISK = ["none", "low", "medium", "high", "critical"] as const;
export type Risk = (typeof RISK)[number];

export const INNOVATION_TYPES = ["product", "process", "position", "paradigm"] as const;

/** What the model returns for one module (the LLM-facing schema). */
export const ModuleOutput = z.object({
  headline: z.string().describe("One sentence, plain language, max 20 words"),
  riskLevel: z.enum(RISK),
  cageDistance: z.enum(["low", "medium", "high"]).describe("How far the target market is from home on this module's CAGE dimension"),
  findings: z.array(
    z.object({
      statement: z.string(),
      evidenceIds: z.array(z.string()).describe("Ids from the evidence list. Empty only if basis is user_data or reasoning"),
      basis: z.enum(["evidence", "user_data", "reasoning"]),
      confidence: z.enum(["low", "medium", "high"]),
    }),
  ),
  assumptionsAtRisk: z.array(
    z.object({
      assumption: z.string().describe("Something the plan silently assumes, phrased as a belief, e.g. 'Office workers here will switch from their usual lunch drink to ours'"),
      whyRisky: z.string(),
      severity: z.enum(["low", "medium", "high", "critical"]),
      evidenceIds: z.array(z.string()),
    }),
  ),
  fixes: z.array(
    z.object({
      action: z.string().describe("Concrete, starts with a verb"),
      innovationType: z.enum(INNOVATION_TYPES).describe("4Ps of innovation: what kind of change this is"),
      effort: z.enum(["low", "medium", "high"]),
      expectedImpact: z.string(),
      conflictsWithMustStaySame: z.string().describe("Which thing the company said must stay the same this fix would change, or empty"),
    }),
  ),
  earlyWarningSignal: z.string().describe("The first observable sign, after launch, that this risk is materialising, and where to watch for it"),
  humanCheck: z.object({
    question: z.string().describe("The one judgement call a local person should make, that desk research cannot settle"),
    whoToAsk: z.string(),
  }),
});
export type ModuleOutput = z.infer<typeof ModuleOutput>;

export const ModuleResult = ModuleOutput.extend({
  moduleId: z.enum(MODULE_IDS),
  market: z.string(),
  status: z.enum(["complete", "limited"]),
  limitations: z.array(z.string()),
});
export type ModuleResult = z.infer<typeof ModuleResult>;

/** A module that was meant to run but failed (API error, budget stop). The run still completes. */
export const FailedModule = z.object({
  moduleId: z.enum(MODULE_IDS),
  market: z.string(),
  status: z.literal("failed"),
  reason: z.string(),
});
export type FailedModule = z.infer<typeof FailedModule>;

/** A module the gate refused to run. Shown greyed out, never hidden. */
export const BlockedModule = z.object({
  moduleId: z.enum(MODULE_IDS),
  market: z.string(),
  status: z.literal("blocked"),
  missing: z.array(z.string()),
});
export type BlockedModule = z.infer<typeof BlockedModule>;

/* ------------------------------------------------------------------ */
/* Verdict and cheap test plan                                         */
/* ------------------------------------------------------------------ */

export const VERDICTS = ["go", "adapt", "test_first", "kill"] as const;
export type Verdict = (typeof VERDICTS)[number];

export const PROTOTYPE_TYPES = ["role", "look_and_feel", "implementation", "integration"] as const;

const RogersScore = z.object({
  score: z.number().describe("1 (hurts adoption) to 5 (helps adoption)"),
  rationale: z.string(),
  evidenceIds: z.array(z.string()),
});

export const CheapTest = z.object({
  name: z.string(),
  prototypeType: z.enum(PROTOTYPE_TYPES).describe("Houde & Hill: which question the prototype answers. role = does it fit their life; look_and_feel = does the experience land; implementation = can we deliver it at this cost; integration = all together (a pilot)"),
  whyThisType: z.string(),
  decisionItInforms: z.string().describe("The decision this test settles, e.g. 'open stores 2 to 5 or not'"),
  description: z.string().describe("What exactly to build and run, concrete enough to start Monday"),
  sampleAndLocation: z.string().describe("Where and with how many people, e.g. '300 passers-by at one CBD pop-up'"),
  durationDays: z.number(),
  costEstimate: z.object({ min: z.number(), max: z.number(), currency: z.string() }).describe("Rough estimate, not a quote"),
  successMetric: z.string().describe("Measured on behaviour (pre-orders, repeat visits, paid trials), not stated intent, with a number"),
  localBenchmark: z.string().describe("What a local alternative achieves on the same metric, if known, so the result has a yardstick"),
  killCriterion: z.string().describe("The result that means stop or change course, with a number"),
  genZSignal: z.string().describe("How to count young customers' online verdict during the test (posts, sentiment ratio within 7 to 14 days), or empty if not relevant"),
});
export type CheapTest = z.infer<typeof CheapTest>;

export const VerdictOutput = z.object({
  critique: z.object({
    missed: z.array(z.string()).describe("Risks the modules missed or underplayed"),
    overstated: z.array(z.string()).describe("Module claims that are weaker than they look"),
    founderBeliefChallenge: z.string().describe("Direct challenge to the founder's 'why it will work' and to what they said must stay the same"),
  }),
  rogers: z.object({
    relativeAdvantage: RogersScore,
    compatibility: RogersScore,
    complexity: RogersScore.describe("5 = simple to understand and adopt"),
    trialability: RogersScore,
    observability: RogersScore,
  }),
  riskyAssumptions: z
    .array(
      z.object({
        assumption: z.string(),
        sourceModule: z.enum(MODULE_IDS),
        severity: z.enum(["medium", "high", "critical"]),
        evidenceState: z.enum(["confirmed_risk", "unverified"]).describe("confirmed_risk = evidence shows it is false; unverified = we do not know yet"),
        evidenceIds: z.array(z.string()),
        rogersAttribute: z.enum(["relativeAdvantage", "compatibility", "complexity", "trialability", "observability"]).describe("The Rogers attribute this assumption most threatens"),
        test: CheapTest,
      }),
    )
    .describe("The 3 riskiest, ordered most dangerous first"),
  adaptations: z.array(
    z.object({
      change: z.string(),
      innovationType: z.enum(INNOVATION_TYPES),
      why: z.string(),
    }),
  ),
  killReasons: z.array(z.string()).describe("Only for verdict kill, else empty"),
  humanChecks: z
    .array(
      z.object({
        id: z.string(),
        question: z.string(),
        whyAICannotJudge: z.string(),
        whoToAsk: z.string(),
        relatedAssumption: z.string(),
      }),
    )
    .describe("Exactly 3 judgement calls for a person with local knowledge"),
  cleanModules: z.array(z.enum(MODULE_IDS)).describe("Modules with no material risk"),
  mondayPlan: z
    .array(
      z.object({
        action: z.string().describe("Starts with a verb, doable this week"),
        owner: z.string().describe("A role, e.g. 'founder', 'local contact'"),
        dueInDays: z.number(),
        spend: z.string().describe("Money to spend on it this week, or 'none'"),
      }),
    )
    .describe("3 to 5 actions for the next 7 days, in order"),
  maxCommitmentNow: z.string().describe("The most the company should commit before the first tests pass, e.g. 'one pop-up, no leases'"),
  nextGate: z.string().describe("What must be true, measured by which tests, before committing more"),
  verdict: z.enum(VERDICTS),
  killScope: z.enum(["none", "this_plan", "this_market"]).describe("For kill: is it the plan or scale that should die, or the market itself? 'none' otherwise"),
  oneLiner: z.string().describe("Max 25 words. Plain language. Why this verdict."),
  confidence: z.enum(["low", "medium", "high"]),
});
export type VerdictOutput = z.infer<typeof VerdictOutput>;

/*
 * The API compiles each structured-output schema into a grammar with a size
 * limit, and VerdictOutput is over it. So the critic answers in two calls:
 * the decision (critique, scores, risks, verdict), then the plan (one cheap
 * test per risk, and the Monday plan). Code merges them into VerdictOutput.
 */
export const ROGERS_KEYS = ["relativeAdvantage", "compatibility", "complexity", "trialability", "observability"] as const;

export const VerdictDecision = z.object({
  critique: VerdictOutput.shape.critique,
  rogers: z
    .array(
      z.object({
        attribute: z.enum(ROGERS_KEYS),
        score: z.number().describe("1 (hurts adoption) to 5 (helps adoption); for complexity 5 = simple to adopt"),
        rationale: z.string(),
        evidenceIds: z.array(z.string()),
      }),
    )
    .describe("All five Rogers attributes, one entry each"),
  riskyAssumptions: z
    .array(VerdictOutput.shape.riskyAssumptions.element.omit({ test: true }))
    .describe("The 3 riskiest, ordered most dangerous first"),
  adaptations: VerdictOutput.shape.adaptations,
  killReasons: VerdictOutput.shape.killReasons,
  cleanModules: VerdictOutput.shape.cleanModules,
  maxCommitmentNow: VerdictOutput.shape.maxCommitmentNow,
  nextGate: VerdictOutput.shape.nextGate,
  verdict: VerdictOutput.shape.verdict,
  killScope: VerdictOutput.shape.killScope,
  oneLiner: VerdictOutput.shape.oneLiner,
  confidence: VerdictOutput.shape.confidence,
});
export type VerdictDecision = z.infer<typeof VerdictDecision>;

export const VerdictPlan = z.object({
  tests: z.array(CheapTest).describe("Exactly one test per risky assumption, in the same order"),
  humanChecks: VerdictOutput.shape.humanChecks,
  mondayPlan: VerdictOutput.shape.mondayPlan,
});
export type VerdictPlan = z.infer<typeof VerdictPlan>;

export const HumanJudgement = z.object({
  checkId: z.string(),
  answer: z.enum(["agree", "disagree", "unsure"]),
  note: z.string().default(""),
});
export type HumanJudgement = z.infer<typeof HumanJudgement>;

/* ------------------------------------------------------------------ */
/* Run and report                                                      */
/* ------------------------------------------------------------------ */

export const MarketReport = z.object({
  market: z.string(),
  evidence: z.array(Evidence),
  modules: z.array(ModuleResult),
  blocked: z.array(BlockedModule),
  failed: z.array(FailedModule).default([]),
  draftVerdict: VerdictOutput,
  finalVerdict: VerdictOutput.nullable(),
  judgements: z.array(HumanJudgement),
});
export type MarketReport = z.infer<typeof MarketReport>;

export const RunCost = z.object({
  inputTokens: z.number(),
  outputTokens: z.number(),
  cacheReadTokens: z.number(),
  cacheWriteTokens: z.number(),
  webSearches: z.number(),
  usd: z.number(),
});
export type RunCost = z.infer<typeof RunCost>;

export const Report = z.object({
  runId: z.string(),
  createdAt: z.string(),
  mode: z.enum(["live", "recorded"]),
  profile: CompanyProfile,
  provenance: ProvenanceMap,
  markets: z.array(MarketReport),
  /** Markets whose analysis could not finish, with the reason. */
  failedMarkets: z.array(z.object({ market: z.string(), reason: z.string() })).default([]),
  cost: RunCost,
});
export type Report = z.infer<typeof Report>;

/** Events streamed to the browser while a run is in progress. */
export type RunEvent =
  | { type: "run_started"; runId: string; markets: string[]; modulesPlanned: ModuleId[]; totalSteps: number }
  | { type: "stage"; market?: string; stage: "research" | "modules" | "verdict" | "judgement"; message: string }
  | { type: "progress"; step: number; totalSteps: number; percent: number }
  | { type: "finding"; market: string; claim: string; topic: string; verified: boolean; source?: { url: string; title: string | null; domain: string } }
  | { type: "module_start"; market: string; moduleId: ModuleId }
  | { type: "module"; market: string; moduleId: ModuleId; headline: string; riskLevel: Risk; status: "complete" | "limited"; topAssumption: string | null }
  | { type: "module_failed"; market: string; moduleId: ModuleId; reason: string }
  | { type: "blocked"; market: string; moduleId: ModuleId; missing: string[] }
  | { type: "verdict"; market: string; verdict: Verdict; oneLiner: string; final: boolean }
  | { type: "cost"; usd: number }
  | { type: "done"; runId: string; report: Report }
  | { type: "error"; message: string; code: "insufficient_input" | "budget_exceeded" | "market_failed" | "unknown"; retryable: boolean; market?: string };
