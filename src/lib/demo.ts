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
    note: "Illustrative input written as the plan might have looked in 2000. Prices and scale are rounded illustrations, not company figures.",
    profile: CompanyProfile.parse({
      company: { name: "Starbucks", homeCountry: "United States", industry: "Coffee shops", yearsOperating: 29 },
      product: {
        name: "Starbucks coffeehouse",
        description: "Premium coffeehouse chain: handcrafted espresso beverages, a broad menu of flavoured and blended drinks, several cup sizes, and the same store design and experience in every location.",
        coreValue: "A consistent, premium coffee experience and a comfortable 'third place' between home and work.",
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
      scale: { plannedLocations: 50, plannedUnitsYear1: null, launchBudget: null, timelineMonths: 60 },
      entry: { mode: "wholly_owned", mustStaySame: ["product_recipe_or_spec", "brand_name", "store_or_channel_format"] },
      customers: {
        homeSegment: "Urban office workers and students",
        targetSegment: "Urban office workers and young people in Sydney and Melbourne",
        homeUsageHabit: "Takeaway coffee on the commute; sitting in the store to work or meet",
      },
      operations: { supplyChain: "Central roasting in the US, standardised menu and equipment", importsKeyInputs: true },
      financials: { annualRevenueHome: null, notes: "" },
      whyItWillWork: "The format has worked in every new market so far; Australian cities have a large coffee-drinking urban workforce.",
    }),
  },
  "walmart-de-1997": {
    title: "A US discount giant enters Germany, 1997",
    note: "Illustrative input written as the plan might have looked in 1997. Prices and scale are rounded illustrations, not company figures.",
    profile: CompanyProfile.parse({
      company: { name: "Walmart", homeCountry: "United States", industry: "Discount retail", yearsOperating: 35 },
      product: {
        name: "Walmart Supercenter",
        description: "Very large discount stores selling groceries and general merchandise under one roof, with everyday low prices, long opening hours, greeters at the door, staff who bag your shopping, and the same service rules as at home.",
        coreValue: "Everything you need in one trip, at the lowest prices, with friendly American-style service.",
        form: "mixed",
      },
      targetMarkets: [{ country: "Germany", cities: [] }],
      analysisAsOfYear: 1997,
      pricing: {
        homePrice: { amount: 100, currency: "USD", unit: "per typical weekly basket (illustrative)" },
        plannedLocalPrice: { amount: 150, currency: "DEM", unit: "per typical weekly basket, priced below local supermarkets (illustrative)" },
        unitCost: null,
        grossMarginPct: null,
      },
      scale: { plannedLocations: 95, plannedUnitsYear1: null, launchBudget: { amount: 1500000000, currency: "USD", unit: "total, buying two local chains and refitting their stores (illustrative)" }, timelineMonths: 48 },
      entry: { mode: "acquire_local", mustStaySame: ["brand_name", "price_tier", "customer_experience"] },
      customers: {
        homeSegment: "Value-seeking families doing one big weekly shop by car",
        targetSegment: "Value-seeking German households",
        homeUsageHabit: "One big weekly trip by car to an out-of-town store, often in the evening or late at night",
      },
      operations: { supplyChain: "Central distribution and buying run from the US head office; suppliers deliver to central warehouses", importsKeyInputs: false },
      financials: { annualRevenueHome: null, notes: "" },
      whyItWillWork: "Our scale lets us undercut anyone on price, and the service and format that won in the US will win German shoppers too.",
    }),
  },
  "home-depot-cn-2006": {
    title: "A US home improvement chain enters China, 2006",
    note: "Illustrative input written as the plan might have looked in 2006. Prices and scale are rounded illustrations, not company figures.",
    profile: CompanyProfile.parse({
      company: { name: "The Home Depot", homeCountry: "United States", industry: "Home improvement retail", yearsOperating: 27 },
      product: {
        name: "The Home Depot",
        description: "Big-box do-it-yourself stores selling tools, building materials, paint, flooring and fittings, with how-to workshops and staff who teach customers to do the work themselves.",
        coreValue: "Everything you need to improve your own home yourself, at low prices, with expert advice.",
        form: "mixed",
      },
      targetMarkets: [{ country: "China", cities: ["Beijing", "Tianjin", "Shanghai"] }],
      analysisAsOfYear: 2006,
      pricing: {
        homePrice: { amount: 30, currency: "USD", unit: "per gallon of premium paint (illustrative)" },
        plannedLocalPrice: { amount: 200, currency: "CNY", unit: "per 4 litres of premium paint (illustrative)" },
        unitCost: null,
        grossMarginPct: null,
      },
      scale: { plannedLocations: 12, plannedUnitsYear1: null, launchBudget: { amount: 100000000, currency: "USD", unit: "total, buying a local chain and converting its stores (illustrative)" }, timelineMonths: 36 },
      entry: { mode: "acquire_local", mustStaySame: ["brand_name", "store_or_channel_format", "customer_experience"] },
      customers: {
        homeSegment: "Homeowners who repair and decorate their homes themselves at weekends",
        targetSegment: "New urban homeowners in Beijing, Tianjin and Shanghai",
        homeUsageHabit: "Weekend do-it-yourself projects; buying materials and tools and doing the work at home",
      },
      operations: { supplyChain: "Local sourcing for bulky building materials, imported tools and fittings, large store format", importsKeyInputs: true },
      financials: { annualRevenueHome: null, notes: "" },
      whyItWillWork: "China is building millions of new homes every year, and a rising middle class will want to improve them.",
    }),
  },
} as const;

export type DemoCaseId = keyof typeof DEMO_CASES;

export const isDemoCase = (id: string): id is DemoCaseId => Object.hasOwn(DEMO_CASES, id);

/** Find which demo case a recorded report came from. */
export function demoCaseForProfile(p: CompanyProfile): DemoCaseId | null {
  const key = JSON.stringify(p);
  return (Object.keys(DEMO_CASES) as DemoCaseId[]).find((id) => JSON.stringify(DEMO_CASES[id].profile) === key) ?? null;
}

/** The answers used when recording the demo's final verdict. */
export const DEMO_JUDGEMENTS = [
  { checkId: "h1", answer: "agree" as const, note: "" },
  { checkId: "h2", answer: "agree" as const, note: "" },
  { checkId: "h3", answer: "unsure" as const, note: "" },
];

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
    const c = JSON.parse(await fs.readFile(cassettePath(id), "utf8"));
    return c && typeof c === "object" && c.calls && typeof c.calls === "object" ? (c as Cassette) : null;
  } catch {
    return null;
  }
}
