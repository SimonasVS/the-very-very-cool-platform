import { describe, expect, it } from "vitest";
import { CompanyProfile } from "../src/lib/domain/schema";
import { evaluateGate } from "../src/lib/domain/sufficiency";
import { fullProfile } from "./helpers";

describe("input sufficiency gate", () => {
  it("blocks an empty profile and names every hard minimum", () => {
    const g = evaluateGate(CompanyProfile.parse({ company: {}, product: {}, pricing: {}, scale: {}, entry: {}, customers: {}, operations: {}, financials: {} }));
    expect(g.canRun).toBe(false);
    expect(g.missingHardMinimum).toHaveLength(5);
    expect(g.strength).toBe(0);
  });

  it("runs everything at full strength when all inputs are present", () => {
    const g = evaluateGate(fullProfile());
    expect(g.canRun).toBe(true);
    expect(g.modules.every((m) => m.status === "full")).toBe(true);
    expect(g.strength).toBe(100);
  });

  it("marks pricing as limited, with the reason, when unit economics are missing", () => {
    const p = fullProfile();
    p.pricing.unitCost = null;
    const g = evaluateGate(p);
    expect(g.canRun).toBe(true);
    const price = g.modules.find((m) => m.moduleId === "price_wtp")!;
    expect(price.status).toBe("limited");
    expect(price.limitations.join(" ")).toMatch(/unit cost or gross margin.*break-even/);
  });

  it("accepts a gross margin instead of a unit cost", () => {
    const p = fullProfile();
    p.pricing.unitCost = null;
    p.pricing.grossMarginPct = 60;
    expect(evaluateGate(p).modules.find((m) => m.moduleId === "price_wtp")!.status).toBe("full");
  });

  it("blocks operations, but still allows the run, when the product type is unknown", () => {
    const p = fullProfile();
    p.product.form = null;
    const g = evaluateGate(p);
    expect(g.canRun).toBe(true);
    expect(g.modules.find((m) => m.moduleId === "operations")!.status).toBe("blocked");
  });

  it("does not let an unconfirmed AI guess satisfy a required field", () => {
    const g = evaluateGate(fullProfile(), { "pricing.plannedLocalPrice": "inferred", "pricing.homePrice": "inferred" });
    expect(g.canRun).toBe(false);
    expect(g.missingHardMinimum).toEqual(["Your price (at home or planned locally) (confirm our guess)"]);
    expect(evaluateGate(fullProfile(), { "pricing.homePrice": "user", "pricing.plannedLocalPrice": "inferred" }).canRun).toBe(true);
  });

  it("treats 'undecided' as a valid entry answer", () => {
    const p = fullProfile();
    p.entry.mode = "undecided";
    expect(evaluateGate(p).canRun).toBe(true);
    p.entry.mode = null;
    expect(evaluateGate(p).missingHardMinimum).toContain("How you plan to enter (or 'undecided')");
  });
});
