import { DEMO_CASES, demoProvenance, isDemoCase, loadCassette } from "@/lib/demo";
import { jsonError, sseResponse } from "@/lib/http/sse";
import { CostTracker } from "@/lib/llm/cost";
import { ReplayLLM } from "@/lib/llm/recorded";
import { runAnalysis } from "@/lib/pipeline/run";
import { saveReport } from "@/lib/store";

/** GET -> SSE replay of a recorded real run. Free; paced so it reads like a live run (?pace=ms per call). */
export async function GET(req: Request, ctx: { params: Promise<{ case: string }> }) {
  const { case: id } = await ctx.params;
  if (!isDemoCase(id)) return jsonError(404, "Unknown demo case.");
  const cassette = await loadCassette(id);
  if (!cassette) return jsonError(404, "This demo has not been recorded yet.");

  const pace = Number(new URL(req.url).searchParams.get("pace") ?? 600);
  const llm = new ReplayLLM(cassette, Math.min(Math.max(Number.isFinite(pace) ? pace : 600, 0), 3000));
  const profile = DEMO_CASES[id].profile;
  return sseResponse(async (emit) => {
    const report = await runAnalysis({ llm, tracker: new CostTracker(Infinity), profile, provenance: demoProvenance(profile), emit, mode: "recorded" });
    await saveReport(report);
    emit({ type: "done", runId: report.runId, report });
  });
}
