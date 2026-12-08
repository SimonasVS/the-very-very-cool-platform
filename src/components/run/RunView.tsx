"use client";
import { ArrowRight, CircleAlert, ExternalLink, Lock, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cacheReport } from "@/lib/client/report-cache";
import { apiFetch, loadRunInput } from "@/lib/client/session";
import { readSse } from "@/lib/client/sse";
import { MODULE_LABELS, RISK_LABELS, VERDICT_LABELS } from "@/lib/domain/labels";
import type { ModuleId, Risk, RunEvent, Verdict } from "@/lib/domain/schema";
import { Orbis } from "../mascot/Orbis";
import { Meter, Radar, RISK_COLOR, RISK_SCORE } from "../report/viz";

const ease = [0.16, 1, 0.3, 1] as const;
type Finding = Extract<RunEvent, { type: "finding" }> & { key: number };
type Lens =
  | { state: "waiting" }
  | { state: "working" }
  | { state: "done"; headline: string; risk: Risk; limited: boolean; top: string | null }
  | { state: "failed"; reason: string }
  | { state: "locked"; missing: string[] };
type MarketState = { lenses: Partial<Record<ModuleId, Lens>>; findings: Finding[]; verdict?: { verdict: Verdict; oneLiner: string }; failed?: string; stage?: string };

const VERDICT_TONE: Record<Verdict, string> = { go: "text-neon", adapt: "text-sky", test_first: "text-amber", kill: "text-coral" };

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
  const [hovered, setHovered] = useState<string | null>(null);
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
            cacheReport(e.report);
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

  const lensIds = sortLenses(planned.length ? planned : (Object.keys(MODULE_LABELS) as ModuleId[]), m.lenses);

  return (
    <div className="mx-auto w-full max-w-[1500px] px-5 pb-24 pt-4 sm:px-8 lg:px-12">
      {source.kind === "demo" && (
        <p className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
          <span className="text-cream-2">Replay of a real recorded run</span>
          <span className="text-cream-3">{source.note}</span>
        </p>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
        {/* Orbis and progress */}
        <section className="relative">
          <h1 className="font-display text-[40px] leading-[1] sm:text-[56px]">
            {source.kind === "demo" ? source.title : market ? `Checking ${markets.join(", ")}` : "Starting the check"}
          </h1>
          <div className="mt-6">
            <div className="flex items-baseline justify-between text-[13px]">
              <AnimatePresence mode="wait">
                <motion.span key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-cream-2" aria-live="polite">
                  {done ? "Done" : stage}
                </motion.span>
              </AnimatePresence>
              <span className="text-cream-3">
                {percent}%{cost !== null && source.kind === "live" ? ` · $${cost.toFixed(2)}` : ""}
              </span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-cream/10">
              <motion.div className="h-full rounded-full bg-cream" animate={{ width: `${percent}%` }} transition={{ duration: 0.8, ease }} />
            </div>
            {runId && source.kind === "live" && !done && (
              <p className="mt-2 text-[13px] text-cream-3">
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
                <motion.div key="verdict" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease }}>
                  <p className="text-[13px] text-cream-3">Draft verdict, until you check it locally</p>
                  <p className={`mt-1 font-display text-[56px] leading-[1] ${VERDICT_TONE[verdict.verdict]}`}>{VERDICT_LABELS[verdict.verdict].label}</p>
                  <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-cream">{verdict.oneLiner}</p>
                  {reportHref && done && (
                    <Link href={reportHref} className="mt-6 inline-flex items-center gap-2 rounded-btn btn-primary px-5 py-3 text-sm font-semibold">
                      See the plan <ArrowRight size={16} />
                    </Link>
                  )}
                </motion.div>
              ) : (
                <motion.p key="talk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="liquid-glass rounded-card rounded-bl-[4px] p-4 text-[15px] leading-relaxed text-cream-2">
                  {source.kind === "demo"
                    ? "I am judging this with only what was knowable in 2000. Watch the sources come in on the right."
                    : "I am reading real sources about your market. Each finding shows where it came from."}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Evidence feed */}
        <section aria-labelledby="evidence" className="flex min-h-0 flex-col">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="evidence" className="text-[18px] font-semibold">
              What Orbis is finding
            </h2>
            <span className="text-[13px] text-cream-3">
              {m.findings.length} {m.findings.length === 1 ? "source" : "sources"} so far
            </span>
          </div>
          {markets.length > 1 && (
            <div role="tablist" className="mt-3 flex gap-6 border-b border-cream/8">
              {markets.map((mk, i) => (
                <button
                  key={mk}
                  role="tab"
                  aria-selected={tab === i}
                  onClick={() => setTab(i)}
                  className={`-mb-px border-b-2 py-2 text-[15px] transition-colors ${tab === i ? "border-cream text-cream" : "border-transparent text-cream-3 hover:text-cream-2"}`}
                >
                  {mk}
                </button>
              ))}
            </div>
          )}
          <div className="relative mt-3 h-[560px] lg:h-[640px]">
            <div className="absolute inset-0 overflow-y-auto pr-2">
              {m.findings.length === 0 && !error && <p className="border-t border-cream/8 pt-4 text-[15px] text-cream-3">Sources will appear here as Orbis reads them.</p>}
              <ul className="divide-y divide-cream/8 border-t border-cream/8">
                <AnimatePresence initial={false}>
                  {m.findings.map((f) => (
                    <motion.li
                      key={f.key}
                      layout="position"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.32, ease }}
                      className="py-4"
                    >
                      <div className="flex items-baseline gap-3 text-[13px]">
                        {f.source ? (
                          <a href={f.source.url} target="_blank" rel="noreferrer" className="group inline-flex shrink-0 items-center gap-1 text-cream-2 hover:text-cream">
                            <span className="underline decoration-cream/20 underline-offset-2 group-hover:decoration-cream/60">{f.source.domain}</span>
                            <ExternalLink size={12} className="text-cream-3" aria-hidden />
                          </a>
                        ) : (
                          <span className="shrink-0 text-amber">No source, unverified</span>
                        )}
                        <span className="truncate text-cream-3">{f.topic}</span>
                      </div>
                      <p className="mt-1 text-[15px] leading-snug text-cream">{f.claim}</p>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-navy to-transparent" />
          </div>
        </section>
      </div>

      {error && (
        <div role="alert" className="mt-8 flex flex-wrap items-center gap-4 rounded-card border border-coral/40 bg-coral/[0.06] px-5 py-4 text-[15px]">
          <CircleAlert size={18} className="text-coral" />
          <span className="flex-1">{error.message}</span>
          {error.retryable && (
            <button onClick={() => setAttempt((a) => a + 1)} className="flex items-center gap-2 rounded-btn border border-cream/20 px-4 py-2 hover:border-cream/50">
              <RotateCcw size={14} /> Try again
            </button>
          )}
          {source.kind === "live" && (
            <Link href="/check" className="rounded-btn px-4 py-2 text-cream-2 hover:text-cream">
              Back to your details
            </Link>
          )}
        </div>
      )}
      {m.failed && <p className="mt-6 text-[15px] text-coral">{market} could not finish: {m.failed}</p>}

      {/* Lenses, ranked worst first */}
      <section aria-labelledby="lenses" className="mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="lenses" className="font-display text-[40px] leading-[1]">
            Where it could break
          </h2>
          <span className="text-[13px] text-cream-3">
            {doneCount} of {planned.length || 6} lenses done, worst first
          </span>
        </div>
        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[360px_1fr] lg:gap-16">
          <figure className="lg:sticky lg:top-6">
            <Radar
              selected={hovered}
              axes={(Object.keys(SHORT) as ModuleId[]).map((id) => {
                const l = m.lenses[id];
                return { id, label: SHORT[id], value: l?.state === "done" ? RISK_SCORE[l.risk] : null, color: l?.state === "done" ? RISK_COLOR[l.risk] : undefined };
              })}
            />
            <figcaption className="mt-2 text-[13px] text-cream-3">Further out means more risk. Points appear as each lens finishes.</figcaption>
          </figure>
          <ol className="divide-y divide-cream/8 border-y border-cream/8">
            {lensIds.map((id, i) => {
              const l = m.lenses[id] ?? { state: "waiting" };
              const lead = i === 0 && l.state === "done" && (l.risk === "critical" || l.risk === "high");
              const quiet = l.state === "waiting" || l.state === "locked";
              return (
                <motion.li
                  key={id}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease, delay: i * 0.04 }}
                  onMouseEnter={() => setHovered(id)}
                  onMouseLeave={() => setHovered(null)}
                  className={`grid grid-cols-[96px_1fr] gap-x-6 sm:grid-cols-[120px_1fr] sm:gap-x-8 ${lead ? "py-8" : "py-6"}`}
                >
                  <div className="pt-1.5">
                    <LensStatus lens={l} />
                  </div>
                  <div className="min-w-0">
                    <h3 className={`font-semibold leading-snug ${lead ? "text-[22px]" : "text-[18px]"} ${quiet ? "text-cream-2" : "text-cream"}`}>{MODULE_LABELS[id].label}</h3>
                    {l.state === "waiting" && <p className="mt-1 text-[15px] text-cream-3">{MODULE_LABELS[id].explainer}</p>}
                    {l.state === "working" && <p className="mt-1 text-[15px] text-cream-2">Reading sources on {MODULE_LABELS[id].label.toLowerCase()}</p>}
                    {l.state === "done" && (
                      <>
                        <p className={`mt-1.5 max-w-[68ch] leading-relaxed text-cream ${lead ? "text-[17px]" : "text-[15px]"}`}>{l.headline}</p>
                        {l.top && (
                          <p className="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-cream-3">
                            <span className="mr-2 font-medium text-cream-2">Assumes</span>
                            {l.top}
                          </p>
                        )}
                      </>
                    )}
                    {l.state === "failed" && <p className="mt-1 text-[15px] text-cream-2">This part could not finish. {l.reason}</p>}
                    {l.state === "locked" && <p className="mt-1 text-[15px] text-cream-3">Needs {l.missing.join(" and ").toLowerCase()}.</p>}
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </section>
    </div>
  );
}

/** Fixed severity column: a four-step meter when done, otherwise the lens state. */
function LensStatus({ lens }: { lens: Lens }) {
  const still = useReducedMotion();
  if (lens.state === "done") {
    return (
      <div>
        <Meter value={RISK_SCORE[lens.risk]} max={4} color={RISK_COLOR[lens.risk]} />
        <p className="mt-2 text-[13px] text-cream-2">{lens.risk === "none" ? "No risk found" : `${RISK_LABELS[lens.risk].label} risk`}</p>
        {lens.limited && <p className="text-[13px] text-cream-3">Limited evidence</p>}
      </div>
    );
  }
  if (lens.state === "working") {
    return (
      <div>
        <div className="relative h-2 w-[92px] overflow-hidden rounded-[2px] bg-cream/10">
          <motion.div
            className="absolute inset-y-0 left-0 w-1/3 rounded-[2px] bg-cream/70"
            animate={still ? { x: "100%" } : { x: ["-100%", "300%"] }}
            transition={still ? { duration: 0 } : { duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <p className="mt-2 text-[13px] text-cream">Working</p>
      </div>
    );
  }
  if (lens.state === "failed") {
    return (
      <p className="flex items-center gap-1.5 text-[13px] text-coral">
        <CircleAlert size={14} className="shrink-0" /> Failed
      </p>
    );
  }
  if (lens.state === "locked") {
    return (
      <p className="flex items-center gap-1.5 text-[13px] text-cream-3">
        <Lock size={14} className="shrink-0" /> Locked
      </p>
    );
  }
  return (
    <div className="opacity-60">
      <Meter value={0} max={4} color={RISK_COLOR.none} />
      <p className="mt-2 text-[13px] text-cream-3">Waiting</p>
    </div>
  );
}
