"use client";
import { ArrowRight, CircleAlert, ExternalLink, Lock, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiFetch, loadRunInput } from "@/lib/client/session";
import { readSse } from "@/lib/client/sse";
import { MODULE_LABELS, RISK_LABELS, VERDICT_LABELS } from "@/lib/domain/labels";
import type { ModuleId, Risk, RunEvent, Verdict } from "@/lib/domain/schema";
import { Orbis } from "../mascot/Orbis";
import { Radar, RISK_COLOR, RISK_SCORE } from "../report/viz";

const ease = [0.16, 1, 0.3, 1] as const;
type Finding = Extract<RunEvent, { type: "finding" }> & { key: number };
type Lens =
  | { state: "waiting" }
  | { state: "working" }
  | { state: "done"; headline: string; risk: Risk; limited: boolean; top: string | null }
  | { state: "failed"; reason: string }
  | { state: "locked"; missing: string[] };
type MarketState = { lenses: Partial<Record<ModuleId, Lens>>; findings: Finding[]; verdict?: { verdict: Verdict; oneLiner: string }; failed?: string; stage?: string };

const RISK_TONE: Record<Risk, string> = { none: "text-cream-2", low: "text-cream-2", medium: "text-sky/80", high: "text-amber/90", critical: "text-coral" };
const VERDICT_TONE: Record<Verdict, string> = { go: "bg-neon", adapt: "bg-sky", test_first: "bg-amber", kill: "bg-coral" };

const SHORT: Record<ModuleId, string> = { habit_fit: "Habits", price_wtp: "Price", local_competition_entry: "Rivals", regulation: "Rules", operations: "Logistics", genz_signal: "Gen Z" };
const SEVERITY: Record<Risk, number> = { critical: 0, high: 1, medium: 2, low: 3, none: 4 };
/** Finished lenses first, worst risk first, so the top risk leads. */
function sortLenses(ids: ModuleId[], lenses: Partial<Record<ModuleId, Lens>>) {
  const rank = (id: ModuleId) => {
    const l = lenses[id];
    return l?.state === "done" ? SEVERITY[l.risk] : l?.state === "working" ? 5 : 6;
  };
  return [...ids].sort((a, b) => rank(a) - rank(b));
}

export function RunView({ source }: { source: { kind: "live" } | { kind: "demo"; caseId: string; title: string; note: string } }) {
  const [markets, setMarkets] = useState<string[]>([]);
  const [planned, setPlanned] = useState<ModuleId[]>([]);
  const [tab, setTab] = useState(0);
  const [per, setPer] = useState<Record<string, MarketState>>({});
  const [percent, setPercent] = useState(0);
  const [stage, setStage] = useState("Getting ready");
  const [cost, setCost] = useState<number | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const queue = useRef<Finding[]>([]);
  const keyRef = useRef(0);
  const seen = useRef(new Set<string>());

  const patch = (market: string, f: (m: MarketState) => MarketState) =>
    setPer((p) => ({ ...p, [market]: f(p[market] ?? { lenses: {}, findings: [] }) }));

  // Findings arrive in bursts; show them at a readable pace.
  useEffect(() => {
    const t = setInterval(() => {
      const next = queue.current.shift();
      if (next) patch(next.market, (m) => ({ ...m, findings: [next, ...m.findings] }));
    }, 650);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPer({});
    setError(null);
    setDone(false);
    queue.current = [];
    seen.current = new Set();
    (async () => {
      let res: Response;
      if (source.kind === "demo") {
        res = await fetch(`/api/demo/${source.caseId}?pace=900`);
      } else {
        const input = loadRunInput();
        if (!input) return setError({ message: "There is nothing to run yet. Start by describing your business.", retryable: false });
        res = await apiFetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      }
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        return setError({ message: j.error ?? "The run could not start.", retryable: res.status >= 500 });
      }
      for await (const e of readSse(res)) {
        if (cancelled) return;
        switch (e.type) {
          case "run_started":
            setMarkets(e.markets);
            setPlanned(e.modulesPlanned);
            setRunId(e.runId);
            break;
          case "stage":
            setStage(e.message);
            if (e.market) patch(e.market, (m) => ({ ...m, stage: e.message }));
            break;
          case "progress":
            setPercent(e.percent);
            break;
          case "finding": {
            const norm = e.claim.toLowerCase().replace(/\W+/g, " ").trim();
            if (seen.current.has(norm)) break;
            seen.current.add(norm);
            queue.current.push({ ...e, key: keyRef.current++ });
            break;
          }
            break;
          case "module_start":
            patch(e.market, (m) => ({ ...m, lenses: { ...m.lenses, [e.moduleId]: { state: "working" } } }));
            break;
          case "module":
            patch(e.market, (m) => ({ ...m, lenses: { ...m.lenses, [e.moduleId]: { state: "done", headline: e.headline, risk: e.riskLevel, limited: e.status === "limited", top: e.topAssumption } } }));
            break;
          case "module_failed":
            patch(e.market, (m) => ({ ...m, lenses: { ...m.lenses, [e.moduleId]: { state: "failed", reason: e.reason } } }));
            break;
          case "blocked":
            patch(e.market, (m) => ({ ...m, lenses: { ...m.lenses, [e.moduleId]: { state: "locked", missing: e.missing } } }));
            break;
          case "verdict":
            if (!e.final) patch(e.market, (m) => ({ ...m, verdict: { verdict: e.verdict, oneLiner: e.oneLiner } }));
            break;
          case "cost":
            setCost(e.usd);
            break;
          case "done":
            setRunId(e.runId);
            setPercent(100);
            setDone(true);
            break;
          case "error":
            if (e.code === "market_failed" && e.market) patch(e.market, (m) => ({ ...m, failed: e.message }));
            else setError({ message: e.code === "budget_exceeded" ? "This run reached its spend limit. Here is what finished." : e.message, retryable: e.retryable });
            break;
        }
      }
    })().catch(() => !cancelled && setError({ message: "The connection dropped. If the run had started, it is still being saved.", retryable: true }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const market = markets[tab];
  const m = (market && per[market]) || { lenses: {}, findings: [] };
  const verdict = m.verdict;
  const reportHref = runId ? `/runs/${runId}${market ? `?market=${encodeURIComponent(market)}` : ""}` : null;
  const doneCount = planned.filter((id) => m.lenses[id]?.state === "done").length;

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-24 pt-4 sm:px-8 lg:px-12">
      {source.kind === "demo" && (
        <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="rounded-btn border border-sky/40 px-3 py-1 text-xs text-sky">Replay of a real recorded run</span>
          <span className="text-xs text-cream/45">{source.note}</span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
        {/* Orbis and progress */}
        <section className="relative">
          <h1 className="font-display text-[40px] leading-[1] sm:text-[56px]">
            {source.kind === "demo" ? source.title : market ? `Checking ${markets.join(", ")}` : "Starting the check"}
          </h1>
          <div className="mt-6">
            <div className="flex items-baseline justify-between text-[13px]">
              <AnimatePresence mode="wait">
                <motion.span key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-cream/80" aria-live="polite">
                  {done ? "Done" : stage}
                </motion.span>
              </AnimatePresence>
              <span className="text-cream/45">
                {percent}%{cost !== null && source.kind === "live" ? ` · $${cost.toFixed(2)}` : ""}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream/10">
              <motion.div className="h-full rounded-full bg-neon" animate={{ width: `${percent}%` }} transition={{ duration: 0.8, ease }} />
            </div>
            {runId && source.kind === "live" && !done && (
              <p className="mt-2 text-[12px] text-cream/40">
                You can close this tab. The run carries on and is saved at{" "}
                <Link href={`/runs/${runId}`} className="underline underline-offset-2 hover:text-cream">
                  its own link
                </Link>
                .
              </p>
            )}
          </div>

          <div className="mt-8 grid items-center gap-6 sm:grid-cols-[200px_1fr]">
            <div className="relative mx-auto h-[240px] w-[200px]">
              <Orbis mode="3d" className="absolute inset-0" />
            </div>
            <AnimatePresence mode="wait">
              {verdict ? (
                <motion.div
                  key="verdict"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease }}
                  className="rounded-card border border-cream/8 bg-navy-2 p-6"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded-btn px-4 py-1.5 font-display text-2xl text-navy ${VERDICT_TONE[verdict.verdict]}`}>{VERDICT_LABELS[verdict.verdict].label}</span>
                    <span className="text-[12px] text-cream-3">Draft, until you check it locally</span>
                  </div>
                  <p className="mt-4 text-[15px] leading-relaxed">{verdict.oneLiner}</p>
                  {reportHref && done && (
                    <Link href={reportHref} className="group mt-5 inline-flex items-center gap-2 rounded-btn btn-primary px-5 py-3 text-sm font-semibold">
                      See the plan <ArrowRight size={16} />
                    </Link>
                  )}
                </motion.div>
              ) : (
                <motion.p key="talk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="liquid-glass rounded-card rounded-bl-[4px] p-4 text-[14px] leading-relaxed text-cream-2">
                  {source.kind === "demo"
                    ? "I am judging this with only what was knowable in 2000. Watch the sources come in on the right."
                    : "I am reading real sources about your market. Each finding shows where it came from."}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Evidence wall */}
        <section aria-labelledby="evidence" className="flex min-h-0 flex-col">
          <div className="flex items-baseline justify-between">
            <h2 id="evidence" className="font-display text-2xl">
              What Orbis is finding
            </h2>
            <span className="text-[12px] text-cream/45">{m.findings.length} so far</span>
          </div>
          {markets.length > 1 && (
            <div role="tablist" className="mt-4 flex gap-2">
              {markets.map((mk, i) => (
                <button key={mk} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`rounded-btn px-4 py-1.5 text-[13px] ${tab === i ? "bg-cream text-navy" : "border border-cream/15 text-cream/60"}`}>
                  {mk}
                </button>
              ))}
            </div>
          )}
          <div className="relative mt-4 h-[560px] overflow-hidden rounded-panel border border-cream/10 bg-navy-2/50 lg:h-[640px]">
            <div className="absolute inset-0 overflow-y-auto p-4">
              {m.findings.length === 0 && !error && (
                <div className="grid h-full place-items-center text-center text-sm text-cream/40">
                  <p>Sources will appear here as Orbis reads them.</p>
                </div>
              )}
              <ul className="space-y-3">
                <AnimatePresence initial={false}>
                  {m.findings.map((f) => (
                    <motion.li
                      key={f.key}
                      layout
                      initial={{ opacity: 0, y: -16, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.5, ease }}
                      className="rounded-card border border-cream/8 bg-navy/70 px-4 py-3.5"
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="truncate text-cream/45">{f.topic}</span>
                        {f.source ? (
                          <a href={f.source.url} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 text-sky hover:underline">
                            {f.source.domain} <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="shrink-0 text-amber">no source, unverified</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[14px] leading-snug text-cream/90">{f.claim}</p>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-navy-2 to-transparent" />
          </div>
        </section>
      </div>

      {error && (
        <div role="alert" className="mt-8 flex flex-wrap items-center gap-4 rounded-card border border-coral/40 bg-coral/[0.06] px-5 py-4 text-sm">
          <CircleAlert size={18} className="text-coral" />
          <span className="flex-1">{error.message}</span>
          {error.retryable && (
            <button onClick={() => setAttempt((a) => a + 1)} className="flex items-center gap-2 rounded-btn border border-cream/20 px-4 py-2 hover:border-cream/50">
              <RotateCcw size={14} /> Try again
            </button>
          )}
          {source.kind === "live" && (
            <Link href="/check" className="rounded-full px-4 py-2 text-cream/70 hover:text-cream">
              Back to your details
            </Link>
          )}
        </div>
      )}
      {m.failed && <p className="mt-6 text-sm text-coral">{market} could not finish: {m.failed}</p>}

      {/* Six lenses */}
      <section aria-labelledby="lenses" className="mt-14">
        <div className="flex items-baseline justify-between">
          <h2 id="lenses" className="font-display text-2xl">
            Where it could break
          </h2>
          <span className="text-[12px] text-cream/45">
            {doneCount} of {planned.length || 6} done
          </span>
        </div>
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[380px_1fr]">
          <div className="rounded-card border border-cream/8 bg-navy-2/50 p-4 lg:sticky lg:top-6">
            <Radar
              axes={(Object.keys(SHORT) as ModuleId[]).map((id) => {
                const l = m.lenses[id];
                return { id, label: SHORT[id], value: l?.state === "done" ? RISK_SCORE[l.risk] : null, color: l?.state === "done" ? RISK_COLOR[l.risk] : undefined };
              })}
            />
          </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {sortLenses(planned.length ? planned : (Object.keys(MODULE_LABELS) as ModuleId[]), m.lenses).map((id, i) => {
            const l = m.lenses[id] ?? { state: "waiting" };
            const lead = i === 0 && l.state === "done" && (l.risk === "critical" || l.risk === "high");
            return (
              <motion.article
                key={id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.6, ease }}
                className={`relative min-h-[180px] overflow-hidden rounded-card border p-6 ${lead ? "sm:col-span-2" : ""} transition-colors duration-700 ${
                  l.state === "done" ? "border-cream/14 bg-navy-2/80" : l.state === "working" ? "border-neon/40 bg-navy-2/60" : "border-cream/8 bg-navy-2/30"
                }`}
              >
                {l.state === "working" && <motion.div className="absolute inset-x-0 top-0 h-0.5 bg-neon" animate={{ x: ["-100%", "100%"] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }} />}
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className={`font-display ${lead ? "text-[28px]" : "text-xl"}`}>{MODULE_LABELS[id].label}</h3>
                  {l.state === "done" && (
                    <span className={`shrink-0 text-[12px] ${RISK_TONE[l.risk]}`}>
                      {l.risk === "none" ? "No risk found" : `${RISK_LABELS[l.risk].label} risk`}
                      {l.limited && <span className="text-cream/45"> · limited</span>}
                    </span>
                  )}
                </div>
                {l.state === "waiting" && <p className="mt-3 text-[13px] text-cream/35">{MODULE_LABELS[id].explainer}</p>}
                {l.state === "working" && <p className="mt-3 text-[13px] text-cream/60">Looking at {MODULE_LABELS[id].label.toLowerCase()}…</p>}
                {l.state === "done" && (
                  <>
                    <p className={`mt-3 leading-snug ${lead ? "max-w-[820px] text-[17px]" : "text-[14px]"}`}>{l.headline}</p>
                    {l.top && <p className="mt-3 border-l-2 border-amber/50 pl-3 text-[12px] leading-snug text-cream/55">Assumes: {l.top}</p>}
                  </>
                )}
                {l.state === "failed" && <p className="mt-3 text-[13px] text-coral">This part could not finish. {l.reason}</p>}
                {l.state === "locked" && (
                  <p className="mt-3 flex gap-2 text-[13px] text-cream/45">
                    <Lock size={14} className="mt-0.5 shrink-0" /> Needs {l.missing.join(" and ").toLowerCase()}.
                  </p>
                )}
              </motion.article>
            );
          })}
        </div>
        </div>
      </section>
    </div>
  );
}
