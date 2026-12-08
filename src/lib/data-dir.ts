import os from "node:os";
import path from "node:path";

/**
 * Where the server keeps its JSON files. On Vercel the app folder is read-only,
 * so files go to the instance's temporary disk; the browser keeps its own copy
 * of each report (see lib/client/report-cache.ts) for when another instance answers.
 */
export const dataDir = (...parts: string[]) =>
  path.join(process.env.VERCEL ? path.join(os.tmpdir(), "pregame") : path.join(process.cwd(), ".data"), ...parts);
