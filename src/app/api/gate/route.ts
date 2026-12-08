import { CompanyProfile, ProvenanceMap } from "@/lib/domain/schema";
import { evaluateGate } from "@/lib/domain/sufficiency";
import { jsonError } from "@/lib/http/sse";

/** POST { profile, provenance? } -> which modules can run, which are limited, and why. Free: no model call. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = CompanyProfile.safeParse(body?.profile ?? {});
  if (!parsed.success) return jsonError(400, "The profile is not in the expected shape.", { issues: parsed.error.issues });
  return Response.json(evaluateGate(parsed.data, ProvenanceMap.safeParse(body?.provenance ?? {}).data ?? {}));
}
