"use client";
import { ArrowUpRight, Check } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { PLANS } from "../PlanSwitch";
import { type Plan, usePlan } from "../plan";

const ease = [0.16, 1, 0.3, 1] as const;
const reveal = {
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.9, ease },
};

const STEPS = [
  { n: "01", title: "Tell Orbis about it", body: "A few sentences or a pitch deck. Orbis shows what it understood and asks only for what is missing." },
  { n: "02", title: "Watch the research", body: "Real sources appear live. Six lenses check habits, price, rivals, rules, operations and young customers." },
  { n: "03", title: "Get the verdict", body: "Go, adapt, test first or kill. Each risk comes with a cheap test, its cost and the result that means stop." },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12">
      <motion.h2 {...reveal} className="font-display text-[40px] leading-none sm:text-[56px] lg:text-[72px]">
        Three steps, <span className="font-script text-neon">one</span> honest answer
      </motion.h2>
      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <motion.article key={s.n} {...reveal} transition={{ ...reveal.transition, delay: i * 0.12 }} className="liquid-glass group rounded-panel p-8 transition-colors hover:bg-white/5">
            <span className="font-display text-[72px] leading-none text-cream/10 transition-colors duration-500 group-hover:text-neon/80">{s.n}</span>
            <h3 className="mt-6 font-display text-2xl tracking-wide">{s.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-cream/65">{s.body}</p>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

export function DemoTeaser() {
  const dots = Array.from({ length: 84 }, (_, i) => i);
  return (
    <section className="mx-auto w-full max-w-[1600px] px-5 py-10 sm:px-8 lg:px-12">
      <motion.div {...reveal} className="liquid-glass grid gap-10 rounded-panel p-8 sm:p-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <p className="text-xs text-cream/55">Case replay · Australia, 2000</p>
          <h2 className="mt-4 font-display text-[36px] leading-[1.02] sm:text-[52px]">
            Would Orbis have stopped <span className="text-neon">Starbucks</span>?
          </h2>
          <p className="mt-5 max-w-[460px] text-sm leading-relaxed text-cream/65">
            Starbucks opened in Australia in 2000 and closed 61 of its 84 stores in 2008. Watch Orbis judge the entry using only what was knowable at the time.
          </p>
          <Link href="/demo" className="group mt-8 inline-flex items-center gap-2 rounded-full bg-cream px-5 py-3 text-sm font-semibold text-navy transition-colors hover:bg-neon">
            Watch the replay <ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>
        <div className="grid grid-cols-12 gap-2" aria-label="84 stores, 61 of them closed">
          {dots.map((i) => (
            <motion.span
              key={i}
              initial={{ opacity: 1, scale: 1 }}
              whileInView={i < 61 ? { opacity: 0.12, scale: 0.6 } : { opacity: 1, scale: 1 }}
              viewport={{ once: true, margin: "-120px" }}
              transition={{ delay: 0.6 + i * 0.025, duration: 0.5, ease }}
              className={`aspect-square rounded-full ${i < 61 ? "bg-coral" : "bg-neon"}`}
            />
          ))}
        </div>
      </motion.div>
    </section>
  );
}

export function Pricing() {
  const { plan, setPlan } = usePlan();
  return (
    <section id="pricing" className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12">
      <motion.h2 {...reveal} className="font-display text-[40px] leading-none sm:text-[56px] lg:text-[72px]">
        Pick how far <span className="font-script text-neon">Orbis</span> goes
      </motion.h2>
      <div className="mt-14 grid gap-5 md:grid-cols-2">
        {(Object.keys(PLANS) as Plan[]).map((p, i) => {
          const active = plan === p;
          return (
            <motion.button
              key={p}
              type="button"
              onClick={() => setPlan(p)}
              {...reveal}
              transition={{ ...reveal.transition, delay: i * 0.12 }}
              className={`liquid-glass relative rounded-panel p-8 text-left transition-all duration-500 sm:p-10 ${active ? "bg-white/6 shadow-[0_0_0_1px_rgba(111,255,0,0.5),0_30px_90px_-30px_rgba(111,255,0,0.45)]" : "hover:bg-white/4"}`}
            >
              <div className="flex items-start justify-between">
                <h3 className="font-display text-[36px] leading-none sm:text-[44px]">{PLANS[p].name}</h3>
                <span className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${active ? "bg-neon text-navy" : "border border-cream/25"}`}>
                  {active && <Check size={16} strokeWidth={3} />}
                </span>
              </div>
              <p className="mt-3 text-sm text-cream/65">{PLANS[p].tagline}</p>
              <p className="mt-10 flex items-baseline gap-2">
                <span className="font-display text-[64px] leading-none">{PLANS[p].price}</span>
                <span className="text-sm text-cream/50">+ VAT, per report</span>
              </p>
              {p === "deep" && <p className="mt-4 font-script text-2xl text-neon">Orbis puts on its reading glasses</p>}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
