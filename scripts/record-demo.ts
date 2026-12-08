/**
 * Record a demo case: runs the real pipeline once against the live API,
 * including the final verdict with fixed local answers, and saves every model
 * response to fixtures/<case>.cassette.json.
 *
 *   npm run record-demo starbucks-au-2000
 *   npm run record-demo starbucks-au-2000 -- --resume   (reuse the calls an unfinished recording already paid for)
 *
 * Costs one real run. Needs ANTHROPIC_API_KEY (or `ant auth login`).
 */
import { promises as fs } from "node:fs";
import { DEMO_CASES, DEMO_JUDGEMENTS, cassettePath, demoProvenance, isDemoCase } from "../src/lib/demo";
import { DEFAULT_MODEL, hasLiveCredentials, liveLLM, recordSpend, runSpendLimit } from "../src/lib/llm";
import { type Cassette, RecordingLLM } from "../src/lib/llm/recorded";
import { applyJudgements, runAnalysis } from "../src/lib/pipeline/run";

async function main() {
  const id = process.argv[2] ?? "";
  if (!isDemoCase(id)) throw new Error(`Unknown case. Choose one of: ${Object.keys(DEMO_CASES).join(", ")}`);
  if (!hasLiveCredentials()) {
    throw new Error("No API key found. Put ANTHROPIC_API_KEY=... in .env.local in the project folder, then run this again.");
  }
  const demo = DEMO_CASES[id];
  const { llm: live, tracker } = liveLLM(runSpendLimit());
  let resume: Cassette | undefined;
  if (process.argv.includes("--resume")) {
    resume = JSON.parse(await fs.readFile(cassettePath(id), "utf8")) as Cassette;
    console.log(`Resuming: ${Object.keys(resume.calls).length} calls already recorded will be reused.`);
  }
  const llm = new RecordingLLM(live, DEFAULT_MODEL, resume);
  const log = (e: unknown) => console.log(JSON.stringify(e).slice(0, 300));

  try {
    let report = await runAnalysis({ llm, tracker, profile: demo.profile, provenance: demoProvenance(demo.profile), emit: log, mode: "live" });
    for (const m of report.markets) {
      report = await applyJudgements({ llm, tracker, report, market: m.market, judgements: DEMO_JUDGEMENTS, emit: log });
    }
    const broken = report.failedMarkets.length > 0 || report.markets.some((m) => m.failed.length > 0);
    if (broken) {
      throw new Error("The run was not complete, so the recording was not saved. See the errors above.");
    }
    await fs.mkdir("fixtures", { recursive: true });
    await fs.writeFile(cassettePath(id), JSON.stringify(llm.cassette, null, 2));
    await fs.mkdir(".data/runs", { recursive: true });
    await fs.writeFile(`.data/runs/${report.runId}.json`, JSON.stringify(report, null, 2));
    console.log(`\nSaved ${cassettePath(id)}.`);
  } finally {
    await recordSpend(tracker.cost.usd);
    console.log(`Spent $${tracker.cost.usd.toFixed(2)} (${tracker.cost.webSearches} searches).`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
