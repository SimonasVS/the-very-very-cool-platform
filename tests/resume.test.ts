import { describe, expect, it } from "vitest";
import { CostTracker } from "../src/lib/llm/cost";
import { RecordingLLM, ReplayLLM } from "../src/lib/llm/recorded";
import { runAnalysis } from "../src/lib/pipeline/run";
import { fullProfile, moduleOut, verdictCalls } from "./helpers";
import { MODULE_IDS } from "../src/lib/domain/schema";

describe("resuming an unfinished recording", () => {
  it("reuses recorded calls and only asks the API for the missing ones", async () => {
    const resume = { recordedAt: "", model: "t", calls: {} as Record<string, unknown> };
    resume.calls["m1:research"] = [{ text: "## Cultural fit and habits\n- Tea is everywhere", citations: [{ url: "https://ex.com/1", title: "Ex", quote: "q" }] }];
    for (const m of MODULE_IDS) resume.calls[`m1:module:${m}`] = moduleOut();
    const live = new ReplayLLM({ recordedAt: "", model: "t", calls: verdictCalls("m1:verdict") });
    const rec = new RecordingLLM(live, "t", resume);
    const r = await runAnalysis({ llm: rec, tracker: new CostTracker(1), profile: fullProfile(), provenance: {}, emit: () => {}, mode: "recorded" });
    expect(r.failedMarkets).toEqual([]);
    expect(rec.reused).toHaveLength(1 + MODULE_IDS.length);
    expect(Object.keys(rec.cassette.calls)).toEqual(expect.arrayContaining(["m1:verdict", "m1:verdict:plan", "m1:research"]));
    expect(r.markets[0].draftVerdict.riskyAssumptions[0].test.name).toBe("Fake door");
  });
});
