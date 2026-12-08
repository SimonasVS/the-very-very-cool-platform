"use client";
import { ArrowRight, FileText, Paperclip, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Mascot } from "../mascot/Mascot";
import type { Mood } from "../mascot/Analyst";
import { usePlan } from "../plan";

const EXAMPLES = [
  "Bubble tea chain from Taiwan, 6 stores, testing Lithuania",
  "Swedish oat-milk ice cream, sold in supermarkets, entering Japan",
  "US meal-kit subscription, 40€ a box, launching in Germany",
];

const ease = [0.16, 1, 0.3, 1] as const;

export function StartHero() {
  const router = useRouter();
  const { plan } = usePlan();
  const [pitch, setPitch] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [focused, setFocused] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const ready = pitch.trim().length >= 20;
  const mood: Mood = ready ? "happy" : focused || pitch ? "thinking" : "idle";
  const line = useMemo(() => {
    if (ready) return "Got it. I can start from that.";
    if (pitch) return "Keep going. What do you sell, and where?";
    if (plan === "deep") return "Launch plan mode. I brought my reading glasses.";
    return "Hi, I'm Orbis. Tell me what you sell and where.";
  }, [ready, pitch, plan]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    sessionStorage.setItem("launchlab:pitch", pitch.trim());
    router.push("/check");
  }

  return (
    <section className="relative mx-auto grid min-h-[calc(100dvh-88px)] w-full max-w-[1600px] grid-cols-1 items-center gap-6 px-5 pb-16 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:px-12">
      <div className="relative z-10 pt-10 lg:pt-0">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease }}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-cream/15 px-3 py-1.5 text-xs text-cream/70"
        >
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
          Test a new country before you open there
        </motion.p>
        <div className="relative">
          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease, delay: 0.08 }}
            className="font-display text-[54px] leading-[0.98] sm:text-[76px] lg:text-[96px] xl:text-[112px]"
          >
            Will your product
            <br />
            fit <span className="underline decoration-neon decoration-[0.09em] underline-offset-[0.12em]">there</span>?
          </motion.h1>
          <motion.span
            initial={{ opacity: 0, rotate: -12, scale: 0.8 }}
            animate={{ opacity: 0.95, rotate: -6, scale: 1 }}
            transition={{ duration: 0.9, ease, delay: 0.5 }}
            className="pointer-events-none absolute -top-6 right-4 font-script text-[34px] text-neon mix-blend-exclusion sm:right-10 sm:text-[48px] lg:-top-8 lg:right-0 lg:text-[60px]"
          >
            ask Orbis
          </motion.span>
        </div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.35 }}
          className="mt-6 max-w-[520px] text-[15px] leading-relaxed text-cream/70"
        >
          Describe your business. Orbis researches the market, finds where your plan clashes with local habits, and hands you a verdict with cheap tests to run first.
        </motion.p>

        <motion.form
          onSubmit={submit}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease, delay: 0.45 }}
          className={`liquid-glass mt-8 max-w-[640px] rounded-[28px] p-3 transition-shadow duration-500 ${focused ? "shadow-[0_0_0_1px_rgba(111,255,0,0.35),0_20px_80px_-20px_rgba(111,255,0,0.35)]" : ""}`}
        >
          <label htmlFor="pitch" className="sr-only">
            Describe your business and where you want to launch
          </label>
          <textarea
            id="pitch"
            value={pitch}
            onChange={(e) => setPitch(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            rows={4}
            placeholder="We make… We sell it for… We want to launch in…"
            className="w-full resize-none bg-transparent px-4 pt-3 text-[15px] leading-relaxed text-cream placeholder:text-cream/35 focus:outline-none"
          />
          <AnimatePresence>
            {files.length > 0 && (
              <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex flex-wrap gap-2 px-3 pb-2">
                {files.map((f, i) => (
                  <li key={f.name + i} className="flex items-center gap-2 rounded-chip bg-white/8 px-3 py-1.5 text-xs">
                    <FileText size={14} className="text-sky" />
                    <span className="max-w-[180px] truncate">{f.name}</span>
                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="text-cream/50 hover:text-coral">
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
          <div className="flex items-center justify-between gap-3 px-2 pb-1">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex items-center gap-2 rounded-full px-3 py-2 text-xs text-cream/70 transition-colors hover:bg-white/8 hover:text-cream"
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
              className="group flex items-center gap-2 rounded-full bg-neon px-5 py-3 text-sm font-semibold text-navy shadow-[0_0_30px_rgba(111,255,0,0.35)] transition-all duration-300 hover:shadow-[0_0_44px_rgba(111,255,0,0.6)] disabled:cursor-not-allowed disabled:bg-cream/15 disabled:text-cream/40 disabled:shadow-none"
            >
              Start the check
              <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
            </button>
          </div>
        </motion.form>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 0.8 }} className="mt-5 flex max-w-[640px] flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setPitch(ex)}
              className="rounded-full border border-cream/12 px-3 py-1.5 text-left text-xs text-cream/55 transition-colors hover:border-neon/50 hover:text-cream"
            >
              {ex}
            </button>
          ))}
        </motion.div>
      </div>

      <div className="relative h-[460px] sm:h-[560px] lg:h-[720px]">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_55%_45%,rgba(42,76,255,0.35),transparent_62%)]" />
        <Mascot className="absolute inset-0" mood={mood} wave={!pitch && !focused} />
        <AnimatePresence mode="wait">
          <motion.div
            key={line}
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.35, ease }}
            className="liquid-glass absolute left-[2%] top-[9%] max-w-[250px] rounded-[20px] rounded-bl-md px-4 py-3 text-sm leading-snug text-cream"
            aria-live="polite"
          >
            {line}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
