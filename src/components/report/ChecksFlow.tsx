"use client";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client/session";
import type { HumanJudgement, MarketReport, Report } from "@/lib/domain/schema";
import { Orbis } from "../mascot/Orbis";

const ease = [0.16, 1, 0.3, 1] as const;
const ANSWERS: { id: HumanJudgement["answer"]; label: string }[] = [
  { id: "agree", label: "Yes, I think so" },
  { id: "disagree", label: "No, I don't think so" },
  { id: "unsure", label: "Not sure" },
];

export function ChecksFlow({ report, market }: { report: Report; market: MarketReport }) {
  const router = useRouter();
  const checks = market.draftVerdict.humanChecks;
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const [answers, setAnswers] = useState<Record<string, HumanJudgement>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const c = checks[at];
  const demo = report.mode === "recorded";

  const go = (n: number) => {
    setDir(n > at ? 1 : -1);
    setAt(n);
  };
  const set = (id: string, patch: Partial<HumanJudgement>) => setAnswers((a) => ({ ...a, [id]: { ...({ checkId: id, answer: "unsure", note: "" } as HumanJudgement), ...a[id], ...patch } }));

  async function submit() {
    setBusy("Orbis is weighing your answers");
    setError(null);
    try {
      const res = await apiFetch(`/api/runs/${report.runId}/judgements`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ market: market.market, judgements: checks.map((h) => answers[h.id]) }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Could not update the verdict.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        for (const line of buf.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const e = JSON.parse(line.slice(6));
          if (e.type === "stage") setBusy(e.message);
          if (e.type === "error") throw new Error(e.message);
          if (e.type === "done") {
            router.push(`/runs/${report.runId}?from=${market.draftVerdict.verdict}`);
            return;
          }
        }
        buf = buf.slice(buf.lastIndexOf("\n") + 1);
      }
      throw new Error("The connection closed before the verdict was ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(null);
    }
  }

  const all = checks.every((h) => answers[h.id]);
  const review = at >= checks.length;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pb-24 pt-2 sm:px-8 lg:px-12">
      <nav aria-label="Progress" className="mb-10 flex items-center gap-2">
        {checks.map((h, i) => (
          <button key={h.id} type="button" disabled={i > at && !answers[checks[i - 1]?.id]} onClick={() => go(i)} aria-label={`Question ${i + 1}`} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i < at ? "bg-cream/60" : i === at ? "bg-neon" : "bg-cream/10"}`} />
        ))}
      </nav>

      <div className="grid min-h-[calc(100dvh-260px)] items-center gap-10 lg:grid-cols-[260px_1fr]">
        <div className="relative mx-auto h-[220px] w-[200px] lg:h-[320px] lg:w-[260px]">
          <Orbis className="absolute inset-0" />
        </div>
        <AnimatePresence mode="wait" custom={dir}>
          {!review && c ? (
            <motion.div key={c.id} initial={{ opacity: 0, x: dir * 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -60 }} transition={{ duration: 0.4, ease }}>
              <p className="text-[12px] text-cream-3">
                Local check {at + 1} of {checks.length} · ask {c.whoToAsk.charAt(0).toLowerCase() + c.whoToAsk.slice(1)}
              </p>
              <h1 className="mt-3 max-w-[680px] font-display text-[28px] leading-[1.12] sm:text-[36px]">{c.question}</h1>
              <p className="mt-4 max-w-[620px] text-[14px] leading-relaxed text-cream-2">
                <span className="text-cream-3">Why Orbis can&apos;t judge this: </span>
                {c.whyAICannotJudge}
              </p>
              <div className="mt-7 flex flex-wrap gap-2" role="radiogroup">
                {ANSWERS.map((a) => {
                  const on = answers[c.id]?.answer === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set(c.id, { answer: a.id })}
                      className={`flex items-center gap-2 rounded-btn border px-4 py-3 text-[14px] transition-colors ${on ? "border-neon bg-neon/10 text-cream" : "border-cream/15 text-cream-2 hover:border-cream/40"}`}
                    >
                      {on && <Check size={15} className="text-neon" />}
                      {a.label}
                    </button>
                  );
                })}
              </div>
              <input
                value={answers[c.id]?.note ?? ""}
                onChange={(e) => set(c.id, { note: e.target.value })}
                placeholder="Add what they said, optional"
                className="mt-4 w-full max-w-[620px] rounded-btn border border-cream/12 bg-navy/60 px-3.5 py-2.5 text-[14px] placeholder:text-cream/30 focus:border-cream/40 focus:outline-none"
              />
              <div className="mt-8 flex items-center gap-4">
                {at > 0 && (
                  <button type="button" onClick={() => go(at - 1)} className="flex items-center gap-1.5 rounded-btn border border-cream/12 px-4 py-3.5 text-[14px] text-cream-2 hover:text-cream">
                    <ArrowLeft size={15} /> Back
                  </button>
                )}
                <button type="button" disabled={!answers[c.id]} onClick={() => go(at + 1)} className="flex items-center gap-2 rounded-btn btn-primary px-6 py-3.5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:bg-cream/12 disabled:text-cream/40">
                  Continue <ArrowRight size={17} />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="review" initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease }}>
              <h1 className="font-display text-[36px] leading-[1.05] sm:text-[48px]">Ready to finalise</h1>
              <ul className="mt-6 max-w-[680px] divide-y divide-cream/8 rounded-card border border-cream/8 bg-navy-2/60">
                {checks.map((h, i) => (
                  <li key={h.id}>
                    <button type="button" onClick={() => go(i)} className="grid w-full gap-1 px-5 py-4 text-left sm:grid-cols-[1fr_140px] sm:gap-6">
                      <span className="text-[14px] leading-snug text-cream-2">{h.question}</span>
                      <span className="text-[13px] sm:text-right">{ANSWERS.find((a) => a.id === answers[h.id]?.answer)?.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {demo && <p className="mt-4 max-w-[620px] text-[12px] text-cream-3">This is a recorded demo, so Orbis replays the answers that were recorded with it.</p>}
              <button type="button" disabled={!all || !!busy} onClick={submit} className="mt-7 flex items-center gap-2 rounded-btn btn-primary px-6 py-3.5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-60">
                {busy ?? "Finalise the verdict"} {!busy && <ArrowRight size={17} />}
              </button>
              {error && (
                <p role="alert" className="mt-4 text-[14px] text-coral">
                  {error}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
