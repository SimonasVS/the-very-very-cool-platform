/**
 * Intake: turn a free-text pitch plus optional files into a structured
 * company profile, and record where every value came from.
 *
 * The user then confirms or corrects the pre-filled fields; nothing the model
 * inferred is treated as fact until confirmed.
 */
import { z } from "zod";
import { CompanyProfile, type ProvenanceMap } from "../domain/schema";
import type { ContextBlock, LLM } from "../llm/types";

const ExtractionOutput = z.object({
  profile: CompanyProfile,
  fromFiles: z.array(z.string()).describe("Dot paths of fields filled from the uploaded files, e.g. 'pricing.unitCost'"),
  inferred: z.array(z.string()).describe("Dot paths of fields you guessed rather than read; keep this honest"),
  followUps: z.array(z.string()).describe("Up to 3 short questions that would most improve the analysis"),
});

export type UploadedFile = { name: string; mediaType: string; base64: string };

export type IntakeResult = {
  profile: CompanyProfile;
  provenance: ProvenanceMap;
  followUps: string[];
  skippedFiles: { name: string; reason: string }[];
};

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const TEXT_TYPES = ["text/plain", "text/csv", "text/markdown", "application/json"];

export function filesToContext(files: UploadedFile[]): { blocks: ContextBlock[]; skipped: { name: string; reason: string }[] } {
  const blocks: ContextBlock[] = [];
  const skipped: { name: string; reason: string }[] = [];
  for (const f of files) {
    if (f.mediaType === "application/pdf") blocks.push({ kind: "pdf", base64: f.base64, name: f.name });
    else if ((IMAGE_TYPES as readonly string[]).includes(f.mediaType))
      blocks.push({ kind: "image", base64: f.base64, mediaType: f.mediaType as (typeof IMAGE_TYPES)[number], name: f.name });
    else if (TEXT_TYPES.includes(f.mediaType) || /\.(csv|txt|md|json)$/i.test(f.name))
      blocks.push({ kind: "text", text: `# File: ${f.name}\n${Buffer.from(f.base64, "base64").toString("utf8").slice(0, 200_000)}` });
    else skipped.push({ name: f.name, reason: "Unsupported file type. Use PDF, CSV, TXT or an image (export spreadsheets as CSV)." });
  }
  return { blocks, skipped };
}

export async function extractProfile(llm: LLM, pitch: string, files: UploadedFile[]): Promise<IntakeResult> {
  const { blocks, skipped } = filesToContext(files);
  const out = await llm.structured({
    system:
      "You turn a founder's description of their business and expansion plan, plus any attached documents, into a structured profile. Read numbers exactly from the documents. Do not invent numbers: leave a field null or empty when it is not given. Mark anything you guessed in 'inferred'.",
    context: blocks,
    task: `Founder's description:\n"""\n${pitch}\n"""\n\nFill the profile.`,
    schema: ExtractionOutput,
    effort: "low",
    label: "intake",
  });
  return { profile: out.profile, provenance: buildProvenance(out.profile, out.fromFiles, out.inferred), followUps: out.followUps.slice(0, 3), skippedFiles: skipped };
}

/** Every filled leaf field gets a source: file, inferred, or (default) what the user said. */
export function buildProvenance(profile: CompanyProfile, fromFiles: string[], inferred: string[]): ProvenanceMap {
  const map: ProvenanceMap = {};
  const walk = (v: unknown, path: string) => {
    if (v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) return;
    const isLeaf = typeof v !== "object" || Array.isArray(v) || (typeof v === "object" && "amount" in (v as object));
    if (isLeaf && path) {
      map[path] = inferred.includes(path) ? "inferred" : fromFiles.includes(path) ? "file" : "user";
      return;
    }
    for (const [k, child] of Object.entries(v as object)) walk(child, path ? `${path}.${k}` : k);
  };
  walk(profile, "");
  return map;
}
