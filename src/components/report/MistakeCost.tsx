"use client";
import { useEffect, useState } from "react";
import type { Risk } from "@/lib/domain/schema";

/** Starting chance for each risk level. The user can change it; nothing here is a forecast. */
export const DEFAULT_CHANCE: Record<Risk, number> = { none: 5, low: 15, medium: 35, high: 60, critical: 75 };

type Saved = { atRisk: string; chance: string };

const key = (runId: string, market: string, moduleId: string) => `launchlab:cost:${runId}:${market}:${moduleId}`;

function load(k: string): Saved | null {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

/**
 * Cost of one mistake: money at risk times the chance it happens.
 * One risk at a time, never added up across risks. Both inputs are editable and kept per run in this browser.
 */
export function MistakeCost({
  runId,
  market,
  moduleId,
  riskLevel,
  currency,
  budget,
}: {
  runId: string;
  market: string;
  moduleId: string;
  riskLevel: Risk;
  currency: string;
  budget: number | null;
}) {
  const k = key(runId, market, moduleId);
  const fresh: Saved = { atRisk: budget ? String(budget) : "", chance: String(DEFAULT_CHANCE[riskLevel]) };
  const [val, setVal] = useState<Saved>(fresh);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // Read this risk's saved numbers after mount (localStorage is browser only).
  useEffect(() => {
    const saved = load(k);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVal(saved ?? { atRisk: budget ? String(budget) : "", chance: String(DEFAULT_CHANCE[riskLevel]) });
    setLoadedFor(k);
  }, [k, budget, riskLevel]);

  const update = (next: Partial<Saved>) => {
    const v = { ...val, ...next };
    setVal(v);
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };

  const atRisk = Number(val.atRisk.replace(/[\s,]/g, ""));
  const chance = Number(val.chance);
  const valid = val.atRisk.trim() !== "" && Number.isFinite(atRisk) && atRisk >= 0 && Number.isFinite(chance) && chance >= 0 && chance <= 100;
  const estimate = valid ? Math.round((atRisk * chance) / 100) : null;
  const fmt = (n: number) => `${currency} ${n.toLocaleString("en")}`.trim();
  const ready = loadedFor === k;

  return (
    <div className="mt-8 border-t border-cream/10 pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[15px] font-semibold text-cream">Cost of this mistake</p>
        <p className="text-[13px] text-cream-3">Estimate, not a forecast. Edit both numbers.</p>
      </div>
      <div className="mt-4 grid items-end gap-4 sm:grid-cols-[1fr_auto_120px_auto_1fr]">
        <label className="block">
          <span className="text-[13px] text-cream-3">Money at risk{currency ? ` (${currency})` : ""}</span>
          <input
            inputMode="decimal"
            value={val.atRisk}
            disabled={!ready}
            onChange={(e) => update({ atRisk: e.target.value })}
            placeholder={budget ? "" : "What you'd lose"}
            className="mt-1.5 h-11 w-full rounded-btn border border-cream/12 bg-navy px-3 text-[16px] tabular-nums text-cream placeholder:text-cream-3 focus:border-cream/35 focus:outline-none"
          />
        </label>
        <span className="hidden pb-3 text-cream-3 sm:block" aria-hidden>
          ×
        </span>
        <label className="block">
          <span className="text-[13px] text-cream-3">Chance</span>
          <span className="relative mt-1.5 block">
            <input
              inputMode="numeric"
              value={val.chance}
              disabled={!ready}
              onChange={(e) => update({ chance: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })}
              className="h-11 w-full rounded-btn border border-cream/12 bg-navy px-3 pr-8 text-[16px] tabular-nums text-cream focus:border-cream/35 focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cream-3">%</span>
          </span>
        </label>
        <span className="hidden pb-3 text-cream-3 sm:block" aria-hidden>
          =
        </span>
        <div aria-live="polite">
          <span className="text-[13px] text-cream-3">Estimated cost</span>
          <p className="mt-1.5 flex h-11 items-center text-[28px] font-semibold leading-none tabular-nums">{estimate !== null ? fmt(estimate) : <span className="font-sans text-[15px] text-cream-3">Add the money at risk</span>}</p>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-cream-3">
        {budget ? "Money at risk starts at your launch budget. " : "Type what you would lose if this goes wrong, such as the leases, stock and staff it puts at risk. "}
        Chance starts from the risk level. Each risk is counted on its own, never added up.
      </p>
    </div>
  );
}
