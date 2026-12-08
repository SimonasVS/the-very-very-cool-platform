import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "../data-dir";
import { ClaudeLLM } from "./claude";
import { CostTracker } from "./cost";
import type { LLM } from "./types";

export const DEFAULT_MODEL = process.env.ANALYSIS_MODEL || "claude-opus-5-5";

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Spend limit for one run, in USD. */
export const runSpendLimit = () => num(process.env.RUN_SPEND_LIMIT_USD, 3);

export function hasLiveCredentials(): boolean {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function liveLLM(limitUsd = runSpendLimit(), signal?: AbortSignal): { llm: LLM; tracker: CostTracker } {
  const tracker = new CostTracker(limitUsd);
  return { llm: new ClaudeLLM(tracker, DEFAULT_MODEL, signal), tracker };
}

/* ------------------------------------------------------------------ */
/* Server-wide spend ledger: refuses new paid work once the total cap  */
/* (TOTAL_SPEND_LIMIT_USD) would be passed. Unset means no total cap.  */
/* ------------------------------------------------------------------ */

const LEDGER = dataDir("spend.json");

export async function totalSpent(): Promise<number> {
  try {
    return Number(JSON.parse(await fs.readFile(LEDGER, "utf8")).usd) || 0;
  } catch {
    return 0;
  }
}

/** Returns an error message if starting work that may cost `upToUsd` would pass the total cap. */
export async function checkTotalBudget(upToUsd: number): Promise<string | null> {
  const cap = Number(process.env.TOTAL_SPEND_LIMIT_USD);
  if (!Number.isFinite(cap) || cap <= 0) return null;
  const spent = await totalSpent();
  return spent + upToUsd > cap ? "This server has reached its spending limit for the AI. Try the recorded demo instead." : null;
}

let ledgerWrite = Promise.resolve();
export function recordSpend(usd: number): Promise<void> {
  ledgerWrite = ledgerWrite.then(async () => {
    const spent = await totalSpent();
    await fs.mkdir(path.dirname(LEDGER), { recursive: true });
    await fs.writeFile(LEDGER, JSON.stringify({ usd: spent + usd, updatedAt: new Date().toISOString() }));
  });
  return ledgerWrite;
}

/** Optional shared access code for the paid endpoints (header x-access-code). */
export function accessDenied(req: Request): boolean {
  const code = process.env.ACCESS_CODE;
  return !!code && req.headers.get("x-access-code") !== code;
}
