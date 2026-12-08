import type { Plan } from "@/components/plan";

/** Feature lists from Simon's plans sheet. `soon` marks features the demo does not have yet. */
export type PlanFeature = { name: string; detail: string; soon?: boolean };

export const PLAN_COPY: Record<Plan, { question: string; lede: string; withVat: string; intro?: string; features: PlanFeature[] }> = {
  full: {
    question: "Should we go?",
    lede: "Find the mistakes before you make them.",
    withVat: "180.29€ with 21% VAT",
    features: [
      { name: "Mistake finder", detail: "where your product may clash with local habits" },
      { name: "Cost of each mistake", detail: "estimated money at risk for your business" },
      { name: "Will work, will not work", detail: "a list with reasons", soon: true },
      { name: "Ask the chat", detail: "about your business and your results", soon: true },
      { name: "Competitor snapshot", detail: "in the new country", soon: true },
      { name: "Sources and confidence", detail: "on every finding" },
      { name: "What-if", detail: "change price or channel and compare", soon: true },
      { name: "Cheapest test", detail: "to run first" },
      { name: "A clear verdict", detail: "go, adapt, test first or stop" },
      { name: "5 re-tests", detail: "with a before and after comparison", soon: true },
      { name: "1 hour of human checking", detail: "before you get the report" },
      { name: "PDF report", detail: "to download" },
    ],
  },
  deep: {
    question: "How do we win there?",
    lede: "Turn the findings into action.",
    withVat: "603.79€ with 21% VAT",
    intro: "Everything in Fit check, plus",
    features: [
      { name: "Personal entry strategy", detail: "built on your goals and budget", soon: true },
      { name: "Financial check", detail: "upload your numbers, see what you can afford to risk", soon: true },
      { name: "Marketing strategy", detail: "who to target, what to say, where", soon: true },
      { name: "Test budget plan", detail: "spend more only when a test passes" },
      { name: "30-day action plan", detail: "with weekly tasks", soon: true },
      { name: "Result targets", detail: "the numbers that mean continue or stop" },
      { name: "Matched local contacts", detail: "distributors, agencies, creators", soon: true },
      { name: "Introductions", detail: "to contacts who agree to be connected", soon: true },
      { name: "Early reaction watch", detail: "what young customers say in the first days", soon: true },
      { name: "4 hours of human checking", detail: "before you get the plan" },
    ],
  },
};
