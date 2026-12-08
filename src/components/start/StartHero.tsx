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
 * picked from: four stops, the marker on the real one.
 */
function VerdictScale({ verdict, delay, reduce }: { verdict: DemoPreview["verdict"]; delay: number; reduce: boolean }) {
  const label = VERDICTS.find((v) => v.key === verdict)?.label ?? verdict;
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease, delay }}
      className="relative z-20 mt-8 w-full sm:max-w-[400px] lg:absolute lg:bottom-[24%] lg:left-0 lg:mt-0 lg:w-[280px] xl:w-[300px]"
    >
      <Link
        href={SAMPLE_HREF}
        aria-label={`Sample report: Starbucks entering Australia in 2000. Verdict: ${label}. Starbucks closed 61 of its 84 stores in 2008. Open the report`}
        className="group block rounded-btn outline-offset-8"
      >
        <p className="text-[14px] text-cream-3">Orbis on Starbucks, Australia 2000</p>
        <ol className="mt-4 grid grid-cols-4 gap-1" aria-hidden>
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
        <p className="mt-5 text-balance text-[16px] leading-snug text-cream">Starbucks closed 61 of its 84 stores in 2008</p>
        <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] text-cream-2 transition-colors group-hover:text-cream">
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
    <section className="relative mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-8 px-5 pb-16 pt-8 sm:px-8 lg:min-h-[calc(100dvh-88px)] lg:grid-cols-[1fr_1.02fr] lg:items-center lg:gap-x-12 lg:px-12 lg:pb-12 lg:pt-4">
      {/* Left: the promise and the two actions, nothing stacked under them */}
      <div className="relative z-10 max-w-[640px]">
        <motion.h1 {...fade(0.05)} className="font-display text-[48px] leading-[1.02] sm:text-[64px] xl:text-[72px]">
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

      {/* Right: Orbis up front, presenting the verdict from the real sample report */}
      <div className="relative flex flex-col lg:block lg:h-[min(760px,calc(100dvh-120px))] lg:min-h-[620px]">
        <div className="relative ml-auto h-[320px] w-[72%] sm:h-[440px] sm:w-[60%] lg:absolute lg:right-[-9%] lg:top-0 lg:h-[94%] lg:w-[70%]">
          <Orbis className="h-full w-full" />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={line}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.35, ease }}
            className="absolute left-0 top-[4%] z-10 max-w-[150px] rounded-card rounded-br-tag border border-cream/10 bg-navy-2 p-4 text-[14px] leading-snug text-cream sm:max-w-[240px] lg:left-[8%] lg:top-[14%]"
            aria-live="polite"
          >
            {line}
          </motion.div>
        </AnimatePresence>

        {demo && <VerdictScale verdict={demo.verdict} delay={0.4} reduce={!!reduce} />}
      </div>
    </section>
  );
}
