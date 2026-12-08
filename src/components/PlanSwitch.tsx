"use client";
import { motion } from "motion/react";
import { type Plan, usePlan } from "./plan";

export const PLANS: Record<Plan, { name: string; price: string; tagline: string }> = {
  full: { name: "Fit check", price: "149€", tagline: "Will it fit, and what to test first" },
  deep: { name: "Launch plan", price: "499€", tagline: "The full plan to launch it there" },
};

export function PlanSwitch({ size = "md" }: { size?: "md" | "lg" }) {
  const { plan, setPlan } = usePlan();
  return (
    <div role="radiogroup" aria-label="Report" className="liquid-glass flex rounded-full p-1">
      {(Object.keys(PLANS) as Plan[]).map((p) => {
        const active = plan === p;
        return (
          <button
            key={p}
            role="radio"
            aria-checked={active}
            onClick={() => setPlan(p)}
            className={`relative rounded-full transition-colors duration-300 ${size === "lg" ? "px-6 py-3 text-sm" : "px-4 py-2 text-xs"} ${
              active ? "text-navy" : "text-cream/70 hover:text-cream"
            }`}
          >
            {active && (
              <motion.span
                layoutId="plan-pill"
                className="absolute inset-0 rounded-full bg-neon shadow-[0_0_24px_rgba(111,255,0,0.45)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative z-10 flex items-baseline gap-2 font-medium">
              {PLANS[p].name}
              <span className={active ? "text-navy/70" : "text-cream/40"}>{PLANS[p].price}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
