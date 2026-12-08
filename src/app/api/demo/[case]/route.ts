import { DEMO_CASES, type DemoCaseId, demoProvenance, loadCassette } from "@/lib/demo";
import { jsonError, sseResponse } from "@/lib/http/sse";
import { CostTracker } from "@/lib/llm/cost";
import { ReplayLLM } from "@/lib/llm/recorded";
import { runAnalysis } from "@/lib/pipeline/run";
import { saveReport } from "@/lib/store";

/** GET -> SSE replay of a recorded real run. Free and instant-ish (paced for the demo). */
export async function GET(req: Request, ctx: { params: Promise<{ case: string }> }) {
  const { case: id } = await ctx.params;
  if (!(id in DEMO_CASES)) return jsonError(404, "Unknown demo case.");
  const demo = DEMO_CASES[id as DemoCaseId];
  const cassette = await loadCassette(id as DemoCaseId);
  if (!cassette) return jsonError(404, "This demo has not been recorded yet.");

  const pace = Number(new URL(req.url).searchParams.get("pace") ?? 600);
  const llm = new ReplayLLM(cassette, Math.min(Math.max(pace, 0), 3000));
  const tracker = new CostTracker(Infinity);
  return sseResponse(async (emit) => {
    const report = await runAnalysis({ llm, tracker, profile: demo.profile, provenance: demoProvenance(demo.profile), emit, mode: "recorded" });
    await saveReport(report);
    emit({ type: "done", runId: report.runId });
  });
}
