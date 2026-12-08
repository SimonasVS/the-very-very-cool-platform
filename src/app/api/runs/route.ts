import { promises as fs } from "node:fs";
import path from "node:path";
import { CompanyProfile, ProvenanceMap } from "@/lib/domain/schema";
import { evaluateGate } from "@/lib/domain/sufficiency";
import { jsonError, sseResponse } from "@/lib/http/sse";
import { DEFAULT_MODEL, hasLiveCredentials, liveLLM } from "@/lib/llm";
import { RecordingLLM } from "@/lib/llm/recorded";
import { runAnalysis } from "@/lib/pipeline/run";
import { saveReport } from "@/lib/store";

export const maxDuration = 800;

/**
 * POST { profile, provenance } -> Server-Sent Events stream of the live run.
 * Refuses (422) when the hard minimum inputs are missing, naming each one.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = CompanyProfile.safeParse(body?.profile);
  if (!parsed.success) return jsonError(400, "The profile is not in the expected shape.", { issues: parsed.error.issues });
  const profile = parsed.data;

  const gate = evaluateGate(profile);
  if (!gate.canRun) return jsonError(422, "Some required information is missing.", { missing: gate.missingHardMinimum, gate });
  if (!hasLiveCredentials()) return jsonError(503, "The AI is not configured on this server yet. Try the recorded demo.");

  const provenance = ProvenanceMap.safeParse(body?.provenance ?? {}).data ?? {};
  const { llm: live, tracker } = liveLLM();
  const record = process.env.RECORD_RUNS === "1";
  const llm = record ? new RecordingLLM(live, DEFAULT_MODEL) : live;

  return sseResponse(async (emit) => {
    try {
      const report = await runAnalysis({ llm, tracker, profile, provenance, emit, mode: "live" });
      await saveReport(report);
      if (llm instanceof RecordingLLM) {
        const dir = path.join(process.cwd(), ".data", "cassettes");
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, `${report.runId}.json`), JSON.stringify({ profile, cassette: llm.cassette }, null, 2));
      }
      emit({ type: "cost", usd: tracker.cost.usd });
      emit({ type: "done", runId: report.runId });
    } finally {
      console.info(`[run] spent $${tracker.cost.usd.toFixed(3)} (${tracker.cost.webSearches} searches)`);
    }
  });
}
