"use client";
import { Check, Plus, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { Provenance } from "@/lib/domain/schema";

type Money = { amount: number; currency: string; unit: string } | null;

const TAG: Record<Provenance, { text: string; cls: string }> = {
  user: { text: "You said", cls: "text-cream-3" },
  file: { text: "From your file", cls: "text-sky" },
  inferred: { text: "Orbis guessed, please check", cls: "text-amber" },
};

export const fieldId = (path: string) => `f-${path.replace(/\./g, "-")}`;

/** One input look everywhere: tall, calm, a clear ring on focus. */
const inputCls =
  "h-12 w-full rounded-btn border border-cream/10 bg-navy-2 px-4 text-[16px] text-cream placeholder:text-cream-3/70 transition-[border-color,box-shadow] duration-150 hover:border-cream/20 focus:border-cream/45 focus:shadow-[0_0_0_3px_rgb(239_244_255/0.08)] focus:outline-none";
const focusRing = "focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgb(239_244_255/0.12)]";

export function Field({
  path,
  label,
  hint,
  source,
  missing,
  onConfirm,
  children,
}: {
  path: string;
  label: string;
  hint?: string;
  source?: Provenance;
  missing?: boolean;
  onConfirm?: () => void;
  children: ReactNode;
}) {
  return (
    <div id={fieldId(path)} className={`scroll-mt-28 rounded-card -m-3 p-3 transition-colors ${missing ? "bg-amber/[0.06]" : ""}`}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <label className="text-[15px] font-medium text-cream">{label}</label>
        {source && (
          <span className={`flex items-center gap-2 text-[13px] ${TAG[source].cls}`}>
            {TAG[source].text}
            {source === "inferred" && onConfirm && (
              <button type="button" onClick={onConfirm} className="flex items-center gap-1 rounded-tag border border-amber/40 px-2 py-0.5 text-amber transition-colors hover:bg-amber hover:text-navy">
                <Check size={12} /> Correct
              </button>
            )}
          </span>
        )}
        {!source && missing && <span className="text-[13px] text-amber">Needed</span>}
      </div>
      {children}
      {hint && <p className="mt-2 text-[13px] text-cream-3">{hint}</p>}
    </div>
  );
}

export function TextInput({ value, onChange, placeholder, area }: { value: string; onChange: (v: string) => void; placeholder?: string; area?: boolean }) {
  return area ? (
    <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} h-auto min-h-[112px] resize-none py-3 leading-relaxed`} />
  ) : (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} />
  );
}

/** Keeps what the user typed ("5.", "0,") while the parsed number goes up. */
function DecimalInput({ value, onChange, placeholder, label, className }: { value: number | null; onChange: (v: number | null) => void; placeholder?: string; label?: string; className?: string }) {
  const [text, setText] = useState(value === null || !Number.isFinite(value) ? "" : String(value));
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    const parsed = Number(text.replace(",", "."));
    if (!(text !== "" && parsed === value)) setText(value === null || !Number.isFinite(value) ? "" : String(value));
  }
  return (
    <input
      inputMode="decimal"
      aria-label={label}
      value={text}
      onChange={(e) => {
        const t = e.target.value;
        if (!/^\d*[.,]?\d*$/.test(t.replace(/\s/g, ""))) return;
        setText(t);
        const n = Number(t.replace(/\s/g, "").replace(",", "."));
        onChange(t.trim() === "" || Number.isNaN(n) ? null : n);
      }}
      placeholder={placeholder}
      className={className ?? inputCls}
    />
  );
}

export function NumberInput({ value, onChange, placeholder, suffix }: { value: number | null; onChange: (v: number | null) => void; placeholder?: string; suffix?: string }) {
  return (
    <div className="relative">
      <DecimalInput value={value} onChange={onChange} placeholder={placeholder} />
      {suffix && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] text-cream-3">{suffix}</span>}
    </div>
  );
}

export function MoneyInput({ value, onChange, unitPlaceholder = "per unit" }: { value: Money; onChange: (v: Money) => void; unitPlaceholder?: string }) {
  const [draft, setDraft] = useState({ currency: value?.currency ?? "EUR", unit: value?.unit ?? "" });
  const amount = value?.amount ?? null;
  const emit = (a: number | null, d = draft) => onChange(a === null ? null : { amount: a, currency: d.currency, unit: d.unit });
  const setD = (patch: Partial<typeof draft>) => {
    const d = { ...draft, ...patch };
    setDraft(d);
    emit(amount, d);
  };
  return (
    <div className="grid grid-cols-[1fr_88px_1.2fr] gap-2">
      <DecimalInput label="Amount" value={amount} onChange={(a) => emit(a)} placeholder="Amount" />
      <input aria-label="Currency" value={value?.currency ?? draft.currency} maxLength={3} onChange={(e) => setD({ currency: e.target.value.toUpperCase() })} className={`${inputCls} text-center tracking-wide`} />
      <input aria-label="Per what" value={value?.unit ?? draft.unit} onChange={(e) => setD({ unit: e.target.value })} placeholder={unitPlaceholder} className={inputCls} />
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, labels }: { options: readonly T[]; value: T | null; onChange: (v: T) => void; labels: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-2.5" role="radiogroup">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={`h-11 rounded-btn border px-4 text-[15px] transition-colors duration-150 ${focusRing} ${value === o ? "border-cream bg-cream font-medium text-navy" : "border-cream/12 bg-navy-2 text-cream-2 hover:border-cream/30 hover:text-cream"}`}
        >
          {labels[o] ?? o}
        </button>
      ))}
    </div>
  );
}

export function MultiChips<T extends string>({ options, value, onChange, labels }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; labels: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={`flex h-11 items-center gap-2 rounded-btn border px-4 text-[15px] transition-colors duration-150 ${focusRing} ${on ? "border-cream/60 bg-cream/[0.08] text-cream" : "border-cream/12 bg-navy-2 text-cream-2 hover:border-cream/30 hover:text-cream"}`}
          >
            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${on ? "border-cream bg-cream text-navy" : "border-cream/30"}`}>
              {on && <Check size={12} strokeWidth={3} />}
            </span>
            {labels[o] ?? o}
          </button>
        );
      })}
    </div>
  );
}

type Market = { country: string; cities: string[] };
export function MarketsInput({ value, onChange, max }: { value: Market[]; onChange: (v: Market[]) => void; max: number }) {
  const rows = value.length ? value : [{ country: "", cities: [] }];
  const update = (i: number, m: Market) => onChange(rows.map((r, j) => (j === i ? m : r)).filter((r, j) => r.country || j === 0));
  return (
    <div className="space-y-2.5">
      {rows.map((m, i) => (
        <div key={i} className="grid grid-cols-[1fr_1.3fr_auto] gap-2">
          <input aria-label="Country" value={m.country} onChange={(e) => update(i, { ...m, country: e.target.value })} placeholder="Country" className={inputCls} />
          <input
            aria-label="Cities, optional"
            value={m.cities.join(", ")}
            onChange={(e) => update(i, { ...m, cities: e.target.value.split(",").map((c) => c.trimStart()).filter((c, k, a) => c || k === a.length - 1) })}
            placeholder="Cities, optional"
            className={inputCls}
          />
          <button
            type="button"
            aria-label={`Remove ${m.country || "market"}`}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
            className={`flex h-12 w-10 items-center justify-center rounded-btn text-cream-3 transition-colors hover:text-cream disabled:opacity-0 ${focusRing}`}
            disabled={rows.length === 1}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      {rows.length < max && rows[rows.length - 1].country && (
        <button type="button" onClick={() => onChange([...rows, { country: "", cities: [] }])} className={`flex items-center gap-2 rounded-tag py-1 text-[15px] text-cream-2 transition-colors hover:text-cream ${focusRing}`}>
          <Plus size={16} /> Compare another country
        </button>
      )}
    </div>
  );
}
