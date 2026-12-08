import { describe, expect, it } from "vitest";
import { toEvidence } from "../src/lib/pipeline/research";

const src = (n: number) => ({ url: `https://ex.com/${n}`, title: `T${n}`, quote: `q${n}` });

describe("toEvidence", () => {
  it("keeps citations on their own line, tracks headings, and marks uncited lines unverified", () => {
    const ev = toEvidence(
      [
        { text: "## Cultural fit and habits\n- ", citations: [] },
        { text: "Melbourne has a dense independent espresso cafe culture", citations: [src(1)] },
        { text: ".\n- Flat whites are the default order.\n", citations: [] },
        { text: "## Prices and willingness to pay\n- ", citations: [] },
        { text: "A local flat white costs around A$3.50", citations: [src(2), src(2)] },
      ],
      "Australia",
    );
    expect(ev).toHaveLength(3);
    expect(ev[0]).toMatchObject({ id: "aus-1", topic: "Cultural fit and habits", verified: true, claim: "Melbourne has a dense independent espresso cafe culture." });
    expect(ev[1]).toMatchObject({ verified: false, sources: [] });
    expect(ev[2]).toMatchObject({ topic: "Prices and willingness to pay", verified: true });
    expect(ev[2].sources).toHaveLength(1);
  });

  it("drops hindsight claims that name the company", () => {
    const ev = toEvidence([{ text: "- Starbucks closed most of its stores later on.\n- Cafes are everywhere in Sydney.", citations: [src(1)] }], "Australia", {
      hindsightTerms: ["Starbucks"],
    });
    expect(ev.map((e) => e.claim)).toEqual(["Cafes are everywhere in Sydney."]);
  });
});
