"use client";
import { Report } from "@/lib/domain/schema";

/** The browser's copy of each finished report, so a report page works even when the server has no file for it. */
const key = (runId: string) => `pregame:report:${runId}`;

export function cacheReport(r: Report) {
  try {
    sessionStorage.setItem(key(r.runId), JSON.stringify(r));
  } catch {
    // Storage full or blocked: drop the old copy so it can't hide the newer server one.
    try {
      sessionStorage.removeItem(key(r.runId));
    } catch {}
  }
}

export function cachedReport(runId: string): Report | null {
  try {
    const raw = sessionStorage.getItem(key(runId));
    return raw ? Report.parse(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function cachedRaw(runId: string): string | null {
  try {
    return sessionStorage.getItem(key(runId));
  } catch {
    return null;
  }
}
