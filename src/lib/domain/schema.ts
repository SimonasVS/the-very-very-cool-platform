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
      assumption: z.string().describe("Something the plan silently assumes, phrased as a belief, e.g. 'Australians will pay a premium for a sweet espresso drink'"),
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
    }),
  ),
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
  description: z.string().describe("What exactly to build and run, concrete enough to start Monday"),
  durationDays: z.number(),
  costEstimate: z.object({ min: z.number(), max: z.number(), currency: z.string() }).describe("Rough estimate, not a quote"),
  successMetric: z.string().describe("Measurable, with a number"),
  killCriterion: z.string().describe("The result that means stop or change course, with a number"),
  genZSignal: z.string().describe("How to read young customers' online verdict during the test, or empty if not relevant"),
});
export type CheapTest = z.infer<typeof CheapTest>;

export const VerdictOutput = z.object({
  verdict: z.enum(VERDICTS),
  oneLiner: z.string().describe("Max 25 words. Plain language. Why this verdict."),
  confidence: z.enum(["low", "medium", "high"]),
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
});
export type VerdictOutput = z.infer<typeof VerdictOutput>;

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
  cost: RunCost,
});
export type Report = z.infer<typeof Report>;

/** Events streamed to the browser while a run is in progress. */
export type RunEvent =
  | { type: "stage"; market?: string; stage: "research" | "modules" | "verdict" | "judgement"; message: string }
  | { type: "finding"; market: string; claim: string; source?: { url: string; title: string | null } }
  | { type: "module"; market: string; moduleId: ModuleId; headline: string; riskLevel: Risk; status: "complete" | "limited" }
  | { type: "blocked"; market: string; moduleId: ModuleId; missing: string[] }
  | { type: "verdict"; market: string; verdict: Verdict; oneLiner: string; final: boolean }
  | { type: "cost"; usd: number }
  | { type: "done"; runId: string }
  | { type: "error"; message: string };
