"use client";
import { ArrowRight, ChevronDown, ExternalLink, Printer } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { INNOVATION_LABELS, MODULE_LABELS, PROTOTYPE_LABELS, RISK_LABELS, ROGERS_LABELS, VERDICT_LABELS } from "@/lib/domain/labels";
import type { MarketReport, Report, Risk, Verdict } from "@/lib/domain/schema";
import { Orbis } from "../mascot/Orbis";

const ease = [0.16, 1, 0.3, 1] as const;
const VERDICT_TONE: Record<Verdict, string> = { go: "bg-neon", adapt: "bg-sky", test_first: "bg-amber", kill: "bg-coral" };
const SEV_TONE: Record<string, string> = { critical: "text-coral", high: "text-amber/90", medium: "text-sky/80", low: "text-cream-2", none: "text-cream-2" };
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

export function ReportView({ report, changedFrom }: { report: Report; changedFrom?: Verdict }) {
  const [tab, setTab] = useState(0);
  const mr: MarketReport | undefined = report.markets[tab];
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
      <header className="grid items-center gap-8 lg:grid-cols-[1fr_260px]">
        <div>
          <p className="text-[13px] text-cream-3">
            {report.profile.company.name || "Your business"} in {mr.market}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }} className={`rounded-btn px-5 py-2 font-display text-[40px] leading-none text-navy ${VERDICT_TONE[v.verdict]}`}>
              {VERDICT_LABELS[v.verdict].label}
            </motion.span>
            <span className="text-[13px] text-cream-2">
              {final ? "Final verdict" : "Draft verdict"} · {v.confidence} confidence
            </span>
          </div>
          <h1 className="mt-5 max-w-[760px] text-[22px] leading-snug sm:text-[26px]">{v.oneLiner}</h1>
          {changedFrom && changedFrom !== v.verdict && (
            <p className="mt-4 text-[14px] text-amber">
              Your local answers changed the verdict from {VERDICT_LABELS[changedFrom].label} to {VERDICT_LABELS[v.verdict].label}.
            </p>
          )}
        </div>
        <div className="relative mx-auto hidden h-[280px] w-[240px] lg:block">
          <Orbis className="absolute inset-0" />
        </div>
      </header>

      {!final && (
        <Link
          href={`/runs/${report.runId}/checks?market=${encodeURIComponent(mr.market)}`}
          className="group mt-8 flex items-center justify-between gap-4 rounded-card border border-amber/40 bg-amber/[0.06] px-6 py-5 transition-colors hover:border-amber"
        >
          <span>
            <span className="block text-[15px]">This is a draft. Three questions need someone who knows {mr.market}.</span>
            <span className="text-[13px] text-cream-3">Their answers can change the verdict. It takes about two minutes.</span>
          </span>
          <span className="flex shrink-0 items-center gap-2 rounded-btn btn-primary px-5 py-3 text-sm font-semibold">
            Answer them <ArrowRight size={16} />
          </span>
        </Link>
      )}

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-card border border-cream/8 bg-navy-2 p-6">
          <p className="text-[12px] text-cream-3">Commit no more than this now</p>
          <p className="mt-2 text-[15px] leading-relaxed">{v.maxCommitmentNow}</p>
        </div>
        <div className="rounded-card border border-cream/8 bg-navy-2 p-6">
          <p className="text-[12px] text-cream-3">Before you commit more</p>
          <p className="mt-2 text-[15px] leading-relaxed">{v.nextGate}</p>
        </div>
      </div>

      {v.verdict === "kill" && v.killReasons.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-[28px]">{v.killScope === "this_market" ? "Why not this market" : "Why not this plan"}</h2>
          <ul className="mt-4 space-y-2 text-[15px] leading-relaxed text-cream-2">
            {v.killReasons.map((k) => (
              <li key={k} className="border-l-2 border-coral/60 pl-4">
                {k}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Risks and tests */}
      <section className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[28px] sm:text-[40px]">Test these first</h2>
          {v.riskyAssumptions.length > 0 && (
            <span className="text-[13px] text-cream-3">
              {v.riskyAssumptions.length} tests, {money(testTotal)} in total
            </span>
          )}
        </div>
        <div className="mt-6 space-y-4">
          {v.riskyAssumptions.map((r, i) => (
            <RiskCard key={r.test.name} i={i} r={r} rogers={rogers[r.rogersAttribute]} />
          ))}
        </div>
      </section>

      {/* This week */}
      {v.mondayPlan.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-[28px] sm:text-[40px]">This week</h2>
          <ol className="mt-6 divide-y divide-cream/8 rounded-card border border-cream/8 bg-navy-2/60">
            {v.mondayPlan.map((a, i) => (
              <li key={a.action} className="grid gap-2 px-6 py-5 sm:grid-cols-[48px_1fr_200px] sm:gap-6">
                <span className="font-display text-[20px] text-cream-3">{i + 1}</span>
                <span className="text-[15px] leading-relaxed">{a.action}</span>
                <span className="text-[13px] text-cream-3 sm:text-right">
                  {a.owner}, day {a.dueInDays}
                  <br />
                  {a.spend === "none" ? "No spend" : a.spend}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {v.adaptations.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-[28px] sm:text-[40px]">What to change</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {v.adaptations.map((a) => (
              <li key={a.change} className="rounded-card border border-cream/8 bg-navy-2/60 p-6">
                <span className="text-[12px] text-cream-3">{INNOVATION_LABELS[a.innovationType].label}</span>
                <p className="mt-1.5 text-[15px] leading-snug">{a.change}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-cream-2">{a.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Layer 2 and 3 */}
      <div className="mt-16 space-y-4">
        <Disclosure title="Why Orbis thinks so" sub="The six lenses, and what the critic challenged">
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
            <ul className="divide-y divide-cream/8 border-t border-cream/8">
              {mr.modules.map((m) => (
                <li key={m.moduleId} className="py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl">{MODULE_LABELS[m.moduleId].label}</h3>
                    <span className={`text-[12px] ${SEV_TONE[m.riskLevel]}`}>
                      {m.riskLevel === "none" ? "No risk found" : `${RISK_LABELS[m.riskLevel as Risk].label} risk`}
                      {m.status === "limited" && <span className="text-cream-3"> · limited</span>}
                    </span>
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed">{m.headline}</p>
                  {m.limitations.length > 0 && <p className="mt-2 text-[12px] text-cream-3">{m.limitations[0]}</p>}
                  {m.fixes[0] && (
                    <p className="mt-3 text-[14px] text-cream-2">
                      <span className="text-cream-3">Fix: </span>
                      {m.fixes[0].action}
                      {m.fixes[0].conflictsWithMustStaySame && <span className="text-amber"> (changes {m.fixes[0].conflictsWithMustStaySame.toLowerCase()})</span>}
                    </p>
                  )}
                  <p className="mt-2 text-[14px] text-cream-2">
                    <span className="text-cream-3">Watch for: </span>
                    {m.earlyWarningSignal}
                  </p>
                </li>
              ))}
              {mr.blocked.map((b) => (
                <li key={b.moduleId} className="py-5 text-cream-3">
                  {MODULE_LABELS[b.moduleId].label}: skipped, needs {b.missing.join(" and ").toLowerCase()}.
                </li>
              ))}
            </ul>
          </div>
        </Disclosure>

        <Disclosure title="Evidence and scores" sub={`${mr.evidence.length} findings, and how locals are likely to adopt it`}>
          <h3 className="text-[14px] font-medium">How easily people here would adopt it</h3>
          <ul className="mt-4 space-y-4">
            {Object.entries(ROGERS_LABELS).map(([k, l]) => {
              const s = rogers[k];
              if (!s) return null;
              return (
                <li key={k} className="grid gap-2 sm:grid-cols-[180px_120px_1fr] sm:items-start sm:gap-6">
                  <span className="text-[14px]">{l.label}</span>
                  <span className="flex gap-1 pt-1.5" aria-label={`${s.score} of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= s.score ? (s.score <= 2 ? "bg-coral" : s.score === 3 ? "bg-amber" : "bg-neon") : "bg-cream/10"}`} />
                    ))}
                  </span>
                  <span className="text-[13px] leading-relaxed text-cream-2">{s.rationale}</span>
                </li>
              );
            })}
          </ul>
          <div className="mt-10 space-y-8">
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
        <Link href="/check" className="rounded-btn px-5 py-3 text-sm text-cream-2 transition-colors hover:text-cream">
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

function RiskCard({ r, i, rogers }: { r: MarketReport["draftVerdict"]["riskyAssumptions"][number]; i: number; rogers?: { score: number; rationale: string } }) {
  const [open, setOpen] = useState(i === 0);
  const t = r.test;
  return (
    <article className={`rounded-card border bg-navy-2/70 ${i === 0 ? "border-cream/15" : "border-cream/8"}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="grid w-full gap-4 p-6 text-left md:grid-cols-[1fr_auto] md:items-start">
        <span>
          <span className={`text-[12px] ${SEV_TONE[r.severity]}`}>
            {RISK_LABELS[r.severity].label} risk · {r.evidenceState === "confirmed_risk" ? "evidence says no" : "unproven"}
          </span>
          <span className="mt-1.5 block text-[15px] leading-snug text-cream-2">{r.assumption}</span>
          <span className="mt-4 block font-display text-[24px] leading-tight">{t.name}</span>
        </span>
        <span className="flex items-start gap-6 text-[13px] md:pt-6">
          <span>
            <span className="block text-cream-3">Costs</span>
            {money(t.costEstimate)}
          </span>
          <span>
            <span className="block text-cream-3">Takes</span>
            {t.durationDays} days
          </span>
          <ChevronDown size={18} className={`mt-1 text-cream-3 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
            <div className="grid gap-x-10 gap-y-5 border-t border-cream/8 px-6 pb-7 pt-6 md:grid-cols-2">
              <Item label={PROTOTYPE_LABELS[t.prototypeType].label}>{t.description}</Item>
              <Item label="Where and with whom">{t.sampleAndLocation}</Item>
              <Item label="Success looks like">{t.successMetric}</Item>
              <Item label="Stop if" tone="text-coral">
                {t.killCriterion}
              </Item>
              <Item label="It decides">{t.decisionItInforms}</Item>
              {t.localBenchmark && <Item label="Local yardstick">{t.localBenchmark}</Item>}
              {t.genZSignal && <Item label="Read young customers online">{t.genZSignal}</Item>}
              {rogers && (
                <Item label={`${ROGERS_LABELS[r.rogersAttribute].label} ${rogers.score} of 5`}>{rogers.rationale}</Item>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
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
