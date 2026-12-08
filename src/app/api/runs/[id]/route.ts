import { jsonError } from "@/lib/http/sse";
import { loadReport } from "@/lib/store";

/** GET -> the saved report for a run. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const report = await loadReport(id);
  return report ? Response.json(report) : jsonError(404, "No report with that id.");
}
