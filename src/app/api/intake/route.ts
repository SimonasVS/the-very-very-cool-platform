import { evaluateGate } from "@/lib/domain/sufficiency";
import { jsonError } from "@/lib/http/sse";
import { accessDenied, checkTotalBudget, hasLiveCredentials, liveLLM, recordSpend } from "@/lib/llm";
import { extractProfile, type UploadedFile } from "@/lib/pipeline/intake";

export const maxDuration = 120;

const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** The API takes about 32 MB per request; base64 adds a third. */
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_PITCH_CHARS = 8000;

/**
 * POST multipart/form-data: pitch (text) + files (0 to 5).
 * Returns a pre-filled profile with provenance, follow-up questions and the gate.
 */
export async function POST(req: Request) {
  if (accessDenied(req)) return jsonError(401, "Enter the access code to use the AI intake.");
  if (!hasLiveCredentials()) return jsonError(503, "The AI is not configured on this server yet.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_TOTAL_BYTES + 1024 * 1024) return jsonError(413, "Files are too large together. Keep them under 20 MB in total.");
  const capped = await checkTotalBudget(0.5);
  if (capped) return jsonError(503, capped);
  const form = await req.formData().catch(() => null);
  if (!form) return jsonError(400, "Send the description and files as form data.");

  const pitch = String(form.get("pitch") ?? "").trim();
  if (pitch.length > MAX_PITCH_CHARS) return jsonError(400, `Keep the description under ${MAX_PITCH_CHARS.toLocaleString("en")} characters; attach longer documents as files.`);
  if (pitch.length < 20) return jsonError(400, "Describe what you sell and where you want to launch, in at least a sentence.");

  const entries = form.getAll("files").filter((f): f is File => f instanceof File);
  if (entries.length > MAX_FILES) return jsonError(400, `Attach at most ${MAX_FILES} files.`);
  if (entries.reduce((n, f) => n + f.size, 0) > MAX_TOTAL_BYTES) return jsonError(413, "Files are too large together. Keep them under 20 MB in total.");
  const files: UploadedFile[] = [];
  for (const f of entries) {
    if (f.size > MAX_FILE_BYTES) return jsonError(400, `${f.name} is larger than 10 MB.`);
    files.push({ name: f.name, mediaType: f.type || "application/octet-stream", base64: Buffer.from(await f.arrayBuffer()).toString("base64") });
  }

  const { llm, tracker } = liveLLM(0.5);
  try {
    const result = await extractProfile(llm, pitch, files);
    return Response.json({ ...result, gate: evaluateGate(result.profile, result.provenance), costUsd: tracker.cost.usd });
  } catch (err) {
    return jsonError(502, err instanceof Error ? err.message : "Could not read the description.");
  } finally {
    await recordSpend(tracker.cost.usd);
  }
}
