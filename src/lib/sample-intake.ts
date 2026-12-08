/**
 * A sample intake result, used to preview the Check page without calling the
 * AI (/check?sample=1). Clearly labelled as a sample in the UI.
 */
import { CompanyProfile, type ProvenanceMap } from "./domain/schema";
import type { IntakeResult } from "./pipeline/intake";

export const SAMPLE_INTAKE: IntakeResult = {
  profile: CompanyProfile.parse({
    company: { name: "Leaf & Pearl", homeCountry: "Taiwan", industry: "Bubble tea shops", yearsOperating: 7 },
    product: {
      name: "Leaf & Pearl bubble tea",
      description: "Fresh-brewed milk tea and fruit tea with hand-made tapioca pearls, sugar and ice levels chosen by the customer.",
      coreValue: "",
      form: "physical",
    },
    targetMarkets: [{ country: "Lithuania", cities: ["Vilnius"] }],
    pricing: { homePrice: { amount: 65, currency: "TWD", unit: "per large cup" }, plannedLocalPrice: { amount: 5.2, currency: "EUR", unit: "per large cup" } },
    scale: { plannedLocations: 3, timelineMonths: 18 },
    entry: { mode: "franchise", mustStaySame: ["product_recipe_or_spec", "brand_name"] },
    customers: { homeSegment: "Students and young office workers", targetSegment: "Students and young professionals in Vilnius" },
    operations: { supplyChain: "Tea leaves and pearls shipped from Taiwan", importsKeyInputs: true },
  }),
  provenance: {
    "company.name": "user",
    "company.homeCountry": "user",
    "company.industry": "inferred",
    "company.yearsOperating": "file",
    "product.description": "user",
    "product.form": "inferred",
    "targetMarkets": "user",
    "pricing.homePrice": "file",
    "pricing.plannedLocalPrice": "user",
    "scale.plannedLocations": "user",
    "scale.timelineMonths": "file",
    "entry.mode": "inferred",
    "entry.mustStaySame": "user",
    "customers.homeSegment": "file",
    "customers.targetSegment": "inferred",
    "operations.supplyChain": "file",
    "operations.importsKeyInputs": "file",
  } satisfies ProvenanceMap,
  followUps: [
    {
      fieldPath: "entry.mode",
      question: "We guessed you will franchise in Vilnius. Is that right?",
      inputType: "single_choice",
      options: ["franchise", "wholly_owned", "joint_venture", "undecided"],
      why: "Entry mode decides who carries the risk and which tests make sense.",
    },
    {
      fieldPath: "customers.homeUsageHabit",
      question: "When and how do people drink it in Taiwan?",
      inputType: "text",
      options: [],
      why: "Lets Orbis compare the habit at home with how Lithuanians drink tea and coffee.",
    },
    {
      fieldPath: "decision.maxAffordableLoss",
      question: "What is the most you could lose on Lithuania without serious harm?",
      inputType: "money",
      options: [],
      why: "Keeps the recommended tests and first commitment inside what you can afford.",
    },
  ],
  skippedFiles: [],
};
