/**
 * Spend tracking per run, with a hard stop. Prices are US dollars per million
 * tokens (Anthropic first-party list prices). Cache writes are 1.25x input.
 */
import type { RunCost } from "../domain/schema";

type Price = { input: number; output: number; cacheRead: number };

const PRICES: Record<string, Price> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};
const WEB_SEARCH_USD = 10 / 1000;

export type UsageLike = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
};

export class BudgetExceededError extends Error {
  constructor(
    public spent: number,
    public limit: number,
  ) {
    super(`This run stopped at $${spent.toFixed(2)} because it reached its spend limit of $${limit.toFixed(2)}.`);
  }
}

export class CostTracker {
  readonly cost: RunCost = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 0, usd: 0 };

  private reserved = 0;

  constructor(private readonly limitUsd: number) {}

  /**
   * Hold back an estimated cost before a call starts, so parallel calls cannot
   * all pass the check at $0 and overshoot together. Release after the call.
   */
  reserve(estimateUsd: number): () => void {
    if (this.cost.usd + this.reserved + estimateUsd > this.limitUsd) throw new BudgetExceededError(this.cost.usd, this.limitUsd);
    this.reserved += estimateUsd;
    let released = false;
    return () => {
      if (!released) this.reserved -= estimateUsd;
      released = true;
    };
  }

  add(model: string, u: UsageLike) {
    const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
    const cacheRead = u.cache_read_input_tokens ?? 0;
    const cacheWrite = u.cache_creation_input_tokens ?? 0;
    const searches = u.server_tool_use?.web_search_requests ?? 0;
    this.cost.inputTokens += u.input_tokens;
    this.cost.outputTokens += u.output_tokens;
    this.cost.cacheReadTokens += cacheRead;
    this.cost.cacheWriteTokens += cacheWrite;
    this.cost.webSearches += searches;
    this.cost.usd +=
      (u.input_tokens * p.input + cacheWrite * p.input * 1.25 + cacheRead * p.cacheRead + u.output_tokens * p.output) / 1_000_000 +
      searches * WEB_SEARCH_USD;
  }

  /** Call before each request: refuses to start a call once the limit is reached. */
  assertWithinBudget() {
    if (this.cost.usd >= this.limitUsd) throw new BudgetExceededError(this.cost.usd, this.limitUsd);
  }
}
