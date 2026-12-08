"use client";
import { ArrowLeft, ArrowRight, Lock, Pencil, Plus, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, clearPendingFiles, loadEditInput, peekPendingFiles, saveRunInput, setAccessCode } from "@/lib/client/session";
import { MODULE_LABELS, OPTION_LABELS } from "@/lib/domain/labels";
import { CompanyProfile, ENTRY_MODES, MUST_STAY_SAME, PRODUCT_FORMS, type Provenance, type ProvenanceMap } from "@/lib/domain/schema";
import { evaluateGate } from "@/lib/domain/sufficiency";
import { getPath, setPath } from "@/lib/paths";
import type { FollowUp, IntakeResult } from "@/lib/pipeline/intake";
import { SAMPLE_INTAKE } from "@/lib/sample-intake";
import { Orbis } from "../mascot/Orbis";
import { usePlan } from "../plan";
import { PLANS } from "../PlanSwitch";
import { Chips, fieldId, MarketsInput, MoneyInput, MultiChips, NumberInput, TextInput } from "./fields";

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
  const [skipped, setSkipped] = useState<IntakeResult["skippedFiles"]>([]);
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const [editingPath, setEditingPath] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<{ profile: CompanyProfile; prov: ProvenanceMap } | null>(null);

  useEffect(() => {
    const apply = (r: IntakeResult, sample: boolean) => {
      setProfile(r.profile);
      setProv(r.provenance);
      setSkipped(r.skippedFiles);
      setSteps(buildSteps(r));
      setAt(0);
      setLoad({ state: "ready", sample });
    };
    if (params.get("sample") === "1") return apply(SAMPLE_INTAKE, true);
    if (params.get("edit") === "1") {
      const saved = loadEditInput();
      if (saved) return apply({ profile: CompanyProfile.parse(saved.profile), provenance: saved.provenance, followUps: [], skippedFiles: [] }, false);
    }
    const pitch = sessionStorage.getItem("launchlab:pitch");
    if (!pitch) {
      queueMicrotask(() => setLoad({ state: "error", message: "Start by describing your business." }));
      return;
    }
    const body = new FormData();
    body.set("pitch", pitch);
    peekPendingFiles().forEach((f) => body.append("files", f));
    let cancelled = false;
    setLoad({ state: "loading" });
    apiFetch("/api/intake", { method: "POST", body })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) return setLoad({ state: "error", message: json.error ?? "Orbis could not read that.", status: res.status });
        clearPendingFiles();
        apply(json as IntakeResult, false);
      })
      .catch(() => !cancelled && setLoad({ state: "error", message: "Could not reach the server. Check your connection and try again." }));
    return () => {
      cancelled = true;
    };
  }, [params, attempt]);

  const gate = useMemo(() => evaluateGate(profile, prov), [profile, prov]);
  const hardMissing = new Set(gate.missingHardMinimumFields.map(jumpTarget));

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
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code" className="h-12 flex-1 rounded-btn border border-cream/10 bg-navy-2 px-4 text-[16px] placeholder:text-cream-3/70 transition-[border-color,box-shadow] hover:border-cream/20 focus:border-cream/45 focus:shadow-[0_0_0_3px_rgb(239_244_255/0.08)] focus:outline-none" />
                  <button className="h-12 rounded-btn btn-primary px-5 text-[15px] font-semibold text-navy">Continue</button>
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
      {load.sample && (
        <p className="mb-5 flex items-center gap-2 text-[13px] text-cream-2">
          <span className="h-1.5 w-1.5 rounded-full bg-sky" aria-hidden /> Sample business, nothing was sent to the AI
        </p>
      )}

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
            className={`ml-2 shrink-0 text-[13px] transition-colors disabled:cursor-default ${!inStep ? "font-medium text-cream" : "text-cream-3 hover:text-cream"}`}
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
              <Orbis mode="3d" className="absolute inset-0" />
            </div>
            <div>
              <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-cream-3">
                <span>
                  Question {at + 1} of {steps.length}
                </span>
                <span aria-hidden>·</span>
                {step.required ? <span className="text-amber">Needed to run</span> : <span>Optional, makes the answer sharper</span>}
              </p>
              <h1 className="mt-4 max-w-[640px] font-display text-[40px] leading-[1.04] sm:text-[52px]">{step.question}</h1>
              {step.why && <p className="mt-4 max-w-[540px] text-[16px] leading-relaxed text-cream-2">{step.why}</p>}
              {step.fields.some((d) => sourceOf(d.path) === "inferred") && (
                <p className="mt-5 flex items-center gap-2 text-[14px] text-amber">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber" aria-hidden /> Orbis filled in a guess below. Change it, or continue if it is right.
                </p>
              )}
              <div className="mt-8 max-w-[620px] space-y-7">
                {step.fields.map((d) => (
                  <div key={d.path}>
                    {step.fields.length > 1 && <p className="mb-2.5 text-[15px] font-medium text-cream">{d.label}</p>}
                    {input(d)}
                  </div>
                ))}
              </div>
              <div className="mt-10 flex items-center gap-3">
                {at > 0 && (
                  <button type="button" onClick={() => go(at - 1)} className="flex h-12 items-center gap-2 rounded-btn px-4 text-[15px] text-cream-2 transition-colors hover:bg-cream/[0.04] hover:text-cream">
                    <ArrowLeft size={16} /> Back
                  </button>
                )}
                <button
                  type="submit"
                  disabled={step.required && !step.fields.some((d) => !isEmpty(getPath(profile, d.path)))}
                  className="group flex h-12 items-center gap-2 rounded-btn btn-primary px-6 text-[15px] font-semibold text-navy disabled:cursor-not-allowed disabled:bg-cream/10 disabled:text-cream-3 disabled:shadow-none"
                >
                  {step.fields.some((d) => sourceOf(d.path) === "inferred") ? "Yes, continue" : "Continue"}
                  <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
                </button>
                {!step.required && (
                  <button type="button" onClick={() => go(at + 1)} className="h-12 px-3 text-[15px] text-cream-3 transition-colors hover:text-cream">
                    Skip for now
                  </button>
                )}
              </div>
            </div>
          </motion.form>
        ) : (
          <motion.div key="review" initial={{ opacity: 0, x: dir * 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.45, ease }}>
            {review()}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );

  function startEdit(path: string) {
    setSnapshot({ profile, prov });
    setEditingPath(path);
    setTimeout(() => document.getElementById(fieldId(path))?.querySelector<HTMLElement>("input,textarea,button[role=radio]")?.focus(), 80);
  }
  function endEdit(keep: boolean) {
    if (!keep && snapshot) {
      setProfile(snapshot.profile);
      setProv(snapshot.prov);
    } else if (editingPath) confirm(editingPath);
    setEditingPath(null);
    setSnapshot(null);
  }

  function row(d: Def) {
    const editing = editingPath === d.path;
    const src = sourceOf(d.path);
    const multiline = d.kind === "area";
    return (
      <li key={d.path} id={fieldId(d.path)} className="scroll-mt-28">
        {editing ? (
          <div
            className="-mx-5 my-3 rounded-card border border-cream/15 bg-navy-2 p-5"
            onKeyDown={(e) => {
              if (e.key === "Escape") endEdit(false);
              if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement)) endEdit(true);
            }}
          >
            <p className="mb-3 text-[15px] font-medium text-cream">{d.label}</p>
            {input(d)}
            {d.hint && <p className="mt-2.5 text-[13px] text-cream-3">{d.hint}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => endEdit(true)} className="h-10 rounded-btn btn-primary px-5 text-[14px] font-semibold">
                Save
              </button>
              <button type="button" onClick={() => endEdit(false)} className="h-10 rounded-btn px-4 text-[14px] text-cream-2 transition-colors hover:bg-cream/[0.04] hover:text-cream">
                Cancel
              </button>
              <span className="ml-auto hidden text-[13px] text-cream-3 sm:block">{multiline ? "Esc to cancel" : "Enter to save, Esc to cancel"}</span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => startEdit(d.path)}
            disabled={!!editingPath}
            className="group -mx-4 grid w-[calc(100%+2rem)] grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 px-4 py-4 text-left transition-colors hover:bg-cream/[0.025] focus-visible:bg-cream/[0.04] focus-visible:outline-none disabled:cursor-default disabled:hover:bg-transparent sm:grid-cols-[200px_1fr_auto]"
          >
            <span className="text-[14px] text-cream-3">{d.label}</span>
            <span className="order-3 col-span-2 text-[16px] leading-relaxed text-cream sm:order-none sm:col-span-1">{value(d)}</span>
            <span className="flex items-center gap-4 text-[13px]">
              {src === "inferred" && (
                <span className="flex items-center gap-1.5 text-amber">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden /> Orbis guessed
                </span>
              )}
              <span className="flex items-center gap-1.5 text-cream-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-0" aria-hidden>
                <Pencil size={13} /> Edit
              </span>
            </span>
          </button>
        )}
      </li>
    );
  }

  function review() {
    const sharpen = gate.modules
      .filter((m) => m.status !== "full" && m.missingFields[0])
      .map((m) => ({ moduleId: m.moduleId, path: jumpTarget(m.missingFields[0]), line: m.limitations[0] }))
      .filter((x, i, a) => a.findIndex((y) => y.path === x.path) === i)
      .slice(0, 3);
    const defFor = (path: string): Def => SECTIONS.flatMap((s) => s.fields).find((d) => d.path === path) ?? { path, label: path, kind: "text" };
    const count = { full: 0, limited: 0, blocked: 0 };
    gate.modules.forEach((m) => count[m.status]++);
    const total = gate.modules.length;
    return (
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-20">
        <div>
          <h1 className="font-display text-[40px] leading-[1] sm:text-[56px]">Here is what Orbis understood</h1>
          <p className="mt-4 max-w-[520px] text-[16px] leading-relaxed text-cream-2">Check it reads right. Click any answer to change it.</p>
          <div className="mt-14 space-y-14">
            {SECTIONS.map((sec) => {
              const shown = sec.fields.filter((d) => !isEmpty(getPath(profile, d.path)) || editingPath === d.path);
              const addable = sec.fields.filter((d) => isEmpty(getPath(profile, d.path)) && editingPath !== d.path);
              return (
                <section key={sec.id} aria-labelledby={`sec-${sec.id}`}>
                  <h2 id={`sec-${sec.id}`} className="text-[20px] font-semibold leading-tight text-cream">
                    {sec.title}
                  </h2>
                  <p className="mt-1 text-[14px] text-cream-3">{sec.blurb}</p>
                  <div className="mt-4 border-t border-cream/12">
                    {shown.length > 0 && <ul className="divide-y divide-cream/8">{shown.map(row)}</ul>}
                    {addable.length > 0 && (
                      <div className={`flex flex-wrap gap-x-6 gap-y-2 pt-4 ${shown.length > 0 ? "border-t border-cream/8" : ""}`}>
                        {addable.map((d) => (
                          <button
                            key={d.path}
                            type="button"
                            disabled={!!editingPath}
                            onClick={() => startEdit(d.path)}
                            className={`flex items-center gap-1.5 py-1 text-[14px] transition-colors disabled:opacity-40 ${hardMissing.has(d.path) ? "text-amber" : "text-cream-3 hover:text-cream"}`}
                          >
                            <Plus size={14} /> {d.label.replace(/^Or (your |the |a )?/i, "").replace(/^./, (c) => c.toUpperCase())}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}

            {sharpen.length > 0 && (
              <section aria-labelledby="sec-sharpen">
                <h2 id="sec-sharpen" className="text-[20px] font-semibold leading-tight text-cream">
                  Make the answer sharper
                </h2>
                <p className="mt-1 text-[14px] text-cream-3">Optional. Each answer takes a part of the check to full depth.</p>
                <ul className="mt-4 divide-y divide-cream/8 border-t border-cream/12">
                  {sharpen.map((x) => (
                    <li key={x.path}>
                      <button
                        type="button"
                        onClick={() => startEdit(defFor(x.path).path)}
                        disabled={!!editingPath}
                        className="group -mx-4 grid w-[calc(100%+2rem)] grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 px-4 py-4 text-left transition-colors hover:bg-cream/[0.025] focus-visible:bg-cream/[0.04] focus-visible:outline-none disabled:opacity-40 disabled:hover:bg-transparent sm:grid-cols-[200px_1fr_auto]"
                      >
                        <span className="text-[14px] text-cream-3">{MODULE_LABELS[x.moduleId].label}</span>
                        <span className="order-3 col-span-2 text-[16px] leading-relaxed text-cream sm:order-none sm:col-span-1">{x.line}</span>
                        <span className="flex items-center gap-1.5 text-[14px] text-cream-2 transition-colors group-hover:text-cream">
                          Answer <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-panel border border-cream/10 bg-navy-2 p-7">
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-20 shrink-0 overflow-hidden">
                <Orbis mode="3d" className="absolute inset-0" />
              </div>
              <div>
                <p className="text-[13px] text-cream-3">
                  {PLANS[plan].name}, {PLANS[plan].price} + VAT
                </p>
                <p className="mt-0.5 text-[24px] font-semibold leading-tight">{gate.canRun ? "Ready to run" : "Almost ready"}</p>
              </div>
            </div>

            <div className="mt-7">
              <div className="flex items-baseline justify-between">
                <p className="text-[15px] font-medium">
                  {count.full} of {total} parts at full depth
                </p>
              </div>
              <div className="mt-3 flex gap-1" role="img" aria-label={`${count.full} full, ${count.limited} limited, ${count.blocked} locked`}>
                {gate.modules.map((m) => (
                  <span
                    key={m.moduleId}
                    className={`h-2 flex-1 rounded-full transition-colors duration-300 ${m.status === "full" ? "bg-cream" : m.status === "limited" ? "bg-amber/70" : "border border-cream/20"}`}
                  />
                ))}
              </div>
              <p className="mt-2.5 flex gap-4 text-[13px] text-cream-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-cream" aria-hidden /> Full {count.full}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber/70" aria-hidden /> Limited {count.limited}
                </span>
                {count.blocked > 0 && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full border border-cream/30" aria-hidden /> Locked {count.blocked}
                  </span>
                )}
              </p>
            </div>

            <ul className="mt-6 divide-y divide-cream/8 border-y border-cream/8">
              {gate.modules.map((m) => {
                const lit = m.status === "full" ? 3 : m.status === "limited" ? 2 : 0;
                return (
                  <li key={m.moduleId} className="flex items-center gap-3 py-2.5 text-[14px]">
                    <span className={`flex-1 leading-snug ${m.status === "blocked" ? "text-cream-3" : "text-cream"}`}>{MODULE_LABELS[m.moduleId].label}</span>
                    <span className="sr-only">{m.status === "full" ? "Full" : m.status === "limited" ? "Limited" : "Locked"}</span>
                    {m.status === "blocked" ? (
                      <Lock size={14} className="text-cream-3" aria-hidden />
                    ) : (
                      <span className="flex h-3.5 items-end gap-[3px]" aria-hidden>
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            style={{ height: `${6 + i * 4}px` }}
                            className={`w-[3px] rounded-full ${i < lit ? (m.status === "full" ? "bg-cream" : "bg-amber") : "bg-cream/15"}`}
                          />
                        ))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={run}
              disabled={!gate.canRun}
              className="group mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-btn btn-primary px-6 text-[16px] font-semibold text-navy disabled:cursor-not-allowed disabled:bg-cream/10 disabled:text-cream-3 disabled:shadow-none"
            >
              Run the {PLANS[plan].name.toLowerCase()}
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
            </button>
            <p className="mt-3 text-[13px] leading-snug text-cream-2">
              {!gate.canRun ? (
                <span className="flex gap-2">
                  <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber" /> Still needed: {gate.missingHardMinimumFields.map((k) => NEED_NAME[k]?.toLowerCase() ?? k).join(", ")}.
                </span>
              ) : (
                "About 2 to 4 minutes per country. You can watch Orbis work."
              )}
            </p>
            {gate.modules.some((m) => m.status !== "full") && (
              <p className="mt-4 text-[13px] leading-relaxed text-cream-3">
                Limited parts are judged with less to go on. Locked parts are skipped. Answers under &ldquo;Make the answer sharper&rdquo; raise them.
              </p>
            )}
          </div>
        </aside>
      </div>
    );
  }

  function value(d: Def): string {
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
    return val;
  }
}

