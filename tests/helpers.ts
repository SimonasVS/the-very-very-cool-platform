import { CompanyProfile } from "../src/lib/domain/schema";
import type { ModuleOutput, VerdictOutput } from "../src/lib/domain/schema";

/** A complete profile: every hard minimum and helpful field present. Test data only. */
export const fullProfile = () =>
  CompanyProfile.parse({
    company: { name: "Acme Tea", homeCountry: "Lithuania", industry: "Beverages", yearsOperating: 5 },
    product: { name: "Cold brew tea", description: "Bottled cold brew tea", coreValue: "Low sugar refreshment", form: "physical" },
    targetMarkets: [{ country: "Japan", cities: ["Tokyo"] }],
    pricing: {
      homePrice: { amount: 2, currency: "EUR", unit: "per bottle" },
      plannedLocalPrice: { amount: 300, currency: "JPY", unit: "per bottle" },
      unitCost: { amount: 0.6, currency: "EUR", unit: "per bottle" },
    },
    scale: { plannedUnitsYear1: 100000, launchBudget: { amount: 50000, currency: "EUR", unit: "total" } },
    entry: { mode: "export_distributor", mustStaySame: ["brand_name"] },
    customers: { homeSegment: "Office workers", targetSegment: "Young office workers", homeUsageHabit: "Lunch drink" },
    operations: { supplyChain: "Bottled in Vilnius", importsKeyInputs: false },
    decision: { maxAffordableLoss: { amount: 20000, currency: "EUR", unit: "total" }, decideBy: "June", successLooksLike: "1,000 repeat buyers" },
  });

export const moduleOut = (risk: ModuleOutput["riskLevel"] = "medium"): ModuleOutput => ({
  headline: "Test headline",
  riskLevel: risk,
  cageDistance: "medium",
  findings: [{ statement: "A finding", evidenceIds: ["m1-1", "made-up-99"], basis: "evidence", confidence: "medium" }],
  assumptionsAtRisk: [{ assumption: "People will pay", whyRisky: "Prices are lower", severity: "high", evidenceIds: ["m1-2"] }],
  fixes: [{ action: "Reposition as a premium gift", innovationType: "position", effort: "low", expectedImpact: "Higher price acceptance", conflictsWithMustStaySame: "" }],
  earlyWarningSignal: "Repeat purchases fall in week 3",
  humanCheck: { question: "Is cold tea a lunch habit?", whoToAsk: "A Tokyo convenience store buyer" },
});

const rs = { score: 3, rationale: "r", evidenceIds: ["m1-1"] };
export const verdictOut = (verdict: VerdictOutput["verdict"] = "test_first"): VerdictOutput => ({
  critique: { missed: [], overstated: [], founderBeliefChallenge: "c" },
  rogers: { relativeAdvantage: rs, compatibility: rs, complexity: rs, trialability: rs, observability: rs },
  riskyAssumptions: [
    {
      assumption: "People will pay",
      sourceModule: "price_wtp",
      severity: "high",
      evidenceState: "unverified",
      evidenceIds: ["m1-2", "ghost"],
      rogersAttribute: "compatibility",
      test: {
        name: "Fake door",
        prototypeType: "role",
        whyThisType: "Tests fit",
        decisionItInforms: "Enter or not",
        description: "Landing page",
        sampleAndLocation: "500 visitors, Tokyo",
        localBenchmark: "",
        durationDays: 14,
        costEstimate: { min: 100, max: 500, currency: "EUR" },
        successMetric: "5% sign up",
        killCriterion: "Under 1% sign up",
        genZSignal: "",
      },
    },
  ],
  adaptations: [],
  killReasons: [],
  humanChecks: ["h1", "h2", "h3"].map((id) => ({ id, question: `Q ${id}`, whyAICannotJudge: "w", whoToAsk: "x", relatedAssumption: "People will pay" })),
  cleanModules: [],
  mondayPlan: [{ action: "Book a tasting panel", owner: "founder", dueInDays: 3, spend: "none" }],
  maxCommitmentNow: "One distributor trial",
  nextGate: "Test 1 passes",
  verdict,
  killScope: "none",
  oneLiner: "One liner",
  confidence: "medium",
});

/** The critic answers in two calls (decision, then plan); split a full verdict into both recorded answers. */
export const verdictCalls = (label: string, verdict: VerdictOutput["verdict"] = "test_first"): Record<string, unknown> => {
  const v = verdictOut(verdict);
  const { rogers, riskyAssumptions, mondayPlan, humanChecks, ...rest } = v;
  return {
    [label]: {
      ...rest,
      rogers: Object.entries(rogers).map(([attribute, r]) => ({ attribute, ...r })),
      riskyAssumptions: riskyAssumptions.map(({ test: _t, ...a }) => a),
    },
    [`${label}:plan`]: { tests: riskyAssumptions.map((a) => a.test), humanChecks, mondayPlan },
  };
};
