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
const C = { neon: "#6fff00", amber: "#ffb547", coral: "#ff5d73", sky: "#5ab8ff", cream: "#eff4ff", muted: "#7c86a6", line: "rgba(239,244,255,0.10)" };
export const RISK_SCORE: Record<string, number> = { none: 0, low: 1, medium: 2, high: 3, critical: 4 };
export const RISK_COLOR: Record<string, string> = { none: C.muted, low: C.muted, medium: C.sky, high: C.amber, critical: C.coral };
const VERDICT_ORDER: Verdict[] = ["go", "adapt", "test_first", "kill"];
const VERDICT_COLOR: Record<Verdict, string> = { go: C.neon, adapt: C.sky, test_first: C.amber, kill: C.coral };

/** Go to kill as one track, with the verdict lit. */
export function VerdictScale({ verdict }: { verdict: Verdict }) {
  const i = VERDICT_ORDER.indexOf(verdict);
  return (
    <div className="w-full max-w-[520px]" aria-label={`Verdict: ${VERDICT_LABELS[verdict].label}`}>
      <div className="relative grid grid-cols-4 gap-1.5">
        {VERDICT_ORDER.map((v, k) => (
          <motion.span
            key={v}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.1 + k * 0.08, duration: 0.5, ease }}
            style={{ background: k === i ? VERDICT_COLOR[v] : C.line, transformOrigin: "left" }}
            className="h-2 rounded-full"
          />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5 text-[12px]">
        {VERDICT_ORDER.map((v, k) => (
          <span key={v} style={{ color: k === i ? VERDICT_COLOR[v] : C.muted }}>
            {VERDICT_LABELS[v].label}
          </span>
        ))}
      </div>
    </div>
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
        <polygon key={g} points={ring(g / 4)} fill="none" stroke={C.line} strokeWidth={1} />
      ))}
      {axes.map((_, k) => {
        const [x, y] = pt(k, 1);
        return <line key={k} x1={cx} y1={cy} x2={x} y2={y} stroke={C.line} />;
      })}
      <motion.polygon
        points={shape}
        initial={{ opacity: 0, scale: 0.2 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
        fill={color}
        fillOpacity={0.16}
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {axes.map((a, k) => {
        if (a.value === null) return null;
        const [x, y] = pt(k, Math.max(0.06, a.value / max));
        return <motion.circle key={a.id} cx={x} cy={y} r={selected === a.id ? 7 : 5} fill={a.color ?? color} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4 + k * 0.06 }} />;
      })}
      {axes.map((a, k) => {
        const [x, y] = pt(k, 1.22);
        const anchor = Math.abs(x - cx) < 4 ? "middle" : x > cx ? "start" : "end";
        return (
          <text
            key={a.id}
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="middle"
            onClick={() => onSelect?.(a.id)}
            className={onSelect ? "cursor-pointer" : ""}
            style={{ font: "12px var(--font-mono)", fill: selected === a.id ? C.cream : a.value === null ? "rgba(124,134,166,0.5)" : C.muted }}
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

/** Five-cell meter, for 1 to 5 scores and risk levels. */
export function Meter({ value, max = 5, color }: { value: number; max?: number; color: string }) {
  return (
    <span className="flex gap-1" aria-label={`${value} of ${max}`}>
      {Array.from({ length: max }, (_, k) => (
        <motion.span key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: k * 0.05 }} className="h-2 w-5 rounded-[2px]" style={{ background: k < value ? color : C.line }} />
      ))}
    </span>
  );
}

/** Tests as bars on a day axis; cost shown at the end of each bar. */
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
  const ticks = [0, Math.round(maxDays / 4), Math.round(maxDays / 2), Math.round((3 * maxDays) / 4), maxDays];
  return (
    <div>
      <div className="relative ml-0 hidden sm:ml-[34%] sm:mr-[150px] sm:block">
        <div className="flex justify-between text-[11px] text-cream-3">
          {ticks.map((t) => (
            <span key={t}>day {t}</span>
          ))}
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {tests.map((t, i) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-pressed={selected === i}
              className={`grid w-full items-center gap-2 rounded-btn px-3 py-3 text-left transition-colors sm:grid-cols-[34%_1fr_150px] sm:gap-0 ${selected === i ? "bg-white/[0.05]" : "hover:bg-white/[0.025]"}`}
            >
              <span className="pr-4">
                <span className="block text-[11px] text-cream-3">{t.type}</span>
                <span className="block text-[14px] leading-snug text-cream">{t.name}</span>
              </span>
              <span className="relative h-9">
                <span className="absolute inset-y-[15px] left-0 right-0 rounded-full bg-cream/5" />
                <motion.span
                  initial={{ width: 0 }}
                  animate={{ width: `${(t.days / maxDays) * 100}%` }}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.12, ease }}
                  className="absolute inset-y-[9px] left-0 flex items-center justify-end rounded-[6px] pr-2"
                  style={{ background: t.color }}
                >
                  <span className="whitespace-nowrap text-[11px] font-medium text-navy">{t.days}d</span>
                </motion.span>
              </span>
              <span className="text-[12px] text-cream-2 sm:pl-4 sm:text-right">{t.cost}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Now, tests, gate, scale: the four moves, left to right. */
export function GatePath({ now, tests, gate }: { now: string; tests: string; gate: string }) {
  const steps = [
    { k: "Now", t: now, c: C.neon },
    { k: "Run the tests", t: tests, c: C.sky },
    { k: "Gate", t: gate, c: C.amber },
    { k: "Then scale", t: "Only if the gate is met. Otherwise change the plan or stop.", c: C.muted },
  ];
  return (
    <ol className="grid gap-6 md:grid-cols-4 md:gap-0">
      {steps.map((s, i) => (
        <motion.li key={s.k} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.12, duration: 0.5, ease }} className="relative md:pr-6">
          <div className="flex items-center gap-3">
            <span className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 bg-navy" style={{ borderColor: s.c }}>
              <span className="h-2 w-2 rounded-full" style={{ background: s.c }} />
            </span>
            {i < steps.length - 1 && <span className="hidden h-px flex-1 md:block" style={{ background: `linear-gradient(90deg, ${s.c}, ${steps[i + 1].c})`, opacity: 0.5 }} />}
          </div>
          <p className="mt-3 text-[13px] font-medium" style={{ color: s.c === C.muted ? C.cream : s.c }}>
            {s.k}
          </p>
          <Clamp text={s.t} />
        </motion.li>
      ))}
    </ol>
  );
}

function Clamp({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <div className="mt-1">
      <p className={`text-[13px] leading-relaxed text-cream-2 ${long && !open ? "line-clamp-5" : ""}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-[12px] text-cream-3 underline underline-offset-2 hover:text-cream">
          {open ? "Less" : "Read all"}
        </button>
      )}
    </div>
  );
}

/** Seven days, actions placed on their due day. */
export function WeekStrip({ items }: { items: { action: string; owner: string; day: number; spend: string }[] }) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }, (_, d) => {
        const due = items.filter((it) => Math.min(7, Math.max(1, it.day)) === d + 1);
        return (
          <div key={d} className="flex min-h-[180px] flex-col gap-1.5 rounded-btn bg-navy-2/50 p-2">
            <span className="px-1 text-[11px] text-cream-3">Day {d + 1}</span>
            {due.map((it, k) => (
              <motion.div
                key={it.action}
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 + k * 0.08 + d * 0.04 }}
                className="rounded-[6px] border border-cream/10 bg-navy p-2"
                title={it.action}
              >
                <p className="line-clamp-4 text-[11px] leading-snug text-cream">{it.action}</p>
                <p className="mt-1.5 text-[10px] text-cream-3">{it.owner}</p>
                {it.spend !== "none" && <p className="mt-0.5 text-[10px] text-amber">{it.spend.split(" for ")[0]}</p>}
              </motion.div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** Sourced share as a ring, with the top domains beside it. */
export function SourceRing({ sourced, total, domains }: { sourced: number; total: number; domains: { domain: string; count: number }[] }) {
  const r = 44;
  const len = 2 * Math.PI * r;
  const share = total ? sourced / total : 0;
  const top = Math.max(1, ...domains.map((d) => d.count));
  return (
    <div className="flex flex-wrap items-center gap-8">
      <svg viewBox="0 0 120 120" className="h-[132px] w-[132px] -rotate-90" role="img" aria-label={`${sourced} of ${total} findings have a source`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke={C.line} strokeWidth="10" />
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke={C.sky} strokeWidth="10" strokeLinecap="round" strokeDasharray={len} initial={{ strokeDashoffset: len }} whileInView={{ strokeDashoffset: len * (1 - share) }} viewport={{ once: true }} transition={{ duration: 1.1, ease }} />
        <text x="60" y="58" textAnchor="middle" className="rotate-90" style={{ transformOrigin: "60px 60px", font: "600 26px var(--font-display)", fill: C.cream }}>
          {sourced}
        </text>
        <text x="60" y="78" textAnchor="middle" className="rotate-90" style={{ transformOrigin: "60px 60px", font: "11px var(--font-mono)", fill: C.muted }}>
          of {total} sourced
        </text>
      </svg>
      <ul className="min-w-[220px] flex-1 space-y-2">
        {domains.slice(0, 6).map((d, i) => (
          <li key={d.domain} className="grid grid-cols-[1fr_80px] items-center gap-3 text-[12px]">
            <span className="truncate text-cream-2">{d.domain}</span>
            <motion.span initial={{ width: 0 }} whileInView={{ width: `${(d.count / top) * 100}%` }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.6 }} className="h-1.5 rounded-full bg-sky/70" />
          </li>
        ))}
      </ul>
    </div>
  );
}
