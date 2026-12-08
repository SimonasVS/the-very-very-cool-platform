/**
 * Minimal run store: JSON files under .data/runs. Enough for a hackathon and
 * easy to swap for a database later.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { Report } from "./domain/schema";

const DIR = path.join(process.cwd(), ".data", "runs");
const SAFE_ID = /^[a-zA-Z0-9-]+$/;

export async function saveReport(r: Report): Promise<void> {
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
