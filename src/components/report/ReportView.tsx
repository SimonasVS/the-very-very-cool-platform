"use client";
import { ArrowRight, ChevronDown, ExternalLink, Printer } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { INNOVATION_LABELS, MODULE_LABELS, PROTOTYPE_LABELS, RISK_LABELS, ROGERS_LABELS, VERDICT_LABELS } from "@/lib/domain/labels";
import type { MarketReport, ModuleId, Report, Risk, Verdict } from "@/lib/domain/schema";
import { GatePath, Meter, Radar, RISK_COLOR, RISK_SCORE, SourceRing, TestTimeline, VerdictScale, WeekStrip } from "./viz";
import { saveEditInput } from "@/lib/client/session";
import { Orbis } from "../mascot/Orbis";

const ease = [0.16, 1, 0.3, 1] as const;
const VERDICT_HEX: Record<Verdict, string> = { go: "#6fff00", adapt: "#5ab8ff", test_first: "#ffb547", kill: "#ff5d73" };
const LENS_ORDER: ModuleId[] = ["habit_fit", "price_wtp", "local_competition_entry", "regulation", "operations", "genz_signal"];
const SHORT: Record<ModuleId, string> = { habit_fit: "Habits", price_wtp: "Price", local_competition_entry: "Rivals", regulation: "Rules", operations: "Logistics", genz_signal: "Gen Z" };
const money = (c: { min: number; max: number; currency: string }) => `${c.currency} ${c.min.toLocaleString("en")}–${c.max.toLocaleString("en")}`;
const domain = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

function Disclosure({ title, sub, children, defaultOpen = false }: { title: string; sub?: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-card border border-cream/8 bg-navy-2/60">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left">
        <span>
          <span className="block font-display text-[28px] leading-tight">{title}</span>
          {sub && <span className="text-[13px] text-cream-3">{sub}</span>}
        </span>
        <ChevronDown size={20} className={`shrink-0 text-cream-3 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
            <div className="border-t border-cream/8 px-6 pb-7 pt-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function ReportView({ report, changedFrom, initialMarket }: { report: Report; changedFrom?: Verdict; initialMarket?: string }) {
  const [tab, setTab] = useState(() => Math.max(0, report.markets.findIndex((m) => m.market === initialMarket)));
  const [testIdx, setTestIdx] = useState(0);
  const mr: MarketReport | undefined = report.markets[tab];
  const worst = mr ? [...mr.modules].sort((x, y) => RISK_SCORE[y.riskLevel] - RISK_SCORE[x.riskLevel])[0] : undefined;
  const [lens, setLens] = useState<ModuleId | null>(worst?.moduleId ?? null);
  if (!mr) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-24 text-center">
        <h1 className="font-display text-[40px]">No market finished</h1>
        {report.failedMarkets.map((f) => (
          <p key={f.market} className="mt-3 text-cream-2">
            {f.market}: {f.reason}
          </p>
        ))}
      </div>
    );
  }
  const v = mr.finalVerdict ?? mr.draftVerdict;
  const final = !!mr.finalVerdict;
  const rogers = v.rogers as Record<string, { score: number; rationale: string }>;
  const evById = new Map(mr.evidence.map((e) => [e.id, e]));
  const testTotal = v.riskyAssumptions.reduce((a, r) => ({ min: a.min + r.test.costEstimate.min, max: a.max + r.test.costEstimate.max, currency: r.test.costEstimate.currency }), { min: 0, max: 0, currency: v.riskyAssumptions[0]?.test.costEstimate.currency ?? "" });
  const topics = [...new Set(mr.evidence.map((e) => e.topic))];
  const maxDays = Math.max(0, ...v.riskyAssumptions.map((r) => r.test.durationDays));
  const lensData = mr.modules.find((x) => x.moduleId === lens) ?? null;
  const sel = v.riskyAssumptions[testIdx];
  const domains = Object.entries(
    mr.evidence.flatMap((e) => e.sources.map((x) => domain(x.url))).reduce<Record<string, number>>((acc, d) => ((acc[d] = (acc[d] ?? 0) + 1), acc), {}),
  )
    .map(([d, count]) => ({ domain: d, count }))
    .sort((x, y) => y.count - x.count);
  const spendTotal = v.mondayPlan.map((a) => a.spend.match(/[\d,.]+/)?.[0]).filter(Boolean).map((x) => Number(x!.replace(/,/g, ""))).reduce((x, y) => x + y, 0);
  const weekSpend = spendTotal > 0 ? `About ${testTotal.currency} ${spendTotal.toLocaleString("en")} to spend this week` : "No spend this week";

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-28 pt-4 sm:px-8 lg:px-12">
      {report.mode === "recorded" && <p className="mb-6 text-[12px] text-cream-3">Recorded demo run, replayed at no cost.</p>}

      {report.markets.length > 1 && (
        <div role="tablist" className="mb-8 flex gap-2">
          {report.markets.map((m, i) => (
            <button key={m.market} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`rounded-btn px-4 py-2 text-[13px] ${tab === i ? "bg-cream text-navy" : "border border-cream/15 text-cream-2"}`}>
              {m.market}
            </button>
          ))}
        </div>
      )}

      {/* Layer 1: the answer */}
      <header className="grid items-center gap-8 lg:grid-cols-[1fr_280px]">
        <div>
          <p className="text-[13px] text-cream-3">
            {report.profile.company.name || "Your business"} in {mr.market} · {final ? "final verdict" : "draft verdict"} · {v.confidence} confidence
          </p>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="mt-3 font-display text-[64px] leading-[0.95] sm:text-[96px]" style={{ color: VERDICT_HEX[v.verdict] }}>
            {VERDICT_LABELS[v.verdict].label}
          </motion.p>
          <h1 className="mt-4 max-w-[680px] text-[20px] leading-snug text-cream sm:text-[22px]">{v.oneLiner}</h1>
          <div className="mt-7">
            <VerdictScale verdict={v.verdict} />
          </div>
          {changedFrom && changedFrom !== v.verdict && (!initialMarket || initialMarket === mr.market) && (
            <p className="mt-5 text-[14px] text-amber">
              Your local answers moved it from {VERDICT_LABELS[changedFrom].label} to {VERDICT_LABELS[v.verdict].label}.
            </p>
          )}
        </div>
        <div className="relative mx-auto hidden h-[300px] w-[260px] lg:block">
          <Orbis mode="3d" className="absolute inset-0" />
        </div>
      </header>

      {!final && (
        <Link
          href={`/runs/${report.runId}/checks?market=${encodeURIComponent(mr.market)}`}
          className="group mt-10 flex flex-wrap items-center justify-between gap-4 rounded-card border border-amber/40 bg-amber/[0.06] px-6 py-5 transition-colors hover:border-amber"
        >
          <span className="flex items-center gap-4">
            <span className="flex gap-1">
              {[0, 1, 2].map((k) => (
                <span key={k} className="h-2.5 w-2.5 rounded-full border border-amber" />
              ))}
            </span>
            <span className="text-[15px]">3 questions for someone who knows {mr.market} turn this draft into a final verdict</span>
          </span>
          <span className="flex shrink-0 items-center gap-2 rounded-btn btn-primary px-5 py-3 text-sm font-semibold">
            Answer them <ArrowRight size={16} />
          </span>
        </Link>
      )}

      {/* Risk map */}
      <section className="mt-16">
        <h2 className="font-display text-[28px] sm:text-[40px]">Where it could break</h2>
        <div className="mt-6 grid items-center gap-8 rounded-panel border border-cream/8 bg-navy-2/50 p-6 lg:grid-cols-[420px_1fr] lg:p-8">
          <Radar
            axes={LENS_ORDER.map((id) => {
              const m = mr.modules.find((x) => x.moduleId === id);
              return { id, label: SHORT[id], value: m ? RISK_SCORE[m.riskLevel] : null, color: m ? RISK_COLOR[m.riskLevel] : undefined };
            })}
            selected={lens}
            onSelect={(id) => setLens(id as ModuleId)}
          />
          <div>
            <ul className="grid gap-1 sm:grid-cols-2">
              {LENS_ORDER.map((id) => {
                const m = mr.modules.find((x) => x.moduleId === id);
                const b = mr.blocked.find((x) => x.moduleId === id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => setLens(id)}
                      aria-pressed={lens === id}
                      className={`flex w-full items-center justify-between gap-3 rounded-btn px-3 py-2.5 text-left text-[13px] transition-colors ${lens === id ? "bg-white/[0.06] text-cream" : "text-cream-2 hover:bg-white/[0.03]"}`}
                    >
                      {MODULE_LABELS[id].label}
                      {m ? <Meter value={RISK_SCORE[m.riskLevel]} max={4} color={RISK_COLOR[m.riskLevel]} /> : <span className="text-[11px] text-cream-3">{b ? "skipped" : "n/a"}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <AnimatePresence mode="wait">
              {lensData && (
                <motion.div key={lensData.moduleId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="mt-5 border-t border-cream/8 pt-5">
                  <p className="text-[12px]" style={{ color: RISK_COLOR[lensData.riskLevel] }}>
                    {lensData.riskLevel === "none" ? "No risk found" : `${RISK_LABELS[lensData.riskLevel as Risk].label} risk`}
                    {lensData.status === "limited" && <span className="text-cream-3"> · limited input</span>}
                  </p>
                  <p className="mt-2 text-[17px] leading-snug">{lensData.headline}</p>
                  {lensData.fixes[0] && (
                    <p className="mt-3 text-[13px] leading-relaxed text-cream-2">
                      <span className="text-neon">Fix </span>
                      {lensData.fixes[0].action}
                    </p>
                  )}
                  <p className="mt-2 text-[13px] leading-relaxed text-cream-2">
                    <span className="text-amber">Watch for </span>
                    {lensData.earlyWarningSignal}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* The path */}
      <section className="mt-16">
        <h2 className="font-display text-[28px] sm:text-[40px]">How far to go, and when</h2>
        <div className="mt-8">
          <GatePath now={v.maxCommitmentNow} tests={`${v.riskyAssumptions.length} cheap tests, about ${maxDays} days, ${money(testTotal)} in total`} gate={v.nextGate} />
        </div>
      </section>

      {/* Tests */}
      {v.riskyAssumptions.length > 0 && (
        <section className="mt-16">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[28px] sm:text-[40px]">Test these first</h2>
            <span className="text-[13px] text-cream-3">Click a test for the details</span>
          </div>
          <div className="mt-6 rounded-panel border border-cream/8 bg-navy-2/50 p-4 sm:p-6">
            <TestTimeline
              tests={v.riskyAssumptions.map((r) => ({ id: r.test.name, name: r.test.name, days: r.test.durationDays, cost: money(r.test.costEstimate), color: RISK_COLOR[r.severity], type: `${PROTOTYPE_LABELS[r.test.prototypeType].label} · ${r.severity} risk` }))}
              selected={testIdx}
              onSelect={setTestIdx}
            />
            <AnimatePresence mode="wait">
              {sel && (
                <motion.div key={sel.test.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="mt-4 border-t border-cream/8 px-3 pt-6">
                  <p className="text-[12px] text-cream-3">The assumption it tests · {sel.evidenceState === "confirmed_risk" ? "evidence says no" : "unproven"}</p>
                  <p className="mt-1.5 max-w-[860px] text-[16px] leading-snug">{sel.assumption}</p>
                  <div className="mt-6 grid gap-x-10 gap-y-5 md:grid-cols-3">
                    <Item label="What to do">
                      <span className="line-clamp-6" title={sel.test.description}>{sel.test.description}</span>
                    </Item>
                    <Item label="Success looks like" tone="text-neon">
                      {sel.test.successMetric}
                    </Item>
                    <Item label="Stop if" tone="text-coral">
                      {sel.test.killCriterion}
                    </Item>
                  </div>
                  <details className="group mt-5">
                    <summary className="cursor-pointer list-none text-[13px] text-cream-3 hover:text-cream">More: where, yardstick, young customers, adoption score</summary>
                    <div className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-3">
                      <Item label="Where and with whom">{sel.test.sampleAndLocation}</Item>
                      {sel.test.localBenchmark && <Item label="Local yardstick">{sel.test.localBenchmark}</Item>}
                      {sel.test.genZSignal && <Item label="Read young customers online">{sel.test.genZSignal}</Item>}
                      <Item label="It decides">{sel.test.decisionItInforms}</Item>
                      {rogers[sel.rogersAttribute] && <Item label={`${ROGERS_LABELS[sel.rogersAttribute].label}: ${rogers[sel.rogersAttribute].score} of 5`}>{rogers[sel.rogersAttribute].rationale}</Item>}
                    </div>
                  </details>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      )}

      {v.verdict === "kill" && v.killReasons.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-[28px] sm:text-[40px]">{v.killScope === "this_market" ? "Why not this market" : "Why not this plan"}</h2>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {v.killReasons.map((k) => (
              <li key={k} className="rounded-card border border-coral/25 bg-coral/[0.04] p-5 text-[14px] leading-relaxed text-cream-2">
                {k}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* This week */}
      {v.mondayPlan.length > 0 && (
        <section className="mt-16">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[28px] sm:text-[40px]">Your first week</h2>
            <span className="text-[13px] text-cream-3">{weekSpend}</span>
          </div>
          <div className="mt-6 overflow-x-auto">
            <div className="min-w-[820px]">
              <WeekStrip items={v.mondayPlan.map((a) => ({ action: a.action, owner: a.owner, day: a.dueInDays, spend: a.spend }))} />
            </div>
          </div>
        </section>
      )}

      {v.adaptations.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-[28px] sm:text-[40px]">What to change</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {v.adaptations.map((a) => (
              <li key={a.change} className="rounded-card border border-cream/8 bg-navy-2/60 p-6">
                <span className="text-[12px] text-sky">{INNOVATION_LABELS[a.innovationType].label}</span>
                <p className="mt-1.5 text-[15px] leading-snug">{a.change}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-cream-2">{a.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Adoption and evidence */}
      <section className="mt-16 grid gap-4 lg:grid-cols-2">
        <div className="rounded-panel border border-cream/8 bg-navy-2/50 p-6 lg:p-8">
          <h2 className="font-display text-[28px]">Will people here adopt it?</h2>
          <ul className="mt-6 space-y-4">
            {Object.entries(ROGERS_LABELS).map(([k, l]) => {
              const sc = rogers[k];
              if (!sc) return null;
              return (
                <li key={k} title={sc.rationale} className="grid grid-cols-[1fr_auto] items-center gap-4">
                  <span>
                    <span className="block text-[14px]">{l.label}</span>
                    <span className="block text-[12px] text-cream-3">{l.explainer}</span>
                  </span>
                  <Meter value={sc.score} color={sc.score <= 2 ? "#ff5d73" : sc.score === 3 ? "#ffb547" : "#6fff00"} />
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-panel border border-cream/8 bg-navy-2/50 p-6 lg:p-8">
          <h2 className="font-display text-[28px]">What it rests on</h2>
          <div className="mt-6">
            <SourceRing sourced={mr.evidence.filter((e) => e.sources.length > 0).length} total={mr.evidence.length} domains={domains} />
          </div>
        </div>
      </section>

      {/* Layer 2 and 3 */}
      <div className="mt-16 space-y-4">
        <Disclosure title="What the critic challenged" sub="A second pass that argues against the first">
          <div className="space-y-6">
            {v.critique.founderBeliefChallenge && (
              <div className="rounded-card bg-navy p-5">
                <p className="text-[12px] text-cream-3">A challenge to your assumptions</p>
                <p className="mt-2 text-[15px] leading-relaxed">{v.critique.founderBeliefChallenge}</p>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {v.critique.missed.length > 0 && (
                <div>
                  <p className="text-[12px] text-cream-3">What the first pass missed</p>
                  <ul className="mt-2 space-y-2 text-[14px] leading-relaxed text-cream-2">
                    {v.critique.missed.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              )}
              {v.critique.overstated.length > 0 && (
                <div>
                  <p className="text-[12px] text-cream-3">Weaker than it looks</p>
                  <ul className="mt-2 space-y-2 text-[14px] leading-relaxed text-cream-2">
                    {v.critique.overstated.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </Disclosure>

        <Disclosure title="All the evidence" sub={`${mr.evidence.length} findings, grouped by topic`}>
          <div className="space-y-8">
            {topics.map((t) => (
              <div key={t}>
                <h3 className="text-[14px] font-medium">{t}</h3>
                <ul className="mt-3 space-y-3">
                  {mr.evidence
                    .filter((e) => e.topic === t)
                    .map((e) => (
                      <li key={e.id} id={`ev-${e.id}`} className="text-[14px] leading-relaxed text-cream-2">
                        {e.claim}{" "}
                        {e.sources.length ? (
                          e.sources.slice(0, 2).map((s) => (
                            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 text-[12px] text-sky hover:underline">
                              {domain(s.url)} <ExternalLink size={11} />
                            </a>
                          ))
                        ) : (
                          <span className="ml-1 text-[12px] text-amber">no source found</span>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          {evById.size === 0 && <p className="text-cream-3">No evidence was collected.</p>}
        </Disclosure>
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => window.print()} className="flex items-center gap-2 rounded-btn border border-cream/15 px-5 py-3 text-sm transition-colors hover:border-cream/40">
          <Printer size={16} /> Print or save as PDF
        </button>
        <Link
          href="/check?edit=1"
          onClick={() => saveEditInput({ profile: report.profile, provenance: report.provenance })}
          className="rounded-btn px-5 py-3 text-sm text-cream-2 transition-colors hover:text-cream"
        >
          Edit and re-run
        </Link>
        <span className="ml-auto text-[12px] text-cream-3">
          {new Date(report.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          {report.mode === "live" && ` · cost $${report.cost.usd.toFixed(2)}`}
        </span>
      </div>
    </div>
  );
}

function Item({ label, children, tone = "text-cream-3" }: { label: string; children: React.ReactNode; tone?: string }) {
  return (
    <div>
      <p className={`text-[12px] ${tone}`}>{label}</p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-cream">{children}</p>
    </div>
  );
}
