"use client";
/**
 * Visual building blocks for the analysis: plain SVG and motion, no chart
 * library, so every mark is ours and matches the palette.
 */
import { motion } from "motion/react";
import { useState } from "react";
import { VERDICT_LABELS } from "@/lib/domain/labels";
import type { Verdict } from "@/lib/domain/schema";

const ease = [0.16, 1, 0.3, 1] as const;
const C = { neon: "#6fff00", amber: "#ffb547", coral: "#ff5d73", sky: "#5ab8ff", cream: "#eff4ff", cream2: "#aab3cc", muted: "#7c86a6", line: "rgba(239,244,255,0.10)", faint: "rgba(239,244,255,0.05)" };
export const RISK_SCORE: Record<string, number> = { none: 0, low: 1, medium: 2, high: 3, critical: 4 };
export const RISK_COLOR: Record<string, string> = { none: C.muted, low: C.muted, medium: C.sky, high: C.amber, critical: C.coral };
const VERDICT_ORDER: Verdict[] = ["go", "adapt", "test_first", "kill"];
const VERDICT_COLOR: Record<Verdict, string> = { go: C.cream, adapt: C.sky, test_first: C.amber, kill: C.coral };

/**
 * Go to kill as one indicator. On phones it is a four-stop track with the
 * verdict lit; on wide screens it turns into a ladder that also explains
 * the stop the report landed on.
 */
export function VerdictScale({ verdict, reduce = false }: { verdict: Verdict; reduce?: boolean }) {
  const i = VERDICT_ORDER.indexOf(verdict);
  return (
    <ol className="grid grid-cols-4 gap-1.5 lg:grid-cols-1 lg:gap-0" aria-label={`Verdict scale, from go to kill. This report: ${VERDICT_LABELS[verdict].label}`}>
      {VERDICT_ORDER.map((v, k) => {
        const on = k === i;
        return (
          <li key={v} aria-current={on ? "step" : undefined} className={`flex flex-col gap-2.5 lg:flex-row lg:items-stretch lg:gap-4 lg:border-t lg:border-cream/10 lg:py-4 ${k === VERDICT_ORDER.length - 1 ? "lg:border-b" : ""}`}>
            <motion.span
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15 + k * 0.07, duration: 0.4, ease }}
              style={{ background: on ? VERDICT_COLOR[v] : C.line, boxShadow: on ? `0 0 18px -2px ${VERDICT_COLOR[v]}` : undefined }}
              className="block h-1.5 rounded-full lg:h-auto lg:w-1 lg:shrink-0"
            />
            <span className="min-w-0">
              <span className={`block whitespace-nowrap text-[13px] sm:text-[14px] lg:text-[15px] ${on ? "font-semibold" : ""}`} style={{ color: on ? VERDICT_COLOR[v] : C.muted }}>
                {VERDICT_LABELS[v].label}
              </span>
              {on && <span className="mt-1.5 hidden text-[14px] leading-snug text-cream-2 lg:block">{VERDICT_LABELS[v].explainer}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Six-axis radar; values 0 to max. Highlighted axis is the selected one. */
export function Radar({
  axes,
  max = 4,
  size = 360,
  color = C.amber,
  selected,
  onSelect,
}: {
  axes: { id: string; label: string; value: number | null; color?: string }[];
  max?: number;
  size?: number;
  color?: string;
  selected?: string | null;
  onSelect?: (id: string) => void;
}) {
  const n = axes.length;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.3;
  const pt = (k: number, v: number) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v] as const;
  };
  const ring = (v: number) => axes.map((_, k) => pt(k, v).join(",")).join(" ");
  const shape = axes.map((a, k) => pt(k, Math.max(0.06, (a.value ?? 0) / max)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} overflow="visible" className="h-auto w-full max-w-[420px]" role="img" aria-label="Risk by area">
      {[1, 2, 3, 4].map((g) => (
        <polygon key={g} points={ring(g / 4)} fill="none" stroke={g === 4 ? C.line : C.faint} strokeWidth={1} />
      ))}
      {axes.map((a, k) => {
        const [x, y] = pt(k, 1);
        return <line key={k} x1={cx} y1={cy} x2={x} y2={y} stroke={selected === a.id ? "rgba(239,244,255,0.28)" : C.faint} />;
      })}
      <motion.polygon
        points={shape}
        initial={{ opacity: 0, scale: 0.2 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
        fill={color}
        fillOpacity={0.12}
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {axes.map((a, k) => {
        if (a.value === null) return null;
        const [x, y] = pt(k, Math.max(0.06, a.value / max));
        const on = selected === a.id;
        return (
          <g key={a.id}>
            {on && <circle cx={x} cy={y} r={11} fill="none" stroke={a.color ?? color} strokeOpacity={0.5} />}
            <motion.circle cx={x} cy={y} r={on ? 6 : 4.5} fill={a.color ?? color} stroke="#010828" strokeWidth={2} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4 + k * 0.06 }} />
          </g>
        );
      })}
      {axes.map((a, k) => {
        const [x, y] = pt(k, 1.22);
        const anchor = Math.abs(x - cx) < 4 ? "middle" : x > cx ? "start" : "end";
        const on = selected === a.id;
        return (
          <text
            key={a.id}
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="middle"
            onClick={() => onSelect?.(a.id)}
            className={onSelect ? "cursor-pointer" : ""}
            style={{ font: `${on ? 600 : 400} 13px var(--font-sans)`, fill: on ? C.cream : a.value === null ? "rgba(124,134,166,0.5)" : C.cream2 }}
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

/** Segmented meter, for 1 to 5 scores and risk levels. */
export function Meter({ value, max = 5, color }: { value: number; max?: number; color: string }) {
  return (
    <span className="flex gap-[3px]" role="img" aria-label={`${value} of ${max}`}>
      {Array.from({ length: max }, (_, k) => (
        <motion.span key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: k * 0.05 }} className="h-1.5 w-4 rounded-full" style={{ background: k < value ? color : C.line }} />
      ))}
    </span>
  );
}

/** Long text clamped to a few lines, with a quiet toggle to read the rest. */
export function Clamp({ text, lines = 3, limit = 160, className = "text-[14px] leading-relaxed text-cream-2" }: { text: string; lines?: 2 | 3 | 4 | 5; limit?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > limit;
  const clamp = { 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4", 5: "line-clamp-5" }[lines];
  return (
    <div>
      <p className={`${className} ${long && !open ? clamp : ""}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-1.5 text-[13px] font-medium text-cream-3 transition-colors hover:text-cream print:hidden">
          {open ? "Show less" : "Read all"}
        </button>
      )}
    </div>
  );
}

/** "1 day", "42 days". */
const dayLabel = (d: number) => `${d} ${d === 1 ? "day" : "days"}`;

/**
 * Tests as bars on a shared day axis; cost sits in its own right column.
 *
 * Layout: one grid shared by the header and every row (rows are subgrids), so
 * the cost column is `auto` and sized once by its longest value. Inside the
 * track a fixed gutter on the right is kept free of bars, so the duration
 * label after the longest bar always has room and never reaches the cost.
 * Axis ticks are laid out on the same inner scale, so the last tick ends where
 * the longest bar ends, a gutter away from the "Cost" header.
 */
export function TestTimeline({
  tests,
  selected,
  onSelect,
}: {
  tests: { id: string; name: string; days: number; cost: string; color: string; type: string }[];
  selected: number;
  onSelect: (i: number) => void;
}) {
  const maxDays = Math.max(7, ...tests.map((t) => t.days));
  const ticks = [...new Set([0, Math.round(maxDays / 4), Math.round(maxDays / 2), Math.round((3 * maxDays) / 4), maxDays])];
  const pct = (d: number) => `${(d / maxDays) * 100}%`;
  // The bar scale stops this far short of the track's right edge: room for "365 days".
  const scale = "absolute inset-y-0 left-0 right-[4.75rem]";
  const sub = "sm:col-span-3 sm:grid sm:grid-cols-subgrid";
  return (
    <div className="sm:grid sm:grid-cols-[minmax(0,36%)_minmax(0,1fr)_auto]">
      <div className={`hidden pb-3 text-[12px] text-cream-3 ${sub}`}>
        <span>Test</span>
        <span className="relative h-4">
          <span className={scale}>
            {ticks.map((t, k) => (
              <span
                key={t}
                className={`absolute whitespace-nowrap tabular-nums ${k === 0 ? "" : k === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: pct(t) }}
              >
                {k === 0 ? "Day 0" : t}
              </span>
            ))}
          </span>
        </span>
        <span className="whitespace-nowrap pl-8 text-right">Cost</span>
      </div>
      <ul className={`border-t border-cream/10 ${sub}`}>
        {tests.map((t, i) => {
          const on = selected === i;
          return (
            <li key={t.id} className={`border-b border-cream/10 ${sub}`}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-pressed={on}
                aria-label={`${t.name}, ${dayLabel(t.days)}, ${t.cost}`}
                className={`group grid w-full items-center gap-3 py-4 text-left sm:col-span-3 sm:grid-cols-subgrid sm:gap-0`}
              >
                <span className="flex min-w-0 items-start gap-3 sm:pr-6">
                  <span className={`mt-1 h-4 w-[3px] shrink-0 rounded-full transition-colors ${on ? "bg-cream" : "bg-transparent"}`} />
                  <span className="min-w-0">
                    <span className={`block text-[16px] font-medium leading-snug transition-colors ${on ? "text-cream" : "text-cream-2 group-hover:text-cream"}`}>{t.name}</span>
                    <span className="mt-0.5 block text-[13px] text-cream-3">{t.type}</span>
                  </span>
                </span>
                <span className="relative h-6 min-w-0" aria-hidden>
                  <span className={scale}>
                    {ticks.slice(1, -1).map((tk) => (
                      <span key={tk} className="absolute inset-y-0 hidden w-px bg-cream/[0.06] sm:block" style={{ left: pct(tk) }} />
                    ))}
                    <motion.span
                      initial={{ width: 0 }}
                      animate={{ width: pct(t.days) }}
                      transition={{ duration: 0.9, delay: 0.15 + i * 0.12, ease }}
                      className="absolute inset-y-[6px] left-0 min-w-[6px] rounded-full"
                      style={{ background: t.color, opacity: on ? 1 : 0.55 }}
                    />
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.9 + i * 0.12 }}
                      className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap pl-2 text-[13px] font-medium tabular-nums transition-colors ${on ? "text-cream" : "text-cream-2"}`}
                      style={{ left: pct(t.days) }}
                    >
                      {dayLabel(t.days)}
                    </motion.span>
                  </span>
                </span>
                <span className={`whitespace-nowrap text-[14px] tabular-nums sm:pl-8 sm:text-right ${on ? "text-cream" : "text-cream-2"}`}>{t.cost}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Now, tests, gate, scale: four stops on one line, left to right. */
export function GatePath({ now, tests, gate }: { now: string; tests: string; gate: string }) {
  const steps = [
    { k: "Commit now", t: now },
    { k: "Run the tests", t: tests },
    { k: "Pass the gate", t: gate },
    { k: "Then scale", t: "Only if the gate is met. Otherwise change the plan or stop." },
  ];
  return (
    <div className="relative">
      <motion.span
        aria-hidden
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease }}
        className="absolute left-0 right-0 top-[7px] hidden h-px origin-left bg-cream/15 md:block"
      />
      <ol className="grid gap-8 md:grid-cols-4 md:gap-0">
        {steps.map((s, i) => (
          <motion.li key={s.k} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.12, duration: 0.5, ease }} className="relative md:pr-8">
            <span
              className={`relative z-10 block h-[15px] w-[15px] rounded-full border-[1.5px] ${i === 0 ? "border-cream bg-cream" : i === 3 ? "border-dashed border-cream-3 bg-navy" : "border-cream-2 bg-navy"}`}
            />
            <p className="mt-5 text-[13px] tabular-nums text-cream-3">{i + 1}</p>
            <p className="mt-0.5 text-[18px] font-semibold leading-snug text-cream">{s.k}</p>
            <div className="mt-2">
              <Clamp text={s.t} lines={4} limit={140} />
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

/** Seven days as columns on a hairline grid, actions placed on their due day. */
export function WeekStrip({ items }: { items: { action: string; owner: string; day: number; spend: string }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="grid grid-cols-7 border-t border-cream/10">
      {Array.from({ length: 7 }, (_, d) => {
        const due = items.filter((it) => Math.min(7, Math.max(1, it.day)) === d + 1);
        return (
          <div key={d} className={`flex min-h-[200px] flex-col px-3 pb-4 pt-3 ${d > 0 ? "border-l border-cream/10" : "pl-0"}`}>
            <span className={`text-[13px] tabular-nums ${due.length ? "font-semibold text-cream" : "text-cream-3"}`}>Day {d + 1}</span>
            <div className="mt-4 flex flex-col gap-5">
              {due.map((it, k) => {
                const on = open === it.action;
                return (
                  <motion.button
                    type="button"
                    key={it.action}
                    onClick={() => setOpen(on ? null : it.action)}
                    aria-expanded={on}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 + k * 0.08 + d * 0.04 }}
                    className="text-left"
                    title={on ? undefined : it.action}
                  >
                    <span className={`block text-[13px] leading-snug text-cream ${on ? "" : "line-clamp-3"}`}>{it.action}</span>
                    <span className="mt-1.5 block text-[12px] text-cream-3">{it.owner}</span>
                    {it.spend !== "none" && <span className="mt-0.5 block text-[12px] font-medium tabular-nums text-cream-2">{it.spend.split(" for ")[0]}</span>}
                  </motion.button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Sourced share as a ring, with the top domains beside it as a small bar list. */
export function SourceRing({ sourced, total, domains }: { sourced: number; total: number; domains: { domain: string; count: number }[] }) {
  const r = 50;
  const len = 2 * Math.PI * r;
  const share = total ? sourced / total : 0;
  const top = Math.max(1, ...domains.map((d) => d.count));
  return (
    <div className="flex flex-wrap items-center gap-10">
      <div className="relative h-[140px] w-[140px] shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={`${sourced} of ${total} findings have a source`}>
          <circle cx="60" cy="60" r={r} fill="none" stroke={C.line} strokeWidth="6" />
          <motion.circle cx="60" cy="60" r={r} fill="none" stroke={C.sky} strokeWidth="6" strokeLinecap="round" strokeDasharray={len} initial={{ strokeDashoffset: len }} whileInView={{ strokeDashoffset: len * (1 - share) }} viewport={{ once: true }} transition={{ duration: 1.1, ease }} />
        </svg>
        <span className="absolute inset-0 grid place-content-center text-center">
          <span className="text-[32px] font-semibold leading-none tabular-nums text-cream">{sourced}</span>
          <span className="mt-1 text-[12px] text-cream-3">of {total} sourced</span>
        </span>
      </div>
      <ul className="min-w-[220px] flex-1">
        {domains.slice(0, 6).map((d, i) => (
          <li key={d.domain} className="grid grid-cols-[minmax(0,1fr)_96px_20px] items-center gap-3 border-b border-cream/[0.06] py-2 text-[13px] last:border-0">
            <span className="truncate text-cream-2">{d.domain}</span>
            <span className="h-1 rounded-full bg-cream/[0.06]">
              <motion.span initial={{ width: 0 }} whileInView={{ width: `${(d.count / top) * 100}%` }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.6 }} className="block h-1 rounded-full bg-sky" />
            </span>
            <span className="text-right tabular-nums text-cream-3">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
