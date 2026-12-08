import { ClaudeLLM } from "./claude";
import { CostTracker } from "./cost";
import type { LLM } from "./types";

export const DEFAULT_MODEL = process.env.ANALYSIS_MODEL || "claude-opus-5-5";

/** Spend limit for one run, in USD. Set RUN_SPEND_LIMIT_USD to change it. */
export function runSpendLimit(): number {
  const v = Number(process.env.RUN_SPEND_LIMIT_USD);
  return Number.isFinite(v) && v > 0 ? v : 3;
}

export function hasLiveCredentials(): boolean {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function liveLLM(limitUsd = runSpendLimit()): { llm: LLM; tracker: CostTracker } {
  const tracker = new CostTracker(limitUsd);
  return { llm: new ClaudeLLM(tracker, DEFAULT_MODEL), tracker };
}
