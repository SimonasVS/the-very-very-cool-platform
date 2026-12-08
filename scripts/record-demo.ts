/**
 * Record a demo case: runs the real pipeline once against the live API and
 * saves every model response to fixtures/<case>.cassette.json.
 *
 *   npx tsx scripts/record-demo.ts starbucks-au-2000
 *
 * Costs one real run. Needs ANTHROPIC_API_KEY (or `ant auth login`).
 */
import { promises as fs } from "node:fs";
import { DEMO_CASES, type DemoCaseId, cassettePath, demoProvenance } from "../src/lib/demo";
import { DEFAULT_MODEL, liveLLM } from "../src/lib/llm";
import { RecordingLLM } from "../src/lib/llm/recorded";
import { runAnalysis } from "../src/lib/pipeline/run";

async function main() {
  const id = process.argv[2] as DemoCaseId;
  if (!(id in DEMO_CASES)) throw new Error(`Unknown case. Choose one of: ${Object.keys(DEMO_CASES).join(", ")}`);
  const demo = DEMO_CASES[id];
  const { llm: live, tracker } = liveLLM();
  const llm = new RecordingLLM(live, DEFAULT_MODEL);

  const report = await runAnalysis({
    llm,
    tracker,
    profile: demo.profile,
    provenance: demoProvenance(demo.profile),
    emit: (e) => console.log(JSON.stringify(e)),
    mode: "live",
  });
  await fs.mkdir("fixtures", { recursive: true });
  await fs.writeFile(cassettePath(id), JSON.stringify(llm.cassette, null, 2));
  await fs.mkdir(".data/runs", { recursive: true });
  await fs.writeFile(`.data/runs/${report.runId}.json`, JSON.stringify(report, null, 2));
  console.log(`\nSaved ${cassettePath(id)}. Spent $${tracker.cost.usd.toFixed(2)} (${tracker.cost.webSearches} searches).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
