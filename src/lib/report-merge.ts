import type { Report } from "./domain/schema";

/**
 * Two copies of the same run (server file and browser copy) can each hold a
 * final verdict the other lacks, because Vercel instances do not share files.
 * Keep `base`, and take any market's final verdict from `other` where base has none.
 */
export function mergeReports(base: Report, other: Report): Report {
  if (base.runId !== other.runId) return base;
  return {
    ...base,
    markets: base.markets.map((m) => {
      if (m.finalVerdict) return m;
      const o = other.markets.find((x) => x.market === m.market);
      return o?.finalVerdict ? o : m;
    }),
  };
}
