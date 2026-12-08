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

const P = CompanyProfile.shape;
const paths = {
  fromFiles: z.array(z.string()).describe("Dot paths of fields you filled from the uploaded files, e.g. 'pricing.unitCost'"),
  inferred: z.array(z.string()).describe("Dot paths of fields you guessed rather than read; keep this honest"),
};

/**
 * The profile is extracted in two calls that run side by side. One schema for
 * the whole profile is too large for the API's structured-output grammar.
 */
const ExtractionPlan = z.object({
  company: P.company,
  product: P.product,
  targetMarkets: P.targetMarkets,
  pricing: P.pricing,
  scale: P.scale,
  entry: P.entry,
  ...paths,
});

const FollowUpItem = z.object({
  fieldPath: z.string().describe("Dot path of the profile field the answer fills, e.g. 'pricing.unitCost'"),
  question: z.string().describe("Short, plain question"),
  inputType: z.enum(["text", "number", "money", "single_choice", "multi_choice"]),
  options: z.array(z.string()).describe("Choices for single_choice or multi_choice, else empty"),
  why: z.string().describe("One line: what this unlocks in the analysis"),
});

const ExtractionContext = z.object({
  customers: P.customers,
  operations: P.operations,
  financials: P.financials,
  decision: P.decision,
  whyItWillWork: P.whyItWillWork,
  ...paths,
  followUps: z.array(FollowUpItem).describe("Up to 3 questions about anything missing from the whole plan that would most improve the analysis"),
});

export type FollowUp = z.infer<typeof FollowUpItem>;

export type UploadedFile = { name: string; mediaType: string; base64: string };

export type IntakeResult = {
  profile: CompanyProfile;
  provenance: ProvenanceMap;
  followUps: FollowUp[];
  skippedFiles: { name: string; reason: string }[];
};

const MAX_TEXT_CHARS = 200_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Detect an image's real type from its first bytes; the browser's label can be wrong. */
export function sniffImage(base64: string): (typeof IMAGE_TYPES)[number] | null {
  const b = Buffer.from(base64.slice(0, 24), "base64");
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (b.subarray(0, 3).toString("ascii") === "GIF") return "image/gif";
  return null;
}

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const TEXT_TYPES = ["text/plain", "text/csv", "text/markdown", "application/json"];

export function filesToContext(files: UploadedFile[]): { blocks: ContextBlock[]; skipped: { name: string; reason: string }[] } {
  const blocks: ContextBlock[] = [];
  const skipped: { name: string; reason: string }[] = [];
  for (const f of files) {
    if (f.mediaType === "application/pdf") blocks.push({ kind: "pdf", base64: f.base64, name: f.name });
    else if ((IMAGE_TYPES as readonly string[]).includes(f.mediaType)) {
      const real = sniffImage(f.base64);
      if (!real) skipped.push({ name: f.name, reason: "This image could not be read." });
      else if ((f.base64.length * 3) / 4 > MAX_IMAGE_BYTES) skipped.push({ name: f.name, reason: "Images must be under 5 MB." });
      else blocks.push({ kind: "image", base64: f.base64, mediaType: real, name: f.name });
    }
    else if (TEXT_TYPES.includes(f.mediaType) || /\.(csv|txt|md|json)$/i.test(f.name))
    {
      const text = Buffer.from(f.base64, "base64").toString("utf8");
      blocks.push({ kind: "text", text: `# File: ${f.name}\n${text.slice(0, MAX_TEXT_CHARS)}` });
      if (text.length > MAX_TEXT_CHARS) skipped.push({ name: f.name, reason: `Only the first ${MAX_TEXT_CHARS.toLocaleString("en")} characters were read.` });
    }
    else skipped.push({ name: f.name, reason: "Unsupported file type. Use PDF, CSV, TXT or an image (export spreadsheets as CSV)." });
  }
  return { blocks, skipped };
}

export async function extractProfile(llm: LLM, pitch: string, files: UploadedFile[]): Promise<IntakeResult> {
  const { blocks, skipped } = filesToContext(files);
  const system =
    "You turn a founder's description of their business and expansion plan, plus any attached documents, into a structured profile. Read numbers exactly from the documents. Do not invent numbers: leave a field null or empty when it is not given. Mark anything you guessed in 'inferred'.";
  const task = `Founder's description:\n"""\n${pitch}\n"""\n\n`;
  const [a, b] = await Promise.all([
    llm.structured({ system, context: blocks, task: task + "Fill the company, product, markets, pricing, scale and entry parts of the profile.", schema: ExtractionPlan, effort: "low", label: "intake" }),
    llm.structured({ system, context: blocks, task: task + "Fill the customers, operations, financials, decision and why-it-will-work parts of the profile, and list the follow-up questions.", schema: ExtractionContext, effort: "low", label: "intake:context" }),
  ]);
  const { fromFiles: fa, inferred: ia, ...partA } = a;
  const { fromFiles: fb, inferred: ib, followUps, ...partB } = b;
  const profile = CompanyProfile.parse({ ...partA, ...partB });
  return { profile, provenance: buildProvenance(profile, [...fa, ...fb], [...ia, ...ib]), followUps: followUps.slice(0, 3), skippedFiles: skipped };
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
