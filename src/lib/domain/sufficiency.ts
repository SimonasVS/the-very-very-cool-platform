/**
 * Input sufficiency gate.
 *
 * Deterministic on purpose: the user must be able to see exactly why a run is
 * locked or why a module is limited, and the same input must always give the
 * same answer. Each module declares what it cannot run without (required) and
 * what makes it sharper (helpful). Missing helpful inputs do not block; they
 * become plain-language limitations shown next to the module's result.
 */
import type { CompanyProfile, ModuleId, ProvenanceMap } from "./schema";
import { MODULE_IDS } from "./schema";

type Check = {
  key: string;
  label: string;
  has: (p: CompanyProfile) => boolean;
};

const filled = (s: string | null | undefined) => !!s && s.trim().length > 0;

export const CHECKS = {
  productDescription: { key: "product.description", label: "What the product is", has: (p) => filled(p.product.description) },
  targetMarket: { key: "targetMarkets", label: "At least one target country", has: (p) => p.targetMarkets.some((m) => filled(m.country)) },
  price: { key: "pricing.homePrice", label: "Your price (at home or planned locally)", has: (p) => !!p.pricing.homePrice || !!p.pricing.plannedLocalPrice },
  entryMode: { key: "entry.mode", label: "How you plan to enter (or 'undecided')", has: (p) => !!p.entry.mode },
  localPrice: { key: "pricing.plannedLocalPrice", label: "Planned local price", has: (p) => !!p.pricing.plannedLocalPrice },
  unitEconomics: { key: "pricing.unitCost", label: "Unit cost or gross margin", has: (p) => !!p.pricing.unitCost || p.pricing.grossMarginPct !== null },
  scale: { key: "scale", label: "Planned scale (locations, units or budget)", has: (p) => p.scale.plannedLocations !== null || p.scale.plannedUnitsYear1 !== null || !!p.scale.launchBudget },
  coreValue: { key: "product.coreValue", label: "Why customers buy it at home", has: (p) => filled(p.product.coreValue) },
  homeHabit: { key: "customers.homeUsageHabit", label: "How customers use it at home", has: (p) => filled(p.customers.homeUsageHabit) },
  targetSegment: { key: "customers.targetSegment", label: "Who you expect to buy in the new market", has: (p) => filled(p.customers.targetSegment) },
  industry: { key: "company.industry", label: "Industry", has: (p) => filled(p.company.industry) },
  productForm: { key: "product.form", label: "Product type (physical, digital, service)", has: (p) => !!p.product.form },
  supplyChain: { key: "operations.supplyChain", label: "How you make and ship it", has: (p) => filled(p.operations.supplyChain) || p.operations.importsKeyInputs !== null },
  mustStaySame: { key: "entry.mustStaySame", label: "What must stay the same", has: (p) => p.entry.mustStaySame.length > 0 },
  homeCountry: { key: "company.homeCountry", label: "Your home country", has: (p) => filled(p.company.homeCountry) },
  maxLoss: { key: "decision.maxAffordableLoss", label: "The most you can afford to lose here", has: (p) => !!p.decision.maxAffordableLoss },
  successTarget: { key: "decision.successLooksLike", label: "What success looks like in year 1", has: (p) => filled(p.decision.successLooksLike) },
  budget: { key: "scale.launchBudget", label: "Launch budget", has: (p) => !!p.scale.launchBudget },
} satisfies Record<string, Check>;

/** Without these, nothing runs. Kept to the minimum a useful analysis needs. */
export const HARD_MINIMUM: Check[] = [CHECKS.productDescription, CHECKS.targetMarket, CHECKS.price, CHECKS.scale, CHECKS.entryMode];

type ModuleNeeds = {
  required: Check[];
  helpful: { check: Check; unlocks: string }[];
};

export const MODULE_NEEDS: Record<ModuleId, ModuleNeeds> = {
  habit_fit: {
    required: [CHECKS.productDescription],
    helpful: [
      { check: CHECKS.homeCountry, unlocks: "measure how far the new market is from home" },
      { check: CHECKS.homeHabit, unlocks: "compare home habits with local habits side by side" },
      { check: CHECKS.coreValue, unlocks: "check whether the reason people buy at home exists there" },
      { check: CHECKS.targetSegment, unlocks: "focus on the right local customers" },
    ],
  },
  price_wtp: {
    required: [CHECKS.price],
    helpful: [
      { check: CHECKS.localPrice, unlocks: "test your actual planned price against the local price ladder" },
      { check: CHECKS.unitEconomics, unlocks: "calculate margin and break-even at local prices" },
      { check: CHECKS.scale, unlocks: "check how many sales you need before you break even" },
    ],
  },
  local_competition_entry: {
    required: [CHECKS.entryMode],
    helpful: [
      { check: CHECKS.industry, unlocks: "name the right local competitors" },
      { check: CHECKS.budget, unlocks: "compare entry modes against what you can afford" },
      { check: CHECKS.mustStaySame, unlocks: "see which entry modes protect what you cannot change" },
      { check: CHECKS.maxLoss, unlocks: "size how much to commit before the tests pass" },
      { check: CHECKS.successTarget, unlocks: "set kill lines that match your own target" },
    ],
  },
  regulation: {
    required: [CHECKS.productDescription],
    helpful: [
      { check: CHECKS.productForm, unlocks: "check the right rule set (goods, digital or services)" },
      { check: CHECKS.industry, unlocks: "find sector licences and standards" },
    ],
  },
  operations: {
    required: [CHECKS.productForm],
    helpful: [
      { check: CHECKS.supplyChain, unlocks: "estimate import duties and local sourcing options" },
      { check: CHECKS.unitEconomics, unlocks: "see how landed cost changes your margin" },
    ],
  },
  genz_signal: {
    required: [CHECKS.productDescription],
    helpful: [{ check: CHECKS.targetSegment, unlocks: "check whether young customers are your early adopters there" }],
  },
};

/** Fields that satisfy a check together (e.g. any price, any scale field). */
const GROUPS: Record<string, string[]> = {
  "pricing.homePrice": ["pricing.homePrice", "pricing.plannedLocalPrice"],
  scale: ["scale.plannedLocations", "scale.plannedUnitsYear1", "scale.launchBudget"],
  targetMarkets: ["targetMarkets"],
};

export type ModuleGate = {
  moduleId: ModuleId;
  status: "full" | "limited" | "blocked";
  missingRequired: string[];
  /** Field paths of everything missing for this module (required and helpful), so the UI can jump to them. */
  missingFields: string[];
  /** Human-readable "add X to Y" lines. */
  limitations: string[];
};

export type GateResult = {
  canRun: boolean;
  missingHardMinimum: string[];
  /** Field paths for missingHardMinimum, same order. */
  missingHardMinimumFields: string[];
  /** 0-100: share of everything the modules could use. A guide, not a grade. */
  strength: number;
  modules: ModuleGate[];
};

/**
 * `provenance` is optional. When given, a hard-minimum value the AI only
 * guessed ("inferred") does not count until the user confirms it.
 */
export function evaluateGate(p: CompanyProfile, provenance: ProvenanceMap = {}): GateResult {
  // Guessed = every recorded source for this check's fields is an AI inference.
  const guessed = (c: Check) => {
    const paths = GROUPS[c.key] ?? [c.key];
    const sources = Object.entries(provenance).filter(([k]) => paths.some((g) => k === g || k.startsWith(`${g}.`)));
    return sources.length > 0 && sources.every(([, v]) => v === "inferred");
  };
  const missingHard = HARD_MINIMUM.filter((c) => !c.has(p) || guessed(c));
  const missingHardMinimum = missingHard.map((c) => (c.has(p) ? `${c.label} (confirm our guess)` : c.label));

  let total = 0;
  let have = 0;
  const modules = MODULE_IDS.map((moduleId): ModuleGate => {
    const needs = MODULE_NEEDS[moduleId];
    const missingRequiredChecks = needs.required.filter((c) => !c.has(p));
    const missingRequired = missingRequiredChecks.map((c) => c.label);
    const missingHelpful = needs.helpful.filter((h) => !h.check.has(p));
    total += needs.required.length + needs.helpful.length;
    have += needs.required.length - missingRequired.length + needs.helpful.length - missingHelpful.length;

    const status = missingRequired.length > 0 ? "blocked" : missingHelpful.length > 0 ? "limited" : "full";
    const limitations =
      status === "blocked"
        ? [`Add ${missingRequired.join(" and ").toLowerCase()} to run this part.`]
        : missingHelpful.map((h) => `Add ${h.check.label.toLowerCase()} to ${h.unlocks}.`);
    const missingFields = [...missingRequiredChecks.map((c) => c.key), ...missingHelpful.map((h) => h.check.key)];
    return { moduleId, status, missingRequired, missingFields, limitations };
  });

  return {
    canRun: missingHardMinimum.length === 0,
    missingHardMinimum,
    missingHardMinimumFields: missingHard.map((c) => c.key),
    strength: total === 0 ? 0 : Math.round((have / total) * 100),
    modules,
  };
}
