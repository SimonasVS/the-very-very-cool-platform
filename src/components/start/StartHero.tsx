"use client";
import { ArrowRight, FileText, Paperclip, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Orbis } from "../mascot/Orbis";
import { PLANS } from "../PlanSwitch";
import { usePlan } from "../plan";
import { setPendingFiles } from "@/lib/client/session";
import type { DemoPreview } from "@/lib/demo-preview";

const EXAMPLES = [
  { label: "bubble tea in Lithuania", text: "Bubble tea chain from Taiwan, 6 stores, testing Lithuania" },
  { label: "oat ice cream in Japan", text: "Swedish oat-milk ice cream, sold in supermarkets, entering Japan" },
  { label: "meal kits in Germany", text: "US meal-kit subscription, 40€ a box, launching in Germany" },
];

const SAMPLE_HREF = "/demo/starbucks-au-2000";
const ease = [0.16, 1, 0.3, 1] as const;

const VERDICTS = [
  { key: "go", label: "Go" },
  { key: "adapt", label: "Adapt" },
  { key: "test_first", label: "Test first" },
  { key: "kill", label: "Kill" },
] as const;
const VERDICT_FILL = { go: "bg-cream", adapt: "bg-amber", test_first: "bg-amber", kill: "bg-coral" } as const;
const VERDICT_TONE = { go: "text-cream", adapt: "text-amber", test_first: "text-amber", kill: "text-coral" } as const;

/**
 * The verdict Orbis gave the recorded Starbucks run, shown as the scale it is
 * picked from: four stops, the marker on the real one. Sits under the CTAs as
 * the proof, on the same left edge as the headline.
 */
function VerdictScale({ verdict, delay, reduce }: { verdict: DemoPreview["verdict"]; delay: number; reduce: boolean }) {
  const label = VERDICTS.find((v) => v.key === verdict)?.label ?? verdict;
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease, delay }}
      className="relative z-10 w-full"
    >
      <Link
        href={SAMPLE_HREF}
        aria-label={`Sample report: Starbucks entering Australia in 2000. Verdict: ${label}. Starbucks closed 61 of its 84 stores in 2008. Open the report`}
        className="group block rounded-card border border-cream/10 bg-navy-2/60 p-5 outline-offset-4 transition-colors hover:border-cream/20 sm:p-6"
      >
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-[14px] text-cream-3">Orbis on Starbucks, Australia 2000</p>
          <span className="hidden shrink-0 items-center gap-1.5 text-[14px] text-cream-2 transition-colors group-hover:text-cream sm:inline-flex">
            Open the sample report <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-[1.3fr_1fr] sm:items-end sm:gap-8">
          <ol className="grid grid-cols-4 gap-x-2" aria-hidden>
            {VERDICTS.map((v) => {
              const on = v.key === verdict;
              return (
                <li key={v.key} className="flex flex-col gap-2">
                  <span className={`h-2.5 rounded-tag ${on ? VERDICT_FILL[v.key] : "bg-cream/12"}`} />
                  <span className={`whitespace-nowrap text-[14px] ${on ? `font-medium ${VERDICT_TONE[v.key]}` : "text-cream-3"}`}>{v.label}</span>
                </li>
              );
            })}
          </ol>
          <p className="text-balance border-cream/10 text-[16px] leading-snug text-cream sm:border-l sm:pl-8">Starbucks closed 61 of its 84 stores in 2008</p>
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-cream-2 transition-colors group-hover:text-cream sm:hidden">
          Open the sample report <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </Link>
    </motion.div>
  );
}

export function StartHero({ demo }: { demo: DemoPreview | null }) {
  const router = useRouter();
  const { plan } = usePlan();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [pitch, setPitch] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const planName = PLANS[plan].name;
  const ready = pitch.trim().length >= 20;
  const line = useMemo(() => {
    if (ready) return "Got it. I can start from that.";
    if (pitch) return "Keep going. What do you sell, and where?";
    if (open) return "Tell me what you sell, the price, and the country.";
    if (plan === "deep") return "Launch plan mode. I bring the full toolkit.";
    return "Hi, I'm Orbis. I check a market before you bet on it.";
  }, [ready, pitch, open, plan]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    sessionStorage.setItem("launchlab:pitch", pitch.trim());
    setPendingFiles(files);
    router.push("/check");
  }

  const fade = (delay: number) =>
    reduce
      ? {}
      : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, ease, delay } };

  return (
    // 12-column grid. Text and proof share columns 1 to 6, so the headline, the
    // CTAs and the proof card hang off one left edge; Orbis owns 8 to 12 and
    // bleeds into the page margin. Column 7 is the air between them.
    <section className="relative mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-y-8 px-5 pb-16 pt-6 sm:px-8 lg:min-h-[min(calc(100dvh-88px),880px)] lg:grid-cols-12 lg:grid-rows-[auto_auto] lg:content-center lg:gap-x-8 lg:gap-y-12 lg:px-12 lg:py-10">
      <div className="relative z-10 lg:col-span-6 lg:row-start-1 lg:self-end">
        <motion.h1 {...fade(0.05)} className="font-display text-[48px] leading-[1.02] sm:text-[64px] min-[1360px]:text-[72px]">
          Know if your product <br className="hidden sm:block" />
          fits a new country
        </motion.h1>

        <motion.p {...fade(0.15)} className="mt-6 max-w-[480px] text-[17px] leading-relaxed text-cream-2 sm:text-[18px]">
          A verdict, the riskiest assumptions and the cheap tests to run before you commit money
        </motion.p>

        <div className="mt-10">
          <AnimatePresence mode="wait" initial={false}>
            {!open ? (
              <motion.div
                key="ctas"
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease }}
                className="flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  aria-expanded={open}
                  aria-controls="hero-composer"
                  className="group btn-primary inline-flex h-14 items-center justify-center gap-2 rounded-btn px-6 text-[16px] font-semibold"
                >
                  Start your {planName.toLowerCase()}
                  <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
                </button>
                <Link
                  href={SAMPLE_HREF}
                  className="group inline-flex h-14 items-center justify-center gap-2.5 rounded-btn border border-cream/20 px-6 text-[16px] font-medium text-cream transition-colors hover:border-cream/45 hover:bg-cream/[0.04]"
                >
                  <FileText size={17} aria-hidden />
                  See a free sample report
                </Link>
              </motion.div>
            ) : (
              <motion.form
                key="composer"
                id="hero-composer"
                onSubmit={submit}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease }}
                className="rounded-panel border border-cream/15 bg-navy-2 p-3 focus-within:border-cream/30"
              >
                <div className="flex items-center justify-between gap-3 px-3 pt-1">
                  <label htmlFor="pitch" className="text-[14px] font-medium text-cream">
                    What do you sell, and where do you want to launch?
                  </label>
                  <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-tag p-1 text-cream-3 transition-colors hover:text-cream">
                    <X size={16} />
                  </button>
                </div>
                <textarea
                  id="pitch"
                  autoFocus
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  rows={3}
                  placeholder="We make… We sell it for… We want to launch in…"
                  className="mt-1 w-full resize-none bg-transparent px-3 pt-2 text-[15px] leading-relaxed text-cream placeholder:text-cream-3 focus:outline-none"
                />
                <AnimatePresence>
                  {files.length > 0 && (
                    <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex flex-wrap gap-2 px-3 pb-2">
                      {files.map((f, i) => (
                        <li key={f.name + i} className="flex items-center gap-2 rounded-chip bg-cream/[0.08] px-3 py-1.5 text-xs">
                          <FileText size={14} className="text-sky" />
                          <span className="max-w-[180px] truncate">{f.name}</span>
                          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="text-cream-3 hover:text-coral">
                            <X size={14} />
                          </button>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
                <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1">
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="flex items-center gap-2 rounded-btn px-3 py-2 text-[13px] text-cream-2 transition-colors hover:bg-cream/[0.06] hover:text-cream"
                  >
                    <Paperclip size={15} /> Add pitch deck, price list or photos
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.md"
                    className="hidden"
                    onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 5))}
                  />
                  <button
                    type="submit"
                    disabled={!ready}
                    className="group btn-primary flex h-12 items-center gap-2 rounded-btn px-5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:bg-cream/15 disabled:text-cream-3 disabled:shadow-none"
                  >
                    Start the check
                    <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
                  </button>
                </div>
                <p className="border-t border-cream/8 px-3 pb-1 pt-3 text-[13px] leading-relaxed text-cream-3">
                  Try:{" "}
                  {EXAMPLES.map((ex, i) => (
                    <span key={ex.label}>
                      {i > 0 && ", "}
                      <button type="button" onClick={() => setPitch(ex.text)} className="underline decoration-cream/20 underline-offset-4 transition-colors hover:text-cream hover:decoration-neon">
                        {ex.label}
                      </button>
                    </span>
                  ))}
                </p>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Orbis, the hero visual. The bubble is pinned to his helmet: positions are
          fractions of his box, which keeps the cutout's aspect ratio. */}
      <div className="relative -my-4 lg:my-0 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:self-center">
        <div className="relative ml-auto aspect-[454/516] w-[64%] max-w-[300px] sm:w-[46%] sm:max-w-none lg:-mr-12 lg:w-[calc(100%+48px)]">
          <Orbis className="h-full w-full" />
          <AnimatePresence mode="wait">
            <motion.div
              key={line}
              initial={reduce ? false : { opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: 6 }}
              transition={{ duration: 0.35, ease }}
              className="absolute right-[72%] top-[15%] z-10 w-max max-w-[min(168px,calc(100vw-80px))] rounded-card border border-cream/12 bg-navy-2 px-4 py-3 text-[14px] leading-snug text-cream shadow-[0_12px_32px_-12px_rgb(0_0_0/0.6)] sm:max-w-[236px] sm:py-3.5"
              aria-live="polite"
            >
              {line}
              {/* Tail, pointing at his helmet */}
              <span aria-hidden className="absolute -right-[7px] top-[22px] size-3 rotate-45 border-r border-t border-cream/12 bg-navy-2" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {demo && (
        <div className="lg:col-span-6 lg:row-start-2 lg:self-start">
          <VerdictScale verdict={demo.verdict} delay={0.4} reduce={!!reduce} />
        </div>
      )}
    </section>
  );
}
