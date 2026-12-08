"use client";
/**
 * Client-side hand-offs between pages. Files cannot go through sessionStorage,
 * so the start page parks them in memory for the next client navigation.
 */
import type { CompanyProfile, ProvenanceMap } from "@/lib/domain/schema";

let pendingFiles: File[] = [];
export const setPendingFiles = (f: File[]) => void (pendingFiles = f);
export const takePendingFiles = () => {
  const f = pendingFiles;
  pendingFiles = [];
  return f;
};

export type RunInput = { profile: CompanyProfile; provenance: ProvenanceMap };
const RUN_KEY = "launchlab:run-input";
export const saveRunInput = (r: RunInput) => sessionStorage.setItem(RUN_KEY, JSON.stringify(r));
export const loadRunInput = (): RunInput | null => {
  try {
    return JSON.parse(sessionStorage.getItem(RUN_KEY) ?? "null");
  } catch {
    return null;
  }
};

const ACCESS_KEY = "launchlab:access";
/** fetch with the optional event access code attached. */
export function apiFetch(url: string, init: RequestInit = {}) {
  const code = typeof window !== "undefined" ? localStorage.getItem(ACCESS_KEY) : null;
  const headers = new Headers(init.headers);
  if (code) headers.set("x-access-code", code);
  return fetch(url, { ...init, headers });
}
export const setAccessCode = (c: string) => localStorage.setItem(ACCESS_KEY, c.trim());
