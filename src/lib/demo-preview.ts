/**
 * A slice of the recorded Starbucks run for the landing page: the real
 * verdict, tests and sources, read straight from the recording.
 */
import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DEMO_CASES } from "./demo";
import type { CheapTest, VerdictDecision, VerdictPlan } from "./domain/schema";
import { hindsightTerms, toEvidence } from "./pipeline/research";
import type { CitedText } from "./llm/types";

export type DemoPreview = {
  verdict: VerdictDecision["verdict"];
  oneLiner: string;
  risks: { severity: string; assumption: string; test: Pick<CheapTest, "name" | "costEstimate" | "durationDays" | "killCriterion"> }[];
  sources: { domain: string; title: string; url: string }[];
  findings: number;
};

export function loadDemoPreview(): DemoPreview | null {
  try {
    const c = JSON.parse(readFileSync(path.join(process.cwd(), "fixtures", "starbucks-au-2000.cassette.json"), "utf8")).calls;
    const d = c["m1:verdict"] as VerdictDecision;
    const p = c["m1:verdict:plan"] as VerdictPlan;
    const ev = toEvidence(c["m1:research"] as CitedText[], "Australia", { hindsightTerms: hindsightTerms(DEMO_CASES["starbucks-au-2000"].profile) });
    const seen = new Set<string>();
    const sources = ev
      .flatMap((e) => e.sources)
      .map((s) => ({ url: s.url, title: s.title ?? s.url, domain: new URL(s.url).hostname.replace(/^www\./, "") }))
      .filter((s) => (seen.has(s.domain) ? false : (seen.add(s.domain), true)));
    return {
      verdict: d.verdict,
      oneLiner: d.oneLiner,
      risks: d.riskyAssumptions.slice(0, 3).map((a, i) => ({ severity: a.severity, assumption: a.assumption, test: p.tests[i] })),
      sources,
      findings: ev.length,
    };
  } catch {
    return null;
  }
}
