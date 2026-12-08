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
    <div role="radiogroup" aria-label="Report" className="flex rounded-btn border border-cream/10 bg-navy-2 p-1">
      {(Object.keys(PLANS) as Plan[]).map((p) => {
        const active = plan === p;
        return (
          <button
            key={p}
            role="radio"
            aria-checked={active}
            onClick={() => setPlan(p)}
            className={`relative rounded-tag transition-colors duration-300 ${size === "lg" ? "px-6 py-3 text-sm" : "px-3 py-2 text-xs sm:px-4"} ${
              active ? "text-navy" : "text-cream/70 hover:text-cream"
            }`}
          >
            {active && (
              <motion.span
                layoutId="plan-pill"
                className="absolute inset-0 rounded-tag bg-cream"
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
            <span className="relative z-10 flex items-baseline gap-2 whitespace-nowrap font-medium">
              {PLANS[p].name}
              <span className={`${size === "md" ? "hidden sm:inline" : ""} ${active ? "text-navy/70" : "text-cream-3"}`}>{PLANS[p].price}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
