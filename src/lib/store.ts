/**
 * Minimal run store: JSON files under .data/runs (/tmp on Vercel). Enough for a hackathon and
 * easy to swap for a database later.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "./data-dir";
import { Report } from "./domain/schema";

const DIR = dataDir("runs");
const SAFE_ID = /^[a-zA-Z0-9-]+$/;

export async function saveReport(r: Report): Promise<void> {
  if (!SAFE_ID.test(r.runId)) throw new Error("Unsafe run id.");
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${r.runId}.json`), JSON.stringify(r, null, 2));
}

export async function loadReport(runId: string): Promise<Report | null> {
  if (!SAFE_ID.test(runId)) return null;
  try {
    return Report.parse(JSON.parse(await fs.readFile(path.join(DIR, `${runId}.json`), "utf8")));
  } catch {
    return null;
  }
}
