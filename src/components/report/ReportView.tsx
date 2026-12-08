"use client";
import { ArrowRight, ChevronDown, ExternalLink, Printer } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { INNOVATION_LABELS, MODULE_LABELS, PROTOTYPE_LABELS, RISK_LABELS, ROGERS_LABELS, VERDICT_LABELS } from "@/lib/domain/labels";
import type { MarketReport, ModuleId, Report, Risk, Verdict } from "@/lib/domain/schema";
import { Clamp, GatePath, Meter, Radar, RISK_COLOR, RISK_SCORE, SourceRing, TestTimeline, VerdictScale, WeekStrip } from "./viz";
import { saveEditInput } from "@/lib/client/session";
import { MistakeCost } from "./MistakeCost";
import { Orbis } from "../mascot/Orbis";

const ease = [0.16, 1, 0.3, 1] as const;
// Neon belongs to the primary button only, so a go verdict reads in cream.
const VERDICT_HEX: Record<Verdict, string> = { go: "#eff4ff", adapt: "#5ab8ff", test_first: "#ffb547", kill: "#ff5d73" };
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

function Section({ title, note, children, className = "" }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`mt-24 border-t border-cream/10 pt-10 ${className}`}>
      <h2 className="font-head text-[36px] font-bold leading-[1] tracking-[-0.035em] sm:text-[48px]">{title}</h2>
      {note && <p className="mt-3 max-w-[640px] text-[15px] text-cream-2">{note}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}

function Disclosure({ title, sub, children, defaultOpen = false }: { title: string; sub?: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-cream/10">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex w-full items-center justify-between gap-6 py-6 text-left">
        <span>
          <span className="block text-[20px] font-semibold leading-snug text-cream">{title}</span>
          {sub && <span className="mt-1 block text-[14px] text-cream-3">{sub}</span>}
        </span>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cream/15 text-cream-2 transition-colors group-hover:border-cream/40 group-hover:text-cream">
          <ChevronDown size={18} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
            <div className="pb-10 pt-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Labelled({ label, dot, children }: { label: string; dot?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-[13px] text-cream-3">
        {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} />}
        {label}
      </p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export function ReportView({ report, changedFrom, initialMarket }: { report: Report; changedFrom?: Verdict; initialMarket?: string }) {
  const [tab, setTab] = useState(() => Math.max(0, report.markets.findIndex((m) => m.market === initialMarket)));
  const [testIdx, setTestIdx] = useState(0);
  const mr: MarketReport | undefined = report.markets[tab];
  const worst = mr ? [...mr.modules].sort((x, y) => RISK_SCORE[y.riskLevel] - RISK_SCORE[x.riskLevel])[0] : undefined;
  const [lens, setLens] = useState<ModuleId | null>(worst?.moduleId ?? null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [adoptOpen, setAdoptOpen] = useState<string | null>(null);
  const reduce = !!useReducedMotion();
  if (!mr) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-24 text-center">
        <h1 className="font-head text-[40px] font-bold tracking-[-0.035em]">No market finished</h1>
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
  const firstUrl = new Map<string, string>();
  for (const e of mr.evidence) for (const x of e.sources) if (!firstUrl.has(domain(x.url))) firstUrl.set(domain(x.url), x.url);
  const domains = Object.entries(
    mr.evidence.flatMap((e) => e.sources.map((x) => domain(x.url))).reduce<Record<string, number>>((acc, d) => ((acc[d] = (acc[d] ?? 0) + 1), acc), {}),
  )
    .map(([d, count]) => ({ domain: d, count, href: firstUrl.get(d) ?? "" }))
    .sort((x, y) => y.count - x.count);
  const spendTotal = v.mondayPlan.map((a) => a.spend.match(/[\d,.]+/)?.[0]).filter(Boolean).map((x) => Number(x!.replace(/,/g, ""))).reduce((x, y) => x + y, 0);
  const weekSpend = spendTotal > 0 ? `About ${testTotal.currency} ${spendTotal.toLocaleString("en")} to spend this week` : "No spend this week";

  const ranked = [...LENS_ORDER].sort((x, y) => {
    const a = mr.modules.find((m) => m.moduleId === x);
    const b = mr.modules.find((m) => m.moduleId === y);
    return (b ? RISK_SCORE[b.riskLevel] : -1) - (a ? RISK_SCORE[a.riskLevel] : -1);
  });
  const sourcedCount = mr.evidence.filter((e) => e.sources.length > 0).length;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-28 pt-4 sm:px-8 lg:px-12">
      {report.markets.length > 1 && (
        <div role="tablist" aria-label="Markets" className="mb-6 inline-flex gap-1 rounded-btn border border-cream/10 p-1 print:hidden">
          {report.markets.map((m, i) => (
            <button
              key={m.market}
              role="tab"
              aria-selected={tab === i}
              onClick={() => setTab(i)}
              className={`rounded-tag px-4 py-2 text-[14px] font-medium transition-colors ${tab === i ? "bg-cream text-navy" : "text-cream-2 hover:text-cream"}`}
            >
              {m.market}
            </button>
          ))}
        </div>
      )}

      {/* Layer 1: the conclusion, first thing on the page */}
      <VerdictHead
        key={mr.market}
        company={report.profile.company.name || "Your business"}
        market={mr.market}
        verdict={v.verdict}
        oneLiner={v.oneLiner}
        confidence={v.confidence}
        final={final}
        changedFrom={changedFrom && changedFrom !== v.verdict && (!initialMarket || initialMarket === mr.market) ? changedFrom : undefined}
        checksHref={`/runs/${report.runId}/checks?market=${encodeURIComponent(mr.market)}`}
        proof={{ total: mr.evidence.length, sourced: sourcedCount, domains: domains.slice(0, 3) }}
        reduce={reduce}
      />
      {report.mode === "recorded" && <p className="mt-4 text-[13px] text-cream-3">Recorded demo run, replayed at no cost.</p>}

      {/* Risk map */}
      <Section title="Where it could break" note="Six areas, worst first. Pick one to see the fix.">
        <div className="grid items-start gap-12 lg:grid-cols-[380px_1fr]">
          <div className="lg:sticky lg:top-24">
            <Radar
              axes={LENS_ORDER.map((id) => {
                const m = mr.modules.find((x) => x.moduleId === id);
                return { id, label: SHORT[id], value: m ? RISK_SCORE[m.riskLevel] : null, color: m ? RISK_COLOR[m.riskLevel] : undefined };
              })}
              selected={lens}
              onSelect={(id) => setLens(id as ModuleId)}
            />
          </div>
          <div>
            <ul className="border-t border-cream/10">
              {ranked.map((id) => {
                const m = mr.modules.find((x) => x.moduleId === id);
                const b = mr.blocked.find((x) => x.moduleId === id);
                const on = lens === id;
                return (
                  <li key={id} className="border-b border-cream/10">
                    <button type="button" onClick={() => setLens(id)} aria-pressed={on} className="group grid w-full grid-cols-[92px_1fr_auto] items-center gap-4 py-3.5 text-left">
                      {m ? <Meter value={RISK_SCORE[m.riskLevel]} max={4} color={RISK_COLOR[m.riskLevel]} /> : <span className="text-[13px] text-cream-3">{b ? "Skipped" : "No data"}</span>}
                      <span className={`text-[16px] transition-colors ${on ? "font-semibold text-cream" : "text-cream-2 group-hover:text-cream"}`}>{MODULE_LABELS[id].label}</span>
                      <span className="text-[13px] text-cream-3">{m ? (m.riskLevel === "none" ? "None" : RISK_LABELS[m.riskLevel as Risk].label) : ""}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <AnimatePresence mode="wait">
              {lensData && (
                <motion.div key={lensData.moduleId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="mt-8 rounded-card bg-navy-2 p-6 sm:p-8">
                  <p className="flex items-center gap-2 text-[13px] text-cream-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: RISK_COLOR[lensData.riskLevel] }} />
                    {MODULE_LABELS[lensData.moduleId].label}
                    <span className="text-cream-3">
                      · {lensData.riskLevel === "none" ? "no risk found" : `${RISK_LABELS[lensData.riskLevel as Risk].label.toLowerCase()} risk`}
                      {lensData.status === "limited" && ", limited input"}
                    </span>
                  </p>
                  <p className="mt-3 text-[19px] font-medium leading-snug text-cream">{lensData.headline}</p>
                  <div className="mt-6 grid gap-6 sm:grid-cols-2">
                    {lensData.fixes[0] && (
                      <Labelled label="The fix">
                        <Clamp text={lensData.fixes[0].action} lines={4} />
                      </Labelled>
                    )}
                    <Labelled label="Early warning">
                      <Clamp text={lensData.earlyWarningSignal} lines={4} />
                    </Labelled>
                  </div>
                  {lensData.riskLevel !== "none" && (
                    <MistakeCost
                      runId={report.runId}
                      market={mr.market}
                      moduleId={lensData.moduleId}
                      riskLevel={lensData.riskLevel}
                      currency={report.profile.scale.launchBudget?.currency ?? testTotal.currency}
                      budget={report.profile.scale.launchBudget?.amount ?? null}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </Section>

      {/* The path */}
      <Section title="How far to go, and when">
        <GatePath now={v.maxCommitmentNow} tests={`${v.riskyAssumptions.length} cheap tests, about ${maxDays} days, ${money(testTotal)} in total`} gate={v.nextGate} />
      </Section>

      {/* Tests */}
      {v.riskyAssumptions.length > 0 && (
        <Section title="Test these first" note={`${v.riskyAssumptions.length} tests, ${money(testTotal)} in total. Pick one for the details.`}>
          <TestTimeline
            tests={v.riskyAssumptions.map((r) => ({ id: r.test.name, name: r.test.name, days: r.test.durationDays, cost: money(r.test.costEstimate), color: RISK_COLOR[r.severity], type: `${PROTOTYPE_LABELS[r.test.prototypeType].label}, ${r.severity} risk` }))}
            selected={testIdx}
            onSelect={setTestIdx}
          />
          <AnimatePresence mode="wait">
            {sel && (
              <motion.div key={sel.test.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="mt-8 rounded-card bg-navy-2 p-6 sm:p-8">
                <p className="text-[13px] text-cream-3">
                  The assumption it tests · <span className={sel.evidenceState === "confirmed_risk" ? "text-coral" : "text-cream-2"}>{sel.evidenceState === "confirmed_risk" ? "evidence says no" : "unproven"}</span>
                </p>
                <p className="mt-2 max-w-[860px] text-[19px] font-medium leading-snug text-cream">{sel.assumption}</p>
                <div className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-3">
                  <Labelled label="What to do">
                    <Clamp text={sel.test.description} lines={4} className="text-[15px] leading-relaxed text-cream" />
                  </Labelled>
                  <Labelled label="Success looks like" dot="#6fff00">
                    <Clamp text={sel.test.successMetric} lines={4} className="text-[15px] leading-relaxed text-cream" />
                  </Labelled>
                  <Labelled label="Stop if" dot="#ff5d73">
                    <Clamp text={sel.test.killCriterion} lines={4} className="text-[15px] leading-relaxed text-cream" />
                  </Labelled>
                </div>
                <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)} className="mt-8 flex items-center gap-2 text-[14px] font-medium text-cream-2 transition-colors hover:text-cream">
                  {moreOpen ? "Hide the details" : "Where, yardstick and adoption"}
                  <ChevronDown size={16} className={`transition-transform duration-300 ${moreOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {moreOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
                      <div className="mt-6 grid gap-x-10 gap-y-6 border-t border-cream/10 pt-6 md:grid-cols-3">
                        <Labelled label="Where and with whom">
                          <Clamp text={sel.test.sampleAndLocation} />
                        </Labelled>
                        {sel.test.localBenchmark && (
                          <Labelled label="Local yardstick">
                            <Clamp text={sel.test.localBenchmark} />
                          </Labelled>
                        )}
                        {sel.test.genZSignal && (
                          <Labelled label="Read young customers online">
                            <Clamp text={sel.test.genZSignal} />
                          </Labelled>
                        )}
                        <Labelled label="It decides">
                          <Clamp text={sel.test.decisionItInforms} />
                        </Labelled>
                        {rogers[sel.rogersAttribute] && (
                          <Labelled label={ROGERS_LABELS[sel.rogersAttribute].label}>
                            <div className="mb-2 flex items-center gap-3">
                              <Meter value={rogers[sel.rogersAttribute].score} color={scoreColor(rogers[sel.rogersAttribute].score)} />
                              <span className="text-[13px] tabular-nums text-cream-3">{rogers[sel.rogersAttribute].score} of 5</span>
                            </div>
                            <Clamp text={rogers[sel.rogersAttribute].rationale} />
                          </Labelled>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </Section>
      )}

      {v.verdict === "kill" && v.killReasons.length > 0 && (
        <Section title={v.killScope === "this_market" ? "Why not this market" : "Why not this plan"}>
          <ol className="border-t border-cream/10">
            {v.killReasons.map((k, i) => (
              <li key={k} className="grid grid-cols-[40px_1fr] gap-4 border-b border-cream/10 py-5">
                <span className="text-[15px] font-semibold tabular-nums text-coral">{i + 1}</span>
                <Clamp text={k} className="max-w-[760px] text-[16px] leading-relaxed text-cream" />
              </li>
            ))}
          </ol>
        </Section>
      )}

      {/* This week */}
      {v.mondayPlan.length > 0 && (
        <Section title="Your first week" note={`${v.mondayPlan.length} actions. ${weekSpend}.`}>
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              <WeekStrip items={v.mondayPlan.map((a) => ({ action: a.action, owner: a.owner, day: a.dueInDays, spend: a.spend }))} />
            </div>
          </div>
        </Section>
      )}

      {v.adaptations.length > 0 && (
        <Section title="What to change">
          <ol className="grid gap-x-12 md:grid-cols-2">
            {v.adaptations.map((a, i) => (
              <li key={a.change} className="grid grid-cols-[32px_1fr] gap-3 border-t border-cream/10 py-6">
                <span className="pt-0.5 text-[14px] font-semibold tabular-nums text-cream-3">{i + 1}</span>
                <div>
                  <p className="text-[13px] text-cream-3">{INNOVATION_LABELS[a.innovationType].label}</p>
                  <p className="mt-1 text-[17px] font-medium leading-snug text-cream">{a.change}</p>
                  <div className="mt-2">
                    <Clamp text={a.why} lines={2} limit={120} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {/* Adoption and evidence */}
      <section id="evidence" className="mt-24 grid scroll-mt-24 border-t border-cream/10 lg:grid-cols-2">
        <div className="pt-10 lg:pr-12">
          <h2 className="font-head text-[36px] font-bold leading-[1] tracking-[-0.035em] sm:text-[48px]">Will people here adopt it?</h2>
          <ul className="mt-10 border-t border-cream/10">
            {Object.entries(ROGERS_LABELS).map(([k, l]) => {
              const sc = rogers[k];
              if (!sc) return null;
              const on = adoptOpen === k;
              return (
                <li key={k} className="border-b border-cream/10">
                  <button type="button" aria-expanded={on} onClick={() => setAdoptOpen(on ? null : k)} className="group grid w-full grid-cols-[1fr_auto] items-center gap-4 py-3.5 text-left">
                    <span>
                      <span className="block text-[16px] font-medium text-cream">{l.label}</span>
                      <span className="block text-[13px] text-cream-3">{l.explainer}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <Meter value={sc.score} color={scoreColor(sc.score)} />
                      <ChevronDown size={14} className={`text-cream-3 transition-transform duration-300 group-hover:text-cream ${on ? "rotate-180" : ""}`} />
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden pr-10 text-[14px] leading-relaxed text-cream-2">
                        <span className="block pb-4">{sc.rationale}</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="mt-16 border-cream/10 pt-10 lg:mt-0 lg:border-l lg:pl-12">
          <h2 className="font-head text-[36px] font-bold leading-[1] tracking-[-0.035em] sm:text-[48px]">What it rests on</h2>
          <p className="mt-3 text-[15px] text-cream-2">
            {mr.evidence.length} findings, {sourcedCount} with a source you can open.
          </p>
          <div className="mt-10">
            <SourceRing sourced={sourcedCount} total={mr.evidence.length} domains={domains} />
          </div>
        </div>
      </section>

      {/* Layer 2 and 3 */}
      <div className="mt-24 border-t border-cream/10">
        <Disclosure title="What the critic challenged" sub="A second pass that argues against the first">
          <div className="space-y-10">
            {v.critique.founderBeliefChallenge && (
              <div className="max-w-[820px]">
                <p className="text-[13px] text-cream-3">A challenge to your assumptions</p>
                <p className="mt-2 text-[19px] font-medium leading-snug text-cream">{v.critique.founderBeliefChallenge}</p>
              </div>
            )}
            <div className="grid gap-10 md:grid-cols-2">
              {v.critique.missed.length > 0 && <CritiqueList label="What the first pass missed" items={v.critique.missed} />}
              {v.critique.overstated.length > 0 && <CritiqueList label="Weaker than it looks" items={v.critique.overstated} />}
            </div>
          </div>
        </Disclosure>

        <Disclosure title="All the evidence" sub={`${mr.evidence.length} findings, grouped by topic`}>
          <div className="space-y-10">
            {topics.map((t) => (
              <div key={t} className="grid gap-3 md:grid-cols-[220px_1fr] md:gap-10">
                <h3 className="text-[15px] font-semibold text-cream">{t}</h3>
                <ul className="border-t border-cream/10">
                  {mr.evidence
                    .filter((e) => e.topic === t)
                    .map((e) => (
                      <li key={e.id} id={`ev-${e.id}`} className="border-b border-cream/10 py-3 text-[14px] leading-relaxed text-cream-2">
                        {e.claim}{" "}
                        {e.sources.length ? (
                          e.sources.slice(0, 2).map((s) => (
                            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 text-[13px] text-sky hover:underline">
                              {domain(s.url)} <ExternalLink size={11} />
                            </a>
                          ))
                        ) : (
                          <span className="ml-1 text-[13px] text-cream-3">no source found</span>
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

      <div className="mt-12 flex flex-wrap items-center gap-4 print:hidden">
        <button type="button" onClick={() => window.print()} className="flex items-center gap-2 rounded-btn border border-cream/15 px-5 py-3 text-sm font-medium transition-colors hover:border-cream/40">
          <Printer size={16} /> Print or save as PDF
        </button>
        <Link
          href="/check?edit=1"
          onClick={() => saveEditInput({ profile: report.profile, provenance: report.provenance })}
          className="rounded-btn px-5 py-3 text-sm font-medium text-cream-2 transition-colors hover:text-cream"
        >
          Edit and re-run
        </Link>
        <span className="ml-auto text-[13px] text-cream-3">
          {new Date(report.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          {report.mode === "live" && ` · cost $${report.cost.usd.toFixed(2)}`}
        </span>
      </div>
    </div>
  );
}

const CONFIDENCE_STEPS = { low: 1, medium: 2, high: 3 } as const;

function VerdictHead({
  company,
  market,
  verdict,
  oneLiner,
  confidence,
  final,
  changedFrom,
  checksHref,
  proof,
  reduce,
}: {
  company: string;
  market: string;
  verdict: Verdict;
  oneLiner: string;
  confidence: keyof typeof CONFIDENCE_STEPS;
  final: boolean;
  changedFrom?: Verdict;
  checksHref: string;
  proof: { total: number; sourced: number; domains: { domain: string; count: number; href: string }[] };
  reduce: boolean;
}) {
  const hex = VERDICT_HEX[verdict];
  const enter = (delay: number) => ({ initial: reduce ? false : { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, ease, delay } });
  return (
    <header
      aria-labelledby="verdict-word"
      className="relative mt-2 overflow-hidden rounded-panel border lg:mt-6 border-cream/10 bg-navy-2/70 print:border-cream/30"
      style={{ backgroundImage: `radial-gradient(90% 70% at 0% 0%, ${hex}1f 0%, transparent 65%)` }}
    >
      <div className="grid lg:grid-cols-[1fr_320px]">
        <div className="grid grid-cols-[132px_1fr] items-center gap-x-2 px-5 pb-7 pt-5 [grid-template-areas:'orbis_meta''word_word''line_line''conf_conf'] sm:grid-cols-[148px_1fr] sm:px-10 sm:pb-10 sm:pt-8 lg:grid-cols-[200px_1fr] xl:grid-cols-[260px_1fr] lg:items-start lg:gap-x-6 lg:px-12 lg:pb-12 lg:pt-11 lg:[grid-template-areas:'meta_meta''orbis_word''orbis_line''orbis_conf']">
          {/* Orbis stands beside the verdict, as he does on the run screen */}
          <div className="relative -ml-2 -mt-2 h-[124px] [grid-area:orbis] sm:h-[150px] lg:-ml-4 lg:mt-2 lg:h-[280px] lg:self-start xl:-ml-6 xl:h-[340px] print:hidden">
            <Orbis mode="3d" className="absolute inset-0" />
          </div>

          <div className="flex min-w-0 flex-col items-start gap-2.5 [grid-area:meta] lg:flex-row lg:items-center lg:justify-between lg:gap-3">
            <p className="min-w-0 text-[14px] text-cream">
              {company} <span className="text-cream-3">in</span> {market}
            </p>
            <span className="inline-flex items-center gap-2 rounded-tag border border-cream/12 px-2.5 py-1 text-[13px] text-cream-2">
              <span className={`size-2 rounded-full ${final ? "" : "border border-dashed"}`} style={final ? { background: hex } : { borderColor: hex }} aria-hidden />
              {final ? "Final verdict" : "Draft verdict"}
            </span>
          </div>

          <motion.p
            id="verdict-word"
            {...enter(0)}
            className="mt-6 whitespace-nowrap font-head text-[clamp(60px,19vw,84px)] font-extrabold leading-[0.86] tracking-[-0.045em] [grid-area:word] sm:text-[104px] lg:mt-7 lg:text-[92px] xl:text-[112px]"
            style={{ color: hex, fontVariationSettings: '"opsz" 96, "wdth" 88' }}
          >
            {VERDICT_LABELS[verdict].label}
          </motion.p>

          <motion.h1 {...enter(0.08)} className="mt-5 max-w-[600px] text-balance text-[18px] font-medium leading-snug text-cream [grid-area:line] sm:mt-6 sm:text-[22px]">
            {oneLiner}
          </motion.h1>

          <div className="[grid-area:conf]">
            <div className="mt-6 flex items-center gap-3 text-[13px] text-cream-3 sm:mt-7">
              <span className="flex gap-1" aria-hidden>
                {[1, 2, 3].map((k) => (
                  <span key={k} className="h-3 w-1.5 rounded-[2px]" style={{ background: k <= CONFIDENCE_STEPS[confidence] ? hex : "rgb(239 244 255 / 0.14)" }} />
                ))}
              </span>
              <span className="text-cream-2">{confidence.charAt(0).toUpperCase() + confidence.slice(1)} confidence</span>
            </div>

            {changedFrom && (
              <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-cream">
                <span className="text-cream-3 line-through decoration-cream-3/60">{VERDICT_LABELS[changedFrom].label}</span>
                <ArrowRight size={16} className="text-cream-3" aria-label="changed to" />
                <span className="font-semibold" style={{ color: hex }}>
                  {VERDICT_LABELS[verdict].label}
                </span>
                <span className="text-cream-2">after your local answers</span>
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-cream/10 px-5 pb-6 pt-5 sm:px-10 sm:pb-8 sm:pt-7 lg:border-l lg:border-t-0 lg:px-8 lg:pb-10 lg:pt-11">
          <p className="mb-4 text-[13px] text-cream-3 lg:mb-5">Where it lands, from go to kill</p>
          <VerdictScale verdict={verdict} reduce={reduce} />
        </div>
      </div>

      <ProofStrip {...proof} />

      {!final && (
        <div className="flex flex-col gap-4 border-t border-cream/10 bg-navy/40 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-10 lg:px-12 print:hidden">
          <span className="flex items-start gap-4 sm:items-center">
            <span className="mt-1.5 flex shrink-0 gap-1.5 sm:mt-0" aria-hidden>
              {[0, 1, 2].map((k) => (
                <span key={k} className="size-2 rounded-full border border-cream-3" />
              ))}
            </span>
            <span className="text-[15px] leading-snug text-cream">
              Three questions for someone who knows {market} <span className="text-cream-2">turn this draft into a final verdict.</span>
            </span>
          </span>
          <Link href={checksHref} className="flex shrink-0 items-center justify-center gap-2 self-start rounded-btn btn-primary px-5 py-3 text-sm font-semibold sm:self-auto">
            Answer them <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </header>
  );
}

/** What Orbis found, in one line: how many findings, how many you can open, and where they come from. */
function ProofStrip({ total, sourced, domains }: { total: number; sourced: number; domains: { domain: string; count: number; href: string }[] }) {
  const summary =
    total === 0 ? "Orbis collected no findings for this market." : sourced === 0 ? `None of the ${total} findings has a source you can open.` : `${sourced} of ${total} findings have a source you can open.`;
  return (
    <div className="grid gap-3 border-t border-cream/10 px-5 py-4 sm:px-10 lg:grid-cols-[200px_1fr] xl:grid-cols-[260px_1fr] lg:items-baseline lg:gap-x-6 lg:px-12 lg:py-5">
      <p className="text-[14px] text-cream-3">What Orbis found</p>
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-6 lg:gap-y-2">
        <p className={`text-[14px] leading-snug ${sourced === 0 && total > 0 ? "text-amber" : "text-cream"}`}>{summary}</p>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          {domains.map((d) => (
            <a key={d.domain} href={d.href} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1.5 text-cream-2 underline decoration-cream/20 underline-offset-4 transition-colors hover:text-cream hover:decoration-cream/60">
              <span className="max-w-[240px] truncate">{d.domain}</span>
              <ExternalLink size={11} className="shrink-0 text-cream-3" aria-hidden />
            </a>
          ))}
          {total > 0 && (
            <a href="#evidence" className="inline-flex shrink-0 items-center gap-1 font-medium text-cream transition-colors hover:text-sky print:hidden">
              {sourced === 0 ? "See the findings" : "All the evidence"} <ArrowRight size={13} aria-hidden />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function scoreColor(score: number) {
  return score <= 2 ? "#ff5d73" : score === 3 ? "#ffb547" : "#6fff00";
}

function CritiqueList({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="text-[13px] text-cream-3">{label}</p>
      <ul className="mt-3 border-t border-cream/10">
        {items.map((x) => (
          <li key={x} className="border-b border-cream/10 py-3">
            <Clamp text={x} />
          </li>
        ))}
      </ul>
    </div>
  );
}
