import { z } from "zod";
import { HumanJudgement } from "@/lib/domain/schema";
import { jsonError, sseResponse } from "@/lib/http/sse";
import { hasLiveCredentials, liveLLM } from "@/lib/llm";
import { applyJudgements } from "@/lib/pipeline/run";
import { loadReport, saveReport } from "@/lib/store";

export const maxDuration = 300;

const Body = z.object({ market: z.string(), judgements: z.array(HumanJudgement).min(3).max(3) });

/**
 * POST { market, judgements: [3 answers to the human checks] } -> SSE stream.
 * The verdict is final only after a person has made the three judgement calls.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const report = await loadReport(id);
  if (!report) return jsonError(404, "No report with that id.");

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Answer all three local checks (agree, disagree or unsure).", { issues: parsed.error.issues });
  const mr = report.markets.find((m) => m.market === parsed.data.market);
  if (!mr) return jsonError(404, "That market is not in this report.");
  const ids = new Set(mr.draftVerdict.humanChecks.map((h) => h.id));
  if (!parsed.data.judgements.every((j) => ids.has(j.checkId))) return jsonError(400, "Those answers do not match this report's checks.");
  if (!hasLiveCredentials()) return jsonError(503, "The AI is not configured on this server yet.");

  const { llm, tracker } = liveLLM(1);
  return sseResponse(async (emit) => {
    const updated = await applyJudgements({ llm, tracker, report, market: parsed.data.market, judgements: parsed.data.judgements, emit });
    await saveReport(updated);
    emit({ type: "done", runId: updated.runId });
  });
}
