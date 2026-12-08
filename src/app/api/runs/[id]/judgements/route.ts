import { z } from "zod";
import { DEMO_JUDGEMENTS, demoCaseForProfile, loadCassette } from "@/lib/demo";
import { HumanJudgement, Report } from "@/lib/domain/schema";
import { jsonError, sseResponse } from "@/lib/http/sse";
import { accessDenied, checkTotalBudget, hasLiveCredentials, liveLLM, recordSpend } from "@/lib/llm";
import { CostTracker } from "@/lib/llm/cost";
import { ReplayLLM } from "@/lib/llm/recorded";
import type { LLM } from "@/lib/llm/types";
import { applyJudgements } from "@/lib/pipeline/run";
import { mergeReports } from "@/lib/report-merge";
import { loadReport, saveReport } from "@/lib/store";

export const maxDuration = 300;

const RUN_ID = /^[a-zA-Z0-9-]{1,64}$/;
const Body = z.object({ market: z.string(), judgements: z.array(HumanJudgement).length(3) });

/** One verdict update per run at a time (double clicks, two markets at once). */
const inFlight = new Set<string>();

/**
 * POST { market, judgements: [answers to h1, h2, h3] } -> SSE stream.
 * The verdict is final only after a person has made the three judgement calls.
 * Recorded demo runs replay the recorded final verdict at no cost.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!RUN_ID.test(id)) return jsonError(404, "No report with that id.");
  const body = await req.json().catch(() => null);
  // On Vercel another instance may have written the report, so the browser sends its copy too.
  const sent = Report.safeParse(body?.report);
  const browserCopy = sent.success && sent.data.runId === id ? sent.data : null;
  const serverCopy = await loadReport(id);
  const report = serverCopy && browserCopy ? mergeReports(serverCopy, browserCopy) : (serverCopy ?? browserCopy);
  if (!report) return jsonError(404, "No report with that id.");

  const parsed = Body.safeParse(body);
  if (!parsed.success) return jsonError(400, "Answer all three local checks (agree, disagree or unsure).", { issues: parsed.error.issues });
  const { market } = parsed.data;
  let judgements = parsed.data.judgements;
  const mr = report.markets.find((m) => m.market === market);
  if (!mr) return jsonError(404, "That market is not in this report.");
  const expected = mr.draftVerdict.humanChecks.map((h) => h.id).sort().join();
  if ([...new Set(judgements.map((j) => j.checkId))].sort().join() !== expected) return jsonError(400, "Answer each of the three checks once.");

  let llm: LLM;
  let tracker = new CostTracker(Infinity);
  if (report.mode === "recorded") {
    const caseId = demoCaseForProfile(report.profile);
    const cassette = caseId ? await loadCassette(caseId) : null;
    if (!cassette) return jsonError(404, "This demo has no recorded final verdict.");
    llm = new ReplayLLM(cassette, 400);
    // A replay can only show the verdict that was recorded, so it carries the recorded answers.
    judgements = DEMO_JUDGEMENTS;
  } else {
    if (accessDenied(req)) return jsonError(401, "Enter the access code to update the verdict.");
    if (!hasLiveCredentials()) return jsonError(503, "The AI is not configured on this server yet.");
    const capped = await checkTotalBudget(1);
    if (capped) return jsonError(503, capped);
    ({ llm, tracker } = liveLLM(1));
  }

  const key = `${id}`;
  if (inFlight.has(key)) return jsonError(409, "The verdict is already being updated.");
  inFlight.add(key);

  return sseResponse(async (emit) => {
    try {
      const updated = await applyJudgements({ llm, tracker, report, market, judgements, emit });
      // Reload and merge only this market, in case the report changed meanwhile.
      const saved = await loadReport(id);
      const latest = saved ? mergeReports(saved, report) : report;
      const merged = { ...latest, cost: updated.cost, markets: latest.markets.map((m) => (m.market === market ? updated.markets.find((u) => u.market === market)! : m)) };
      await saveReport(merged);
      emit({ type: "done", runId: id, report: merged });
    } finally {
      inFlight.delete(key);
      if (report.mode === "live") await recordSpend(tracker.cost.usd);
    }
  });
}
