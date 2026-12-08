import { describe, expect, it } from "vitest";
import { MODULE_IDS, type RunEvent } from "../src/lib/domain/schema";
import { BudgetExceededError, CostTracker } from "../src/lib/llm/cost";
import { ReplayLLM } from "../src/lib/llm/recorded";
import { BOUNDARY } from "../src/lib/llm/types";
import { normaliseVerdict } from "../src/lib/pipeline/analyse";
import { sniffImage } from "../src/lib/pipeline/intake";
import { hindsightTerms, researchPrompt, toEvidence } from "../src/lib/pipeline/research";
import { runAnalysis, uniqueMarkets } from "../src/lib/pipeline/run";
import { advisorPlaybook } from "../src/lib/domain/theory";
import { DEMO_CASES } from "../src/lib/demo";
import { fullProfile, moduleOut, verdictCalls, verdictOut } from "./helpers";

const src = { url: "https://ex.com/a", title: "A", quote: "q" };

describe("toEvidence edge cases", () => {
  it("splits at boundaries, strips numbering, and never treats cited text as a heading", () => {
    const ev = toEvidence(
      [
        { text: "## Prices\n- ", citations: [] },
        { text: "A flat white costs A$4", citations: [src] },
        BOUNDARY,
        { text: "- Rents in Sydney CBD are very high", citations: [] },
        { text: "\n1. ", citations: [] },
        { text: "# 1 chain in the country is local", citations: [src] },
      ],
      "Australia",
    );
    expect(ev.map((e) => [e.claim, e.verified, e.topic])).toEqual([
      ["A flat white costs A$4", true, "Prices"],
      ["Rents in Sydney CBD are very high", false, "Prices"],
      ["# 1 chain in the country is local", true, "Prices"],
    ]);
  });

  it("hindsight guard also checks source titles and quotes", () => {
    const ev = toEvidence([{ text: "- The chain shut most stores in later years", citations: [{ url: "u", title: "Starbucks shuts stores", quote: "q" }] }], "Australia", {
      hindsightTerms: ["Starbucks"],
    });
    expect(ev).toHaveLength(0);
  });
});

describe("hindsight protection for the past-dated demo", () => {
  const p = DEMO_CASES["starbucks-au-2000"].profile;
  it("anonymises the company in the research prompt", () => {
    expect(researchPrompt(p, "Australia")).not.toMatch(/starbucks/i);
  });
  it("leaves the reference case out of the playbook", () => {
    expect(advisorPlaybook({ asOfYear: 2000 })).not.toMatch(/starbucks/i);
    expect(advisorPlaybook()).toMatch(/Starbucks/);
  });
  it("derives guard terms from the brand name", () => {
    expect(hindsightTerms(p)).toContain("Starbucks");
  });
});

describe("partial failure", () => {
  const base = () => {
    const calls: Record<string, unknown> = {
      "m1:research": [{ text: "## Cultural fit and habits\n- Bottled tea is sold in every convenience store", citations: [src] }],
      ...verdictCalls("m1:verdict"),
    };
    for (const m of MODULE_IDS) calls[`m1:module:${m}`] = moduleOut();
    return calls;
  };

  it("keeps going when one module fails", async () => {
    const calls = base();
    delete calls["m1:module:regulation"];
    const events: RunEvent[] = [];
    const r = await runAnalysis({ llm: new ReplayLLM({ recordedAt: "", model: "t", calls }), tracker: new CostTracker(1), profile: fullProfile(), provenance: {}, emit: (e) => events.push(e), mode: "recorded" });
    expect(r.markets[0].failed.map((f) => f.moduleId)).toEqual(["regulation"]);
    expect(r.markets[0].modules).toHaveLength(5);
    expect(events.some((e) => e.type === "module_failed")).toBe(true);
    expect(events.filter((e) => e.type === "progress").at(-1)).toMatchObject({ percent: 100 });
  });

  it("saves the other markets when one market fails", async () => {
    const calls = base();
    const p = fullProfile();
    p.targetMarkets = [{ country: "Japan", cities: [] }, { country: "Korea", cities: [] }];
    const events: RunEvent[] = [];
    const r = await runAnalysis({ llm: new ReplayLLM({ recordedAt: "", model: "t", calls }), tracker: new CostTracker(1), profile: p, provenance: {}, emit: (e) => events.push(e), mode: "recorded" });
    expect(r.markets.map((m) => m.market)).toEqual(["Japan"]);
    expect(r.failedMarkets.map((m) => m.market)).toEqual(["Korea"]);
    expect(events.find((e) => e.type === "error")).toMatchObject({ code: "market_failed", market: "Korea" });
  });
});

describe("normaliseVerdict", () => {
  it("forces three checks h1 to h3 and blocks 'go' with a serious unverified assumption", () => {
    const v = verdictOut("go");
    v.humanChecks = [{ ...v.humanChecks[0], id: "check-x" }];
    const n = normaliseVerdict(v);
    expect(n.humanChecks.map((h) => h.id)).toEqual(["h1", "h2", "h3"]);
    expect(n.verdict).toBe("test_first");
  });
  it("sets a kill scope for kill verdicts", () => {
    expect(normaliseVerdict(verdictOut("kill")).killScope).toBe("this_plan");
  });
});

describe("budget reservation", () => {
  it("refuses a parallel call that could overshoot the limit", () => {
    const t = new CostTracker(1);
    const r1 = t.reserve(0.6);
    expect(() => t.reserve(0.6)).toThrow(BudgetExceededError);
    r1();
    expect(() => t.reserve(0.6)).not.toThrow();
  });
});

describe("markets", () => {
  it("de-duplicates and caps at three", () => {
    const p = fullProfile();
    p.targetMarkets = ["Japan", "japan", "Korea", "Taiwan", "Vietnam"].map((country) => ({ country, cities: [] }));
    expect(uniqueMarkets(p)).toEqual(["Japan", "Korea", "Taiwan"]);
  });
});

describe("sniffImage", () => {
  it("reads the real type from the bytes", () => {
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]).toString("base64"))).toBe("image/png");
    expect(sniffImage(Buffer.from("not an image").toString("base64"))).toBeNull();
  });
});
