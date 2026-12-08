"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type Plan = "full" | "deep";
type Ctx = { plan: Plan; setPlan: (p: Plan) => void };
const PlanContext = createContext<Ctx>({ plan: "full", setPlan: () => {} });

/** Which report the user is buying: Full or Deep. Deep makes the analyst visibly smarter. */
export function PlanProvider({ children }: { children: React.ReactNode }) {
  const [plan, setPlanState] = useState<Plan>("full");
  useEffect(() => {
    const saved = localStorage.getItem("launchlab:plan");
    if (saved === "deep" || saved === "full") setPlanState(saved);
  }, []);
  const setPlan = (p: Plan) => {
    setPlanState(p);
    localStorage.setItem("launchlab:plan", p);
  };
  return <PlanContext.Provider value={{ plan, setPlan }}>{children}</PlanContext.Provider>;
}

export const usePlan = () => useContext(PlanContext);
