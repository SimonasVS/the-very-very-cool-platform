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

const VERDICT_TEXT = { go: "Go", adapt: "Adapt", test_first: "Test first", kill: "Kill" } as const;
const VERDICT_TONE = { go: "text-cream", adapt: "text-amber", test_first: "text-amber", kill: "text-coral" } as const;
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
    <section className="relative mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-10 px-5 pb-16 pt-8 sm:px-8 lg:min-h-[calc(100dvh-88px)] lg:grid-cols-[1fr_1.02fr] lg:grid-rows-[auto_auto] lg:content-center lg:gap-x-10 lg:gap-y-0 lg:px-12 lg:pb-12 lg:pt-4">
      {/* Left: the promise, the two actions, and what it costs against the alternative */}
      <div className="relative z-10 max-w-[640px] lg:col-start-1 lg:row-start-1 lg:self-end">
        <motion.h1 {...fade(0.05)} className="font-display text-[40px] leading-[1.04] sm:text-[60px] xl:text-[72px]">
          Know if your product fits a new country before you commit
        </motion.h1>

        <motion.p {...fade(0.15)} className="mt-6 max-w-[560px] text-[16px] leading-relaxed text-cream-2 sm:text-[17px]">
          Tell Orbis, our AI analyst, what you sell and where. You get a verdict, the riskiest assumptions ranked with their sources, and the cheap tests to run before you
          commit money.
        </motion.p>
        <motion.p {...fade(0.2)} className="mt-3 max-w-[560px] text-[14px] leading-relaxed text-cream-3 sm:text-[15px]">
          For brands and companies going abroad, and the accelerators, export agencies and banks that back them.
        </motion.p>

        <div className="mt-8">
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

      <div className="relative z-10 order-2 max-w-[640px] lg:order-none lg:col-start-1 lg:row-start-2 lg:self-start">
        {/* Price and time against the usual alternative, then the risk reducers */}
        <motion.dl {...fade(0.3)} className="grid grid-cols-2 divide-x divide-cream/10 border-y border-cream/10 text-[13px] leading-snug sm:text-[14px] lg:mt-9">
          {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((p) => (
            <div key={p} className="py-4 pr-3 pl-3 first:pl-0 sm:px-5 sm:first:pl-0">
              <dt className={plan === p ? "text-cream" : "text-cream-2"}>{PLANS[p].name}</dt>
              <dd className="mt-1 text-[17px] font-semibold text-cream sm:text-[20px]">
                {PLANS[p].price} <span className="text-[13px] font-normal text-cream-3 sm:text-[14px]">+ VAT</span>
              </dd>
              <dd className="mt-0.5 text-cream-2">{p === "full" ? "Should we go?" : "How do we win there?"}</dd>
              <dd className="text-cream-3">{p === "full" ? "1 h" : "4 h"} of checking by a person</dd>
            </div>
          ))}
        </motion.dl>
        <motion.ul {...fade(0.38)} className="mt-4 flex flex-col gap-x-6 gap-y-1.5 text-[14px] text-cream-2 sm:flex-row sm:flex-wrap">
          <li>Research in minutes, then a person checks it</li>
          <li>Every finding shows its source</li>
          <li>You decide what you upload</li>
        </motion.ul>
      </div>

      {/* Right: Orbis up front, with one line of the real sample report beside his feet */}
      <div className="relative order-3 flex flex-col lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block lg:h-[min(760px,calc(100dvh-120px))] lg:min-h-[620px] lg:self-center">
        <div className="relative ml-auto h-[300px] w-[68%] sm:h-[440px] sm:w-[60%] lg:absolute lg:right-[-9%] lg:top-0 lg:h-[94%] lg:w-[70%]">
          <Orbis className="h-full w-full" />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={line}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.35, ease }}
            className="absolute left-0 top-[4%] z-10 max-w-[150px] rounded-card rounded-br-tag border border-cream/10 bg-navy-2 p-4 text-[14px] leading-snug text-cream sm:max-w-[240px] lg:left-[12%] lg:top-[16%]"
            aria-live="polite"
          >
            {line}
          </motion.div>
        </AnimatePresence>

        {demo && (
          <motion.article
            {...fade(0.45)}
            aria-label="Excerpt from the free sample report"
            className="relative z-20 mt-4 w-full rounded-panel border border-cream/12 bg-navy-2 p-5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] sm:max-w-[400px] lg:absolute lg:bottom-[4%] lg:left-0 lg:mt-0 lg:w-[340px]"
          >
            <p className="text-[13px] text-cream-3">Sample report: Starbucks entering Australia, judged on what was knowable in 2000</p>
            <div className="mt-3 flex items-end gap-4">
              <p className={`shrink-0 whitespace-nowrap font-display text-[44px] leading-[0.9] ${VERDICT_TONE[demo.verdict]}`}>{VERDICT_TEXT[demo.verdict]}</p>
              <p className="pb-0.5 text-[13px] leading-snug text-cream-2">What happened: Starbucks closed 61 of its 84 stores in 2008.</p>
            </div>
            <p className="mt-4 border-t border-cream/10 pt-3 text-[13px] leading-relaxed text-cream-3">
              {demo.findings} findings from {demo.sources.length} sources, each one linked
            </p>
            <Link href={SAMPLE_HREF} className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-cream underline decoration-cream/30 underline-offset-4 transition-colors hover:decoration-cream">
              Open the full sample report <ArrowRight size={14} />
            </Link>
          </motion.article>
        )}
      </div>
    </section>
  );
}
