import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { CompanyProfile, ProvenanceMap } from "@/lib/domain/schema";
import { evaluateGate } from "@/lib/domain/sufficiency";
import { jsonError, sseResponse } from "@/lib/http/sse";
import { accessDenied, checkTotalBudget, DEFAULT_MODEL, hasLiveCredentials, liveLLM, recordSpend, runSpendLimit } from "@/lib/llm";
import { RecordingLLM } from "@/lib/llm/recorded";
import { MAX_MARKETS, runAnalysis, uniqueMarkets } from "@/lib/pipeline/run";
import { dataDir } from "@/lib/data-dir";
import { saveReport } from "@/lib/store";

/** 300 s is the most the free Vercel plan allows; longer runs are cut off there. */
export const maxDuration = 300;

/**
 * POST { profile, provenance } -> Server-Sent Events stream of the live run.
 * Refuses (422) when the hard minimum inputs are missing, naming each one.
 */
export async function POST(req: Request) {
  if (accessDenied(req)) return jsonError(401, "Enter the access code to run a live analysis.");
  const body = await req.json().catch(() => null);
  const parsed = CompanyProfile.safeParse(body?.profile);
  if (!parsed.success) return jsonError(400, "The profile is not in the expected shape.", { issues: parsed.error.issues });
  const profile = parsed.data;

  const provenance = ProvenanceMap.safeParse(body?.provenance ?? {}).data ?? {};
  const gate = evaluateGate(profile, provenance);
  if (!gate.canRun) return jsonError(422, "Some required information is missing.", { missing: gate.missingHardMinimum, missingFields: gate.missingHardMinimumFields, gate });
  if (profile.targetMarkets.length > MAX_MARKETS) return jsonError(422, `Analyse at most ${MAX_MARKETS} markets at a time.`);
  if (!hasLiveCredentials()) return jsonError(503, "The AI is not configured on this server yet. Try the recorded demo.");
  const limit = runSpendLimit() * uniqueMarkets(profile).length;
  const capped = await checkTotalBudget(limit);
  if (capped) return jsonError(503, capped);

  const { llm: live, tracker } = liveLLM(limit);
  const llm = process.env.RECORD_RUNS === "1" ? new RecordingLLM(live, DEFAULT_MODEL) : live;
  const runId = randomUUID();

  return sseResponse(async (emit) => {
    try {
      const report = await runAnalysis({ llm, tracker, profile, provenance, emit, mode: "live", runId });
      await saveReport(report);
      if (llm instanceof RecordingLLM) {
        const dir = dataDir("cassettes");
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, `${report.runId}.cassette.json`), JSON.stringify(llm.cassette, null, 2));
      }
      emit({ type: "cost", usd: tracker.cost.usd });
      emit({ type: "done", runId: report.runId, report });
    } finally {
      await recordSpend(tracker.cost.usd);
      console.info(`[run ${runId}] spent $${tracker.cost.usd.toFixed(3)} (${tracker.cost.webSearches} searches)`);
    }
  });
}
