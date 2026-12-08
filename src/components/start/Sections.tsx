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

export function DemoTeaser() {
  const dots = Array.from({ length: 84 }, (_, i) => i);
  return (
    <section className="mx-auto w-full max-w-[1600px] px-5 py-16 sm:px-8 lg:px-12">
      <motion.div {...reveal} className="grid gap-12 border-y border-cream/10 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-20">
        <div>
          <p className="text-[13px] text-cream-3">Case replay, Australia 2000</p>
          <h2 className="mt-4 font-display text-[40px] leading-[1.02] sm:text-[56px]">Would Orbis have stopped Starbucks?</h2>
          <p className="mt-5 max-w-[460px] text-[16px] leading-relaxed text-cream-2">
            Starbucks opened in Australia in 2000 and closed 61 of its 84 stores in 2008. Watch Orbis judge the entry using only what was knowable at the time.
          </p>
          <Link href="/demo" className="group mt-8 inline-flex h-12 items-center gap-2 rounded-btn bg-cream px-5 text-[15px] font-semibold text-navy transition-colors hover:bg-white">
            Watch the replay <ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>
        <figure>
          <div className="grid grid-cols-12 gap-2" role="img" aria-label="84 stores, 61 of them closed">
            {dots.map((i) => (
              <motion.span
                key={i}
                initial={{ opacity: 1, scale: 1 }}
                whileInView={i < 61 ? { opacity: 0.16, scale: 0.6 } : { opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: "-120px" }}
                transition={{ delay: 0.6 + i * 0.025, duration: 0.5, ease }}
                className={`aspect-square rounded-full ${i < 61 ? "bg-coral" : "bg-cream"}`}
              />
            ))}
          </div>
          <figcaption className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-[14px] text-cream-2">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-coral/40" aria-hidden /> 61 closed by 2008
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-cream" aria-hidden /> 23 still open
            </span>
          </figcaption>
        </figure>
      </motion.div>
    </section>
  );
}

export function Pricing() {
  const { plan, setPlan } = usePlan();
  return (
    <section id="pricing" className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12">
      <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="font-display text-[40px] leading-none sm:text-[56px] lg:text-[72px]">Pick how far Orbis goes</h2>
        <p className="max-w-[360px] text-[15px] leading-relaxed text-cream-2">Priced per report. You can switch plans any time before you run.</p>
      </motion.div>
      <div className="mt-14 grid gap-4 md:grid-cols-2" role="radiogroup" aria-label="Plan">
        {(Object.keys(PLANS) as Plan[]).map((p, i) => {
          const active = plan === p;
          return (
            <motion.button
              key={p}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPlan(p)}
              {...reveal}
              transition={{ ...reveal.transition, delay: i * 0.12 }}
              className={`group relative flex flex-col rounded-panel border p-8 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgb(239_244_255/0.12)] sm:p-10 ${active ? "border-cream/25 bg-navy-2" : "border-cream/8 hover:border-cream/15 hover:bg-cream/[0.02]"}`}
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-[22px] font-semibold leading-tight">{PLANS[p].name}</h3>
                <span className={`flex items-center gap-2 text-[14px] transition-colors ${active ? "text-cream" : "text-cream-3 group-hover:text-cream-2"}`}>
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full transition-colors ${active ? "bg-cream text-navy" : "border border-cream/30"}`}>
                    {active && <Check size={12} strokeWidth={3} />}
                  </span>
                  {active ? "Selected" : "Choose"}
                </span>
              </div>
              <p className="mt-2 text-[16px] text-cream-2">{PLANS[p].tagline}</p>
              <p className="mt-12 flex items-baseline gap-3 border-t border-cream/10 pt-6">
                <span className="font-display text-[72px] leading-none sm:text-[88px]">{PLANS[p].price}</span>
                <span className="text-[15px] text-cream-3">+ VAT, per report</span>
              </p>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
