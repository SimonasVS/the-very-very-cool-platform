"use client";
import { ArrowLeft, ArrowRight, ChevronDown, CircleCheck, CircleDashed, Lock, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, saveRunInput, setAccessCode, takePendingFiles } from "@/lib/client/session";
import { MODULE_LABELS, OPTION_LABELS } from "@/lib/domain/labels";
import { CompanyProfile, ENTRY_MODES, MUST_STAY_SAME, PRODUCT_FORMS, type Provenance, type ProvenanceMap } from "@/lib/domain/schema";
import { evaluateGate } from "@/lib/domain/sufficiency";
import { getPath, setPath } from "@/lib/paths";
import type { FollowUp, IntakeResult } from "@/lib/pipeline/intake";
import { SAMPLE_INTAKE } from "@/lib/sample-intake";
import { Orbis } from "../mascot/Orbis";
import { usePlan } from "../plan";
import { PLANS } from "../PlanSwitch";
import { Chips, Field, fieldId, MarketsInput, MoneyInput, MultiChips, NumberInput, TextInput } from "./fields";

const ease = [0.16, 1, 0.3, 1] as const;
const MAX_MARKETS = 3;

type Kind = "text" | "area" | "number" | "money" | "entryMode" | "mustStaySame" | "form" | "markets";
type Def = { path: string; label: string; kind: Kind; hint?: string; placeholder?: string; unit?: string; suffix?: string };
type Section = { id: string; title: string; blurb: string; fields: Def[] };

const SECTIONS: Section[] = [
  {
    id: "product",
    title: "Company and product",
    blurb: "What you sell, and why people buy it at home",
    fields: [
      { path: "company.name", label: "Company", kind: "text" },
      { path: "company.homeCountry", label: "Home country", kind: "text" },
      { path: "company.industry", label: "Industry", kind: "text" },
      { path: "product.description", label: "What the product is", kind: "area" },
      { path: "product.coreValue", label: "Why customers buy it at home", kind: "area", placeholder: "The habit or need it serves" },
      { path: "product.form", label: "Product type", kind: "form" },
    ],
  },
  { id: "where", title: "Where", blurb: "Up to three countries, compared side by side", fields: [{ path: "targetMarkets", label: "Target countries", kind: "markets" }] },
  {
    id: "numbers",
    title: "Numbers",
    blurb: "Prices, costs and how big the first step is",
    fields: [
      { path: "pricing.homePrice", label: "Price at home", kind: "money", unit: "per cup, per box…", hint: "Or give only your planned local price below." },
      { path: "pricing.plannedLocalPrice", label: "Planned local price", kind: "money", unit: "per cup, per box…" },
      { path: "pricing.unitCost", label: "Unit cost", kind: "money", unit: "per unit" },
      { path: "pricing.grossMarginPct", label: "Or your gross margin", kind: "number", suffix: "%" },
      { path: "scale.plannedLocations", label: "Planned locations", kind: "number", hint: "Or units in year 1, or a launch budget." },
      { path: "scale.plannedUnitsYear1", label: "Units in year 1", kind: "number" },
      { path: "scale.launchBudget", label: "Launch budget", kind: "money", unit: "total" },
      { path: "scale.timelineMonths", label: "Timeline", kind: "number", suffix: "months" },
    ],
  },
  {
    id: "entry",
    title: "How you plan to enter",
    blurb: "Who carries the risk, and what you will not change",
    fields: [
      { path: "entry.mode", label: "Entry mode", kind: "entryMode" },
      { path: "entry.mustStaySame", label: "What must stay the same", kind: "mustStaySame" },
    ],
  },
  {
    id: "decision",
    title: "Your decision",
    blurb: "Sizes the first commitment and the stop lines to your situation",
    fields: [
      { path: "decision.maxAffordableLoss", label: "The most you can afford to lose here", kind: "money", unit: "total" },
      { path: "decision.decideBy", label: "When you must decide", kind: "text", placeholder: "e.g. March 2027" },
      { path: "decision.successLooksLike", label: "What success looks like in year 1", kind: "text" },
      { path: "decision.knownCompetitors", label: "Competitors you know of", kind: "text" },
    ],
  },
  {
    id: "customers",
    title: "Customers and operations",
    blurb: "Who buys, how they use it, how it gets made",
    fields: [
      { path: "customers.homeSegment", label: "Who buys at home", kind: "text" },
      { path: "customers.homeUsageHabit", label: "How they use it at home", kind: "area" },
      { path: "customers.targetSegment", label: "Who you expect to buy there", kind: "text" },
      { path: "operations.supplyChain", label: "How you make and ship it", kind: "area" },
      { path: "whyItWillWork", label: "Why you think it will work there", kind: "area" },
    ],
  },
];

/** Gate keys that are groups jump to their first field. */
const JUMP: Record<string, string> = { "pricing.homePrice": "pricing.homePrice", scale: "scale.plannedLocations", targetMarkets: "targetMarkets" };
const jumpTarget = (key: string) => JUMP[key] ?? key;
/** Short names for the hard minimum, keyed by gate field. */
const NEED_NAME: Record<string, string> = {
  "product.description": "What the product is",
  targetMarkets: "A target country",
  "pricing.homePrice": "Your price",
  scale: "How big the first step is",
  "entry.mode": "How you plan to enter",
};
const sectionOf = (path: string) => SECTIONS.find((s) => s.fields.some((f) => f.path === path || path.startsWith(`${f.path}.`)))?.id;

function isEmpty(v: unknown) {
  return v === null || v === undefined || v === "" || (Array.isArray(v) && (v.length === 0 || v.every((m) => typeof m === "object" && m && !(m as { country?: string }).country)));
}

type Load = { state: "loading" } | { state: "error"; message: string; status?: number } | { state: "ready"; sample: boolean };

export function CheckFlow() {
  const params = useSearchParams();
  const router = useRouter();
  const { plan } = usePlan();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [profile, setProfile] = useState<CompanyProfile>(() => CompanyProfile.parse({}));
  const [prov, setProv] = useState<ProvenanceMap>({});
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [skipped, setSkipped] = useState<IntakeResult["skippedFiles"]>([]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const apply = (r: IntakeResult, sample: boolean) => {
      setProfile(r.profile);
      setProv(r.provenance);
      setFollowUps(r.followUps);
      setSkipped(r.skippedFiles);
      setLoad({ state: "ready", sample });
      const g = evaluateGate(r.profile, r.provenance);
      const needs = new Set([...g.missingHardMinimumFields.map(jumpTarget)].map(sectionOf).filter(Boolean) as string[]);
      setOpen(needs);
    };
    if (params.get("sample") === "1") return apply(SAMPLE_INTAKE, true);
    const pitch = sessionStorage.getItem("launchlab:pitch");
    if (!pitch) return setLoad({ state: "error", message: "Start by describing your business." });
    const body = new FormData();
    body.set("pitch", pitch);
    takePendingFiles().forEach((f) => body.append("files", f));
    let cancelled = false;
    setLoad({ state: "loading" });
    apiFetch("/api/intake", { method: "POST", body })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) return setLoad({ state: "error", message: json.error ?? "Orbis could not read that.", status: res.status });
        apply(json as IntakeResult, false);
      })
      .catch(() => !cancelled && setLoad({ state: "error", message: "Could not reach the server. Check your connection and try again." }));
    return () => {
      cancelled = true;
    };
  }, [params, attempt]);

  const gate = useMemo(() => evaluateGate(profile, prov), [profile, prov]);
  const hardMissing = new Set(gate.missingHardMinimumFields.map(jumpTarget));
  const full = gate.modules.filter((m) => m.status === "full").length;
  const limited = gate.modules.filter((m) => m.status === "limited").length;

  function set(path: string, value: unknown) {
    setProfile((p) => CompanyProfile.parse(setPath(p, path, value)));
    setProv((p) => ({ ...p, [path]: "user" }));
  }
  function confirm(path: string) {
    setProv((p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === path || k.startsWith(`${path}.`) ? "user" : v])) as ProvenanceMap);
  }
  function sourceOf(path: string): Provenance | undefined {
    const own = prov[path];
    if (own) return own;
    const kids = Object.entries(prov).filter(([k]) => k.startsWith(`${path}.`)).map(([, v]) => v);
    return kids.length ? (kids.every((v) => v === "inferred") ? "inferred" : kids.includes("file") ? "file" : "user") : undefined;
  }
  function jump(key: string) {
    const path = jumpTarget(key);
    const sec = sectionOf(path);
    if (sec) setOpen((o) => new Set(o).add(sec));
    setFlash(path);
    setTimeout(() => {
      const el = document.getElementById(fieldId(path));
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.querySelector<HTMLElement>("input,textarea,button")?.focus({ preventScroll: true });
    }, 60);
    setTimeout(() => setFlash(null), 1800);
  }
  function run() {
    if (!gate.canRun) return;
    saveRunInput({ profile, provenance: prov });
    router.push("/run");
  }

  function input(d: Def) {
    const v = getPath(profile, d.path);
    switch (d.kind) {
      case "text":
      case "area":
        return <TextInput area={d.kind === "area"} value={(v as string) ?? ""} onChange={(x) => set(d.path, x)} placeholder={d.placeholder} />;
      case "number":
        return <NumberInput value={(v as number | null) ?? null} onChange={(x) => set(d.path, x)} suffix={d.suffix} />;
      case "money":
        return <MoneyInput value={(v as never) ?? null} onChange={(x) => set(d.path, x)} unitPlaceholder={d.unit} />;
      case "entryMode":
        return <Chips options={ENTRY_MODES} value={(v as never) ?? null} onChange={(x) => set(d.path, x)} labels={OPTION_LABELS.entryMode} />;
      case "form":
        return <Chips options={PRODUCT_FORMS} value={(v as never) ?? null} onChange={(x) => set(d.path, x)} labels={OPTION_LABELS.productForm} />;
      case "mustStaySame":
        return <MultiChips options={MUST_STAY_SAME} value={(v as never[]) ?? []} onChange={(x) => set(d.path, x)} labels={OPTION_LABELS.mustStaySame} />;
      case "markets":
        return <MarketsInput value={(v as never[]) ?? []} onChange={(x) => set(d.path, x)} max={MAX_MARKETS} />;
    }
  }

  if (load.state !== "ready") {
    return (
      <div className="mx-auto grid min-h-[calc(100dvh-88px)] max-w-[1100px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_380px]">
        <div>
          {load.state === "loading" ? (
            <>
              <h1 className="font-display text-[48px] leading-[1] sm:text-[72px]">Reading your description</h1>
              <p className="mt-5 max-w-[460px] text-[15px] leading-relaxed text-cream/65">Orbis is pulling out what you sell, where, at what price and how you plan to enter. Files take a little longer.</p>
              <div className="mt-8 h-1 w-full max-w-[460px] overflow-hidden rounded-full bg-cream/10">
                <motion.div className="h-full w-1/3 rounded-full bg-neon" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} />
              </div>
            </>
          ) : (
            <>
              <h1 className="font-display text-[44px] leading-[1] sm:text-[64px]">{load.status === 401 ? "Enter the access code" : "That did not work"}</h1>
              <p className="mt-5 max-w-[480px] text-[15px] leading-relaxed text-cream/70">{load.message}</p>
              {load.status === 401 && (
                <form
                  className="mt-6 flex max-w-[420px] gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setAccessCode(code);
                    setAttempt((a) => a + 1);
                  }}
                >
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code" className="flex-1 rounded-full border border-cream/15 bg-navy/60 px-4 py-2.5 text-sm focus:border-neon/60 focus:outline-none" />
                  <button className="rounded-full bg-neon px-5 text-sm font-semibold text-navy">Continue</button>
                </form>
              )}
              <div className="mt-8 flex flex-wrap gap-3 text-sm">
                <Link href="/" className="flex items-center gap-2 rounded-full border border-cream/20 px-4 py-2.5 transition-colors hover:border-cream/50">
                  <ArrowLeft size={15} /> Back to the start
                </Link>
                <Link href="/check?sample=1" className="rounded-full px-4 py-2.5 text-cream/70 transition-colors hover:text-neon">
                  Try with a sample business
                </Link>
              </div>
            </>
          )}
        </div>
        <Orbis className="h-[420px] lg:h-[520px]" />
      </div>
    );
  }

  const openFollowUps = followUps.filter((f) => isEmpty(getPath(profile, f.fieldPath)) || prov[f.fieldPath] === "inferred");
  const needs = gate.missingHardMinimumFields.map((key) => {
    const has = !isEmpty(getPath(profile, jumpTarget(key)));
    return { key, name: NEED_NAME[key] ?? key, guess: has };
  });
  const followUpPaths = new Set(openFollowUps.map((f) => f.fieldPath));
  const requiredRows = needs.filter((n) => !followUpPaths.has(jumpTarget(n.key)));
  const todo = requiredRows.length + openFollowUps.length;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-5 pb-28 pt-6 sm:px-8 lg:px-12">
      {load.sample && (
        <p className="mb-6 inline-flex rounded-full border border-sky/40 px-3 py-1 text-xs text-sky">Sample business, nothing was sent to the AI</p>
      )}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }} className="font-display text-[44px] leading-[1] sm:text-[64px]">
            Here is what Orbis understood
          </motion.h1>
          <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-cream/65">
            Check the guesses, fill what is still needed, and run it when you are happy. Everything you change here is free; only the run uses the AI.
          </p>

          {skipped.length > 0 && (
            <div className="mt-6 rounded-card border border-coral/30 px-4 py-3 text-sm text-cream/75">
              {skipped.map((s) => (
                <p key={s.name}>
                  <span className="text-coral">Could not read {s.name}.</span> {s.reason}
                </p>
              ))}
            </div>
          )}

          {/* Still needed */}
          <section aria-labelledby="needed" className="mt-10">
            <h2 id="needed" className="flex items-baseline gap-3 font-display text-2xl">
              {todo > 0 ? "Still needed" : "Nothing missing"}
              {todo > 0 && <span className="font-sans text-sm text-amber">{todo}</span>}
            </h2>
            <div className="mt-4 space-y-3">
              {requiredRows.map((n) => (
                <button
                  key={n.key}
                  type="button"
                  onClick={() => jump(n.key)}
                  className="group flex w-full items-center justify-between gap-4 rounded-card border border-amber/30 bg-amber/[0.05] px-5 py-4 text-left transition-colors hover:border-amber/70"
                >
                  <span>
                    <span className="block text-[11px] text-amber">{n.guess ? "Required to run, confirm our guess" : "Required to run"}</span>
                    <span className="text-[15px]">{n.name}</span>
                  </span>
                  <ArrowRight size={16} className="text-amber transition-transform group-hover:translate-x-1" />
                </button>
              ))}
              <AnimatePresence initial={false}>
                {openFollowUps.map((f) => (
                  <motion.div
                    key={f.fieldPath}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
                    className="overflow-hidden rounded-card border border-cream/10 bg-navy-2/70 px-5 py-5"
                  >
                    {needs.some((n) => jumpTarget(n.key) === f.fieldPath) && <p className="mb-1 text-[11px] text-amber">Required to run</p>}
                    <p className="text-[15px] leading-snug">{f.question}</p>
                    <p className="mb-3 mt-1 text-[12px] text-cream/45">{f.why}</p>
                    <FollowUpInput f={f} value={getPath(profile, f.fieldPath)} onChange={(v) => set(f.fieldPath, v)} onConfirm={() => confirm(f.fieldPath)} inferred={prov[f.fieldPath] === "inferred"} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </section>

          {/* Profile */}
          <section aria-labelledby="profile" className="mt-14">
            <h2 id="profile" className="font-display text-2xl">Your business</h2>
            <div className="mt-4 space-y-3">
              {SECTIONS.map((s) => {
                const isOpen = open.has(s.id);
                const filledCount = s.fields.filter((f) => !isEmpty(getPath(profile, f.path))).length;
                const guesses = s.fields.filter((f) => sourceOf(f.path) === "inferred").length;
                const needs = s.fields.some((f) => hardMissing.has(f.path));
                return (
                  <div key={s.id} className={`rounded-panel border bg-navy-2/60 transition-colors ${needs ? "border-amber/35" : "border-cream/10"}`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen((o) => (o.has(s.id) ? (o.delete(s.id), new Set(o)) : new Set(o).add(s.id)))}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                    >
                      <span>
                        <span className="block font-display text-xl">{s.title}</span>
                        <span className="text-[13px] text-cream/50">{s.blurb}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-4 text-[12px]">
                        {guesses > 0 && <span className="text-amber">{guesses} to check</span>}
                        <span className="text-cream/45">
                          {filledCount} of {s.fields.length}
                        </span>
                        <ChevronDown size={18} className={`text-cream/50 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }} className="overflow-hidden">
                          <div className="grid gap-x-8 gap-y-7 border-t border-cream/8 px-6 pb-7 pt-6 md:grid-cols-2">
                            {s.fields.map((d) => (
                              <div key={d.path} className={d.kind === "area" || d.kind === "markets" || d.kind === "entryMode" || d.kind === "mustStaySame" || d.kind === "money" ? "md:col-span-2" : ""}>
                                <div className={flash === d.path ? "rounded-card ring-2 ring-neon/70 ring-offset-4 ring-offset-navy-2 transition-shadow" : ""}>
                                  <Field path={d.path} label={d.label} hint={d.hint} source={sourceOf(d.path)} missing={hardMissing.has(d.path)} onConfirm={() => confirm(d.path)}>
                                    {input(d)}
                                  </Field>
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Analysis checklist */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-panel border border-cream/10 bg-navy-2/80 p-6 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.8)]">
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-20 shrink-0">
                <Orbis className="absolute inset-0" />
              </div>
              <div>
                <p className="text-[12px] text-cream/50">{PLANS[plan].name}</p>
                <p className="font-display text-2xl leading-tight">
                  {full} of 6 full{limited > 0 ? `, ${limited} limited` : ""}
                </p>
              </div>
            </div>
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-cream/10">
              <motion.div className="h-full rounded-full bg-neon" animate={{ width: `${gate.strength}%` }} transition={{ duration: 0.6, ease }} />
            </div>
            <p className="mt-2 text-[11px] text-cream/40">{gate.strength}% of what the analysis can use</p>

            <ul className="mt-6 divide-y divide-cream/8">
              {gate.modules.map((m) => {
                const label = MODULE_LABELS[m.moduleId].label;
                return (
                  <li key={m.moduleId} className="py-3">
                    <button type="button" disabled={m.status === "full"} onClick={() => m.missingFields[0] && jump(m.missingFields[0])} className="flex w-full items-start gap-3 text-left disabled:cursor-default">
                      {m.status === "full" ? <CircleCheck size={18} className="mt-0.5 shrink-0 text-neon" /> : m.status === "limited" ? <CircleDashed size={18} className="mt-0.5 shrink-0 text-amber" /> : <Lock size={18} className="mt-0.5 shrink-0 text-cream/40" />}
                      <span className="min-w-0">
                        <span className="flex items-baseline gap-2 text-[14px]">
                          {label}
                          <span className={`text-[11px] ${m.status === "full" ? "text-neon/80" : m.status === "limited" ? "text-amber" : "text-cream/40"}`}>{m.status === "full" ? "Full" : m.status === "limited" ? "Limited" : "Locked"}</span>
                        </span>
                        {m.status !== "full" && <span className="mt-0.5 block text-[12px] leading-snug text-cream/50">{m.limitations[0]}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={run}
              disabled={!gate.canRun}
              className="group mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-neon px-6 py-4 text-[15px] font-semibold text-navy shadow-[0_0_30px_rgba(111,255,0,0.3)] transition-all hover:shadow-[0_0_44px_rgba(111,255,0,0.55)] disabled:cursor-not-allowed disabled:bg-cream/12 disabled:text-cream/40 disabled:shadow-none"
            >
              Run the {PLANS[plan].name.toLowerCase()}
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
            </button>
            {!gate.canRun ? (
              <p className="mt-3 flex gap-2 text-[12px] leading-snug text-cream/55">
                <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber" />
                <span>
                  To run it, add{" "}
                  {needs.map((n, i) => (
                    <span key={n.key}>
                      {i > 0 && (i === needs.length - 1 ? " and " : ", ")}
                      <button type="button" onClick={() => jump(n.key)} className="underline decoration-amber/60 underline-offset-2 hover:text-cream">
                        {n.name.toLowerCase()}{n.guess ? " (confirm our guess)" : ""}
                      </button>
                    </span>
                  ))}
                  .
                </span>
              </p>
            ) : limited > 0 ? (
              <p className="mt-3 text-[12px] leading-snug text-cream/50">
                {limited} {limited === 1 ? "part" : "parts"} will be limited. You can run it now, or fill the gaps first for a sharper answer.
              </p>
            ) : (
              <p className="mt-3 text-[12px] text-cream/50">Everything Orbis needs is here. About 2 to 4 minutes per country.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function FollowUpInput({ f, value, onChange, onConfirm, inferred }: { f: FollowUp; value: unknown; onChange: (v: unknown) => void; onConfirm: () => void; inferred: boolean }) {
  const labels = { ...OPTION_LABELS.entryMode, ...OPTION_LABELS.mustStaySame, ...OPTION_LABELS.productForm } as Record<string, string>;
  const body = (() => {
    switch (f.inputType) {
      case "single_choice":
        return <Chips options={f.options} value={(value as string) ?? null} onChange={onChange} labels={labels} />;
      case "multi_choice":
        return <MultiChips options={f.options} value={(value as string[]) ?? []} onChange={onChange} labels={labels} />;
      case "money":
        return <MoneyInput value={(value as never) ?? null} onChange={onChange} unitPlaceholder="total" />;
      case "number":
        return <NumberInput value={(value as number) ?? null} onChange={onChange} />;
      default:
        return <TextInput area value={(value as string) ?? ""} onChange={onChange} />;
    }
  })();
  return (
    <div>
      {body}
      {inferred && !!value && (
        <button type="button" onClick={onConfirm} className="mt-3 text-[12px] text-amber underline underline-offset-2 hover:text-cream">
          Yes, that is right
        </button>
      )}
    </div>
  );
}
