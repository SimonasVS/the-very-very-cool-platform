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

type Kind = "text" | "area" | "number" | "money" | "entryMode" | "mustStaySame" | "form" | "markets" | "choice" | "multi";
type Def = { path: string; label: string; kind: Kind; hint?: string; placeholder?: string; unit?: string; suffix?: string; options?: string[] };
type Step = { id: string; question: string; why: string; fields: Def[]; required: boolean };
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

const HARD_STEPS: Record<string, Omit<Step, "id" | "required">> = {
  "product.description": { question: "What do you sell?", why: "A sentence or two is enough.", fields: [{ path: "product.description", label: "Your product", kind: "area" }] },
  targetMarkets: { question: "Where do you want to launch?", why: "Up to three countries. Orbis compares them side by side.", fields: [{ path: "targetMarkets", label: "Countries", kind: "markets" }] },
  "pricing.homePrice": {
    question: "What do you charge?",
    why: "Your price at home, or the price you plan to charge there. One is enough.",
    fields: [
      { path: "pricing.homePrice", label: "Price at home", kind: "money", unit: "per cup, per box…" },
      { path: "pricing.plannedLocalPrice", label: "Or the planned local price", kind: "money", unit: "per cup, per box…" },
    ],
  },
  scale: {
    question: "How big is the first step?",
    why: "Locations, or a launch budget. Orbis sizes the tests to it.",
    fields: [
      { path: "scale.plannedLocations", label: "Planned locations", kind: "number" },
      { path: "scale.launchBudget", label: "Or a launch budget", kind: "money", unit: "total" },
    ],
  },
  "entry.mode": { question: "How do you plan to enter?", why: "It decides who carries the risk and which tests make sense.", fields: [{ path: "entry.mode", label: "Entry mode", kind: "entryMode" }] },
};

function followUpDef(f: FollowUp): Def {
  const base = { path: f.fieldPath, label: "Your answer" };
  if (f.fieldPath === "entry.mode") return { ...base, kind: "entryMode" };
  if (f.fieldPath === "entry.mustStaySame") return { ...base, kind: "mustStaySame" };
  if (f.fieldPath === "product.form") return { ...base, kind: "form" };
  switch (f.inputType) {
    case "single_choice":
      return { ...base, kind: "choice", options: f.options };
    case "multi_choice":
      return { ...base, kind: "multi", options: f.options };
    case "money":
      return { ...base, kind: "money", unit: "total" };
    case "number":
      return { ...base, kind: "number" };
    default:
      return { ...base, kind: "area", placeholder: "A sentence is enough" };
  }
}

function buildSteps(r: IntakeResult): Step[] {
  const g = evaluateGate(r.profile, r.provenance);
  const fu = new Map(r.followUps.map((f) => [f.fieldPath, f]));
  const steps: Step[] = g.missingHardMinimumFields.map((key) => {
    const f = fu.get(jumpTarget(key));
    if (f) fu.delete(f.fieldPath);
    const h = HARD_STEPS[key] ?? { question: NEED_NAME[key] ?? key, why: "", fields: [{ path: jumpTarget(key), label: NEED_NAME[key] ?? key, kind: "text" as Kind }] };
    return { id: key, required: true, question: f?.question ?? h.question, why: f?.why ?? h.why, fields: h.fields };
  });
  for (const f of fu.values()) {
    const v = getPath(r.profile, f.fieldPath);
    if (isEmpty(v) || r.provenance[f.fieldPath] === "inferred") steps.push({ id: f.fieldPath, required: false, question: f.question, why: f.why, fields: [followUpDef(f)] });
  }
  return steps;
}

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
  const [steps, setSteps] = useState<Step[]>([]);
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const [editing, setEditing] = useState<{ title: string; fields: Def[] } | null>(null);

  useEffect(() => {
    const apply = (r: IntakeResult, sample: boolean) => {
      setProfile(r.profile);
      setProv(r.provenance);
      setFollowUps(r.followUps);
      setSkipped(r.skippedFiles);
      setSteps(buildSteps(r));
      setAt(0);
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
      case "choice":
        return <Chips options={d.options ?? []} value={(v as string) ?? null} onChange={(x) => set(d.path, x)} labels={{}} />;
      case "multi":
        return <MultiChips options={d.options ?? []} value={(v as string[]) ?? []} onChange={(x) => set(d.path, x)} labels={{}} />;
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
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code" className="flex-1 rounded-btn border border-cream/15 bg-navy/60 px-4 py-2.5 text-sm focus:border-neon/60 focus:outline-none" />
                  <button className="rounded-btn btn-primary px-5 text-sm font-semibold text-navy">Continue</button>
                </form>
              )}
              <div className="mt-8 flex flex-wrap gap-3 text-sm">
                <Link href="/" className="flex items-center gap-2 rounded-btn border border-cream/20 px-4 py-2.5 transition-colors hover:border-cream/50">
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

  const inStep = at < steps.length;
  const step = steps[at];
  const stepDone = (st: Step) => st.fields.some((d) => !isEmpty(getPath(profile, d.path)) && prov[d.path] !== "inferred" && sourceOf(d.path) !== "inferred");
  const go = (n: number) => {
    setDir(n > at ? 1 : -1);
    setAt(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => {
    if (step) step.fields.forEach((d) => !isEmpty(getPath(profile, d.path)) && confirm(d.path));
    go(at + 1);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-28 pt-2 sm:px-8 lg:px-12">
      {load.sample && <p className="mb-4 inline-flex rounded-btn border border-sky/40 px-3 py-1 text-xs text-sky">Sample business, nothing was sent to the AI</p>}

      {/* Step rail */}
      {steps.length > 0 && (
        <nav aria-label="Progress" className="mb-10 flex items-center gap-2">
          {steps.map((st, i) => (
            <button
              key={st.id}
              type="button"
              disabled={i > at}
              onClick={() => go(i)}
              aria-current={i === at ? "step" : undefined}
              aria-label={`Question ${i + 1}`}
              className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i < at ? "bg-cream/60" : i === at ? "bg-neon" : "bg-cream/10"}`}
            />
          ))}
          <button
            type="button"
            disabled={at < steps.length && steps.slice(at).some((st) => st.required && !stepDone(st))}
            onClick={() => go(steps.length)}
            aria-current={!inStep ? "step" : undefined}
            className={`ml-2 shrink-0 text-[12px] transition-colors disabled:cursor-default ${!inStep ? "text-cream" : "text-cream-3 hover:text-cream"}`}
          >
            Review
          </button>
        </nav>
      )}

      <AnimatePresence mode="wait" custom={dir}>
        {inStep ? (
          <motion.form
            key={step.id}
            custom={dir}
            initial={{ opacity: 0, x: dir * 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -60 }}
            transition={{ duration: 0.45, ease }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!step.required || step.fields.some((d) => !isEmpty(getPath(profile, d.path)))) next();
            }}
            className="mx-auto grid min-h-[calc(100dvh-260px)] max-w-[1000px] items-center gap-10 lg:grid-cols-[280px_1fr]"
          >
            <div className="relative mx-auto h-[220px] w-[200px] lg:h-[340px] lg:w-[280px]">
              <Orbis className="absolute inset-0" />
            </div>
            <div>
              <p className="text-[12px] text-cream/45">
                Question {at + 1} of {steps.length}
                {step.required ? <span className="text-amber"> · needed to run</span> : <span> · optional, makes the answer sharper</span>}
              </p>
              <h1 className="mt-3 max-w-[640px] font-display text-[32px] leading-[1.08] sm:text-[40px]">{step.question}</h1>
              {step.why && <p className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-cream/55">{step.why}</p>}
              {step.fields.some((d) => sourceOf(d.path) === "inferred") && (
                <p className="mt-4 text-[13px] text-amber">Orbis filled in a guess below. Change it, or continue if it is right.</p>
              )}
              <div className="mt-7 space-y-6">
                {step.fields.map((d) => (
                  <div key={d.path}>
                    {step.fields.length > 1 && <p className="mb-2 text-[13px] text-cream/70">{d.label}</p>}
                    {input(d)}
                  </div>
                ))}
              </div>
              <div className="mt-9 flex items-center gap-4">
                {at > 0 && (
                  <button type="button" onClick={() => go(at - 1)} className="flex rounded-btn border border-cream/12 px-4 py-3.5 items-center gap-1.5 text-[14px] text-cream/45 transition-colors hover:text-cream">
                    <ArrowLeft size={15} /> Back
                  </button>
                )}
                <button
                  type="submit"
                  disabled={step.required && !step.fields.some((d) => !isEmpty(getPath(profile, d.path)))}
                  className="group flex items-center gap-2 rounded-btn btn-primary px-7 py-3.5 text-[15px] font-semibold text-navy transition-colors hover: disabled:cursor-not-allowed disabled:bg-cream/12 disabled:text-cream/40"
                >
                  {step.fields.some((d) => sourceOf(d.path) === "inferred") ? "Yes, continue" : "Continue"}
                  <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
                </button>
                {!step.required && (
                  <button type="button" onClick={() => go(at + 1)} className="text-[14px] text-cream/55 transition-colors hover:text-cream">
                    Skip
                  </button>
                )}
              </div>
            </div>
          </motion.form>
        ) : (
          <motion.div key="review" initial={{ opacity: 0, x: dir * 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.45, ease }}>
            <Review />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit drawer */}
      <AnimatePresence>
        {editing && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-navy/70 backdrop-blur-sm" onClick={() => setEditing(null)} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={editing.title}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.5, ease }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col border-l border-cream/10 bg-navy-2"
            >
              <div className="flex items-center justify-between border-b border-cream/10 px-7 py-5">
                <h2 className="font-display text-2xl">{editing.title}</h2>
                <button type="button" onClick={() => setEditing(null)} className="rounded-btn btn-primary px-5 py-2 text-sm font-semibold text-navy">
                  Done
                </button>
              </div>
              <div className="flex-1 space-y-7 overflow-y-auto px-7 py-7">
                {editing.fields.map((d) => (
                  <Field key={d.path} path={d.path} label={d.label} hint={d.hint} source={sourceOf(d.path)} missing={hardMissing.has(d.path)} onConfirm={() => confirm(d.path)}>
                    {input(d)}
                  </Field>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );

  function Review() {
    const sharpen = gate.modules
      .filter((m) => m.status !== "full" && m.missingFields[0])
      .map((m) => ({ moduleId: m.moduleId, path: jumpTarget(m.missingFields[0]), line: m.limitations[0] }))
      .filter((x, i, a) => a.findIndex((y) => y.path === x.path) === i)
      .slice(0, 3);
    const defFor = (path: string): Def => SECTIONS.flatMap((s) => s.fields).find((d) => d.path === path) ?? { path, label: path, kind: "text" };
    return (
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        <div>
          <h1 className="font-display text-[40px] leading-[1] sm:text-[56px]">Here is what Orbis understood</h1>
          <p className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-cream/60">Check it reads right. Tap any part to change it. Nothing here uses the AI; only the run does.</p>
          <ul className="mt-8 divide-y divide-cream/8 overflow-hidden rounded-panel border border-cream/10 bg-navy-2/60">
            {SECTIONS.map((s) => {
              const filled = s.fields.filter((d) => !isEmpty(getPath(profile, d.path)));
              const guess = s.fields.some((d) => sourceOf(d.path) === "inferred");
              const needs = s.fields.some((d) => hardMissing.has(d.path));
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => setEditing({ title: s.title, fields: s.fields })} className="group grid w-full gap-1 px-6 py-5 text-left transition-colors hover:bg-white/[0.03] sm:grid-cols-[200px_1fr_auto] sm:gap-6">
                    <span className="text-[14px] font-medium text-cream">{s.title}</span>
                    <span className="min-w-0 text-[14px] leading-relaxed text-cream/75">
                      {filled.length === 0 ? <span className="text-cream/35">Not added</span> : filled.map((d) => <span key={d.path} className="block">{summary(d)}</span>)}
                    </span>
                    <span className="flex items-center gap-3 text-[12px]">
                      {needs ? <span className="text-amber">Needed</span> : guess ? <span className="text-amber">Check our guess</span> : null}
                      <span className="text-cream-3 transition-colors group-hover:text-cream">Edit</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {sharpen.length > 0 && (
            <div className="mt-10">
              <h2 className="font-display text-2xl">Make the answer sharper</h2>
              <p className="mt-1 text-[13px] text-cream/50">Optional. Each one unlocks more of the analysis.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {sharpen.map((x) => (
                  <button
                    key={x.path}
                    type="button"
                    onClick={() => setEditing({ title: defFor(x.path).label, fields: [defFor(x.path)] })}
                    className="rounded-card border border-cream/10 bg-navy-2/50 p-4 text-left transition-colors hover:border-neon/50"
                  >
                    <span className="block text-[11px] text-cream/45">{MODULE_LABELS[x.moduleId].label}</span>
                    <span className="mt-1 block text-[14px] leading-snug">{x.line}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-panel border border-cream/10 bg-navy-2/80 p-6 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.8)]">
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-20 shrink-0">
                <Orbis className="absolute inset-0" />
              </div>
              <div>
                <p className="text-[12px] text-cream/50">{PLANS[plan].name}</p>
                <p className="font-display text-2xl leading-tight">{gate.canRun ? "Ready to run" : "Almost ready"}</p>
              </div>
            </div>
            <ul className="mt-5 space-y-2.5">
              {gate.modules.map((m) => (
                <li key={m.moduleId} className="flex items-center gap-3 text-[14px]">
                  {m.status === "full" ? <CircleCheck size={17} className="text-neon" /> : m.status === "limited" ? <CircleDashed size={17} className="text-amber" /> : <Lock size={17} className="text-cream/40" />}
                  <span className={m.status === "blocked" ? "text-cream/45" : ""}>{MODULE_LABELS[m.moduleId].label}</span>
                  <span className={`ml-auto text-[11px] ${m.status === "full" ? "text-neon/80" : m.status === "limited" ? "text-amber" : "text-cream/40"}`}>{m.status === "full" ? "Full" : m.status === "limited" ? "Limited" : "Locked"}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={run}
              disabled={!gate.canRun}
              className="group mt-6 flex w-full items-center justify-center gap-2 rounded-btn btn-primary px-6 py-4 text-[15px] font-semibold text-navy transition-colors hover: disabled:cursor-not-allowed disabled:bg-cream/12 disabled:text-cream/40"
            >
              Run the {PLANS[plan].name.toLowerCase()}
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
            </button>
            <p className="mt-3 text-[12px] leading-snug text-cream/50">
              {!gate.canRun ? (
                <span className="flex gap-2">
                  <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber" /> Still needed: {gate.missingHardMinimumFields.map((k) => NEED_NAME[k]?.toLowerCase() ?? k).join(", ")}.
                </span>
              ) : (
                "About 2 to 4 minutes per country. You can watch Orbis work."
              )}
            </p>
            {gate.modules.some((m) => m.status !== "full") && (
              <p className="mt-4 border-t border-cream/8 pt-4 text-[12px] leading-relaxed text-cream-3">
                Limited means Orbis can judge that part, with less to go on. Locked parts are skipped. Answers under &ldquo;Make the answer sharper&rdquo; raise them.
              </p>
            )}
          </div>
        </aside>
      </div>
    );
  }

  function summary(d: Def): string {
    const v = getPath(profile, d.path) as never;
    const money = (x: { amount: number; currency: string; unit: string }) => `${x.amount.toLocaleString("en")} ${x.currency}${x.unit ? ` ${x.unit}` : ""}`;
    const val = (() => {
      switch (d.kind) {
        case "money":
          return money(v);
        case "markets":
          return (v as { country: string; cities: string[] }[]).map((m) => (m.cities.length ? `${m.country} (${m.cities.join(", ")})` : m.country)).join(", ");
        case "entryMode":
          return OPTION_LABELS.entryMode[v] ?? v;
        case "form":
          return OPTION_LABELS.productForm[v] ?? v;
        case "mustStaySame":
          return (v as string[]).map((x) => OPTION_LABELS.mustStaySame[x] ?? x).join(", ");
        case "number":
          return `${v}${d.suffix ? ` ${d.suffix}` : ""}`;
        default:
          return String(v);
      }
    })();
    return `${d.label}: ${val}`;
  }
}

