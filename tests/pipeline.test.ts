import { describe, expect, it } from "vitest";
import { CostTracker, BudgetExceededError } from "../src/lib/llm/cost";
import { ReplayLLM } from "../src/lib/llm/recorded";
import { applyJudgements, InsufficientInputError, runAnalysis } from "../src/lib/pipeline/run";
import { buildProvenance } from "../src/lib/pipeline/intake";
import { MODULE_IDS, type RunEvent } from "../src/lib/domain/schema";
import { fullProfile, moduleOut, verdictCalls } from "./helpers";

function cassette(extra: Record<string, unknown> = {}) {
  const calls: Record<string, unknown> = {
    "m1:research": [
      { text: "## Cultural fit and habits\n- ", citations: [] },
      { text: "Bottled tea is sold in every convenience store", citations: [{ url: "https://ex.com/1", title: "Ex", quote: "q" }] },
      { text: "\n- ", citations: [] },
      { text: "Green tea dominates the shelf", citations: [{ url: "https://ex.com/2", title: "Ex2", quote: "q2" }] },
    ],
    ...verdictCalls("m1:verdict", "test_first"),
    ...verdictCalls("m1:verdict:final", "adapt"),
    ...extra,
  };
  for (const m of MODULE_IDS) calls[`m1:module:${m}`] = moduleOut(m === "price_wtp" ? "high" : "low");
  return { recordedAt: "", model: "test", calls };
}

describe("runAnalysis (replayed)", () => {
  it("produces a report, streams events in order, and scrubs invented evidence ids", async () => {
    const events: RunEvent[] = [];
    const report = await runAnalysis({
      llm: new ReplayLLM(cassette()),
      tracker: new CostTracker(1),
      profile: fullProfile(),
      provenance: {},
      emit: (e) => events.push(e),
      mode: "recorded",
    });
    const m = report.markets[0];
    expect(m.evidence.map((e) => e.id)).toEqual(["m1-1", "m1-2"]);
    expect(m.modules.map((x) => x.moduleId)).toEqual([...MODULE_IDS]);
    expect(m.modules[0].findings[0].evidenceIds).toEqual(["m1-1"]);
    expect(m.draftVerdict.riskyAssumptions[0].evidenceIds).toEqual(["m1-2"]);
    expect(m.finalVerdict).toBeNull();

    const types = events.map((e) => e.type);
    expect(types[0]).toBe("run_started");
    expect(types.filter((t) => t === "finding")).toHaveLength(2);
    expect(types.filter((t) => t === "module")).toHaveLength(6);
    expect(types.indexOf("verdict")).toBeGreaterThan(types.lastIndexOf("module"));
  });

  it("marks modules limited and reports blocked ones when inputs are missing", async () => {
    const p = fullProfile();
    p.product.form = null;
    p.pricing.unitCost = null;
    const report = await runAnalysis({ llm: new ReplayLLM(cassette()), tracker: new CostTracker(1), profile: p, provenance: {}, emit: () => {}, mode: "recorded" });
    const m = report.markets[0];
    expect(m.blocked.map((b) => b.moduleId)).toEqual(["operations"]);
    const price = m.modules.find((x) => x.moduleId === "price_wtp")!;
    expect(price.status).toBe("limited");
    expect(price.limitations.length).toBeGreaterThan(0);
  });

  it("refuses to run below the hard minimum", async () => {
    const p = fullProfile();
    p.targetMarkets = [];
    await expect(runAnalysis({ llm: new ReplayLLM(cassette()), tracker: new CostTracker(1), profile: p, provenance: {}, emit: () => {}, mode: "recorded" })).rejects.toBeInstanceOf(
      InsufficientInputError,
    );
  });

  it("finalises the verdict with human judgements", async () => {
    const llm = new ReplayLLM(cassette());
    const report = await runAnalysis({ llm, tracker: new CostTracker(1), profile: fullProfile(), provenance: {}, emit: () => {}, mode: "recorded" });
    const judgements = ["h1", "h2", "h3"].map((checkId) => ({ checkId, answer: "agree" as const, note: "" }));
    const updated = await applyJudgements({ llm, tracker: new CostTracker(1), report, market: "Japan", judgements, emit: () => {} });
    expect(updated.markets[0].finalVerdict?.verdict).toBe("adapt");
    expect(updated.markets[0].judgements).toHaveLength(3);
  });
});

describe("CostTracker", () => {
  it("prices tokens, cache and searches, and stops at the limit", () => {
    const t = new CostTracker(0.05);
    t.add("claude-opus-5-5", { input_tokens: 1000, output_tokens: 1000, cache_read_input_tokens: 10000, cache_creation_input_tokens: 0, server_tool_use: { web_search_requests: 2 } });
    // 1000*4 + 10000*0.2 + 1000*20 = 26000 per 1M = 0.026; + 2 searches * 0.01 = 0.046
    expect(t.cost.usd).toBeCloseTo(0.046, 5);
    expect(() => t.assertWithinBudget()).not.toThrow();
    t.add("claude-opus-5-5", { input_tokens: 2000, output_tokens: 0 });
    expect(() => t.assertWithinBudget()).toThrow(BudgetExceededError);
  });
});

describe("buildProvenance", () => {
  it("tags each filled field by where it came from", () => {
    const p = fullProfile();
    const prov = buildProvenance(p, ["pricing.unitCost"], ["customers.homeUsageHabit"]);
    expect(prov["pricing.unitCost"]).toBe("file");
    expect(prov["customers.homeUsageHabit"]).toBe("inferred");
    expect(prov["product.description"]).toBe("user");
    expect(prov["financials.notes"]).toBeUndefined();
  });
});
