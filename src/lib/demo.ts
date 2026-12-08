/**
 * Demo cases. The input is illustrative (built from the public story of the
 * case); the analysis is a real recorded run of the live pipeline, replayed.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { CompanyProfile, type ProvenanceMap } from "./domain/schema";
import type { Cassette } from "./llm/recorded";

export const DEMO_CASES = {
  "starbucks-au-2000": {
    title: "A US coffee chain enters Australia, 2000",
    note: "Illustrative input based on the public Starbucks Australia story. Prices and scale are rounded illustrations, not company figures.",
    profile: CompanyProfile.parse({
      company: { name: "Starbucks", homeCountry: "United States", industry: "Coffee shops", yearsOperating: 29 },
      product: {
        name: "Starbucks coffeehouse",
        description: "Branded coffeehouse chain serving espresso drinks, many sweetened and flavoured (frappuccinos, syrup lattes), in large cup sizes, with a 'third place' store experience.",
        coreValue: "Consistent, customisable sweet coffee drinks and a comfortable place to sit between home and work.",
        form: "mixed",
      },
      targetMarkets: [{ country: "Australia", cities: ["Sydney", "Melbourne"] }],
      analysisAsOfYear: 2000,
      pricing: {
        homePrice: { amount: 3, currency: "USD", unit: "per grande latte (illustrative)" },
        plannedLocalPrice: { amount: 4.5, currency: "AUD", unit: "per grande latte (illustrative)" },
        unitCost: null,
        grossMarginPct: null,
      },
      scale: { plannedLocations: 80, plannedUnitsYear1: null, launchBudget: null, timelineMonths: 96 },
      entry: { mode: "wholly_owned", mustStaySame: ["product_recipe_or_spec", "brand_name", "store_or_channel_format"] },
      customers: {
        homeSegment: "Urban office workers and students",
        targetSegment: "Urban office workers and young people in Sydney and Melbourne",
        homeUsageHabit: "Takeaway coffee on the commute; sitting in the store to work or meet",
      },
      operations: { supplyChain: "Central roasting in the US, standardised menu and equipment", importsKeyInputs: true },
      financials: { annualRevenueHome: null, notes: "" },
      whyItWillWork: "The brand is a global success; Australians love coffee, so a premium coffee brand should do well.",
    }),
  },
} as const;

export type DemoCaseId = keyof typeof DEMO_CASES;

export const demoProvenance = (p: CompanyProfile): ProvenanceMap =>
  Object.fromEntries(Object.keys(flatten(p)).map((k) => [k, "user" as const]));

function flatten(o: unknown, prefix = "", out: Record<string, true> = {}): Record<string, true> {
  if (o && typeof o === "object" && !Array.isArray(o) && !("amount" in o)) {
    for (const [k, v] of Object.entries(o)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else if (o !== null && o !== "" && !(Array.isArray(o) && o.length === 0)) out[prefix] = true;
  return out;
}

export function cassettePath(id: DemoCaseId) {
  return path.join(process.cwd(), "fixtures", `${id}.cassette.json`);
}

export async function loadCassette(id: DemoCaseId): Promise<Cassette | null> {
  try {
    return JSON.parse(await fs.readFile(cassettePath(id), "utf8")) as Cassette;
  } catch {
    return null;
  }
}
