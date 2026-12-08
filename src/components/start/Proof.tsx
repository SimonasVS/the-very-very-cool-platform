import Link from "next/link";
import type { DemoPreview } from "@/lib/demo-preview";

const VERDICT_TEXT = { go: "Go", adapt: "Adapt", test_first: "Test first", kill: "Kill" } as const;
const VERDICT_TONE = { go: "text-cream", adapt: "text-amber", test_first: "text-amber", kill: "text-coral" } as const;
const SEVERITY: Record<string, { level: number; label: string; tone: string }> = {
  critical: { level: 4, label: "Critical", tone: "bg-coral" },
  high: { level: 3, label: "High", tone: "bg-amber" },
  medium: { level: 2, label: "Medium", tone: "bg-cream-2" },
  low: { level: 1, label: "Low", tone: "bg-cream-3" },
};
const money = (c: { min: number; max: number; currency: string }) =>
  `${c.currency} ${c.min.toLocaleString("en-AU")} to ${c.max.toLocaleString("en-AU")}`;

const STEPS = [
  "Orbis reads your plan and asks for what is missing",
  "Live research on habits, prices, rivals and rules",
  "Six analyses, then a critic that challenges them",
  "The verdict, and the tests to run first",
];

/** A four-step scale in a fixed column: how bad the risk is, read at a glance. */
function SeverityMeter({ severity }: { severity: string }) {
  const s = SEVERITY[severity] ?? SEVERITY.high;
  return (
    <div className="flex flex-col gap-2">
      <span className="flex gap-1" role="img" aria-label={`${s.label} risk`}>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 w-5 rounded-full ${i <= s.level ? s.tone : "bg-cream/12"}`} />
        ))}
      </span>
      <span className="text-[13px] text-cream-3">{s.label} risk</span>
    </div>
  );
}

/** Real output from the recorded Starbucks run, laid out like the report. */
export function Proof({ data }: { data: DemoPreview }) {
  const risks = [...data.risks].sort((a, b) => (SEVERITY[b.severity]?.level ?? 0) - (SEVERITY[a.severity]?.level ?? 0));
  return (
    <section id="how" className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12">
      <div className="grid gap-14 lg:grid-cols-[0.85fr_1.6fr] lg:gap-20">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="font-display text-[40px] leading-[1] sm:text-[56px]">What you get back</h2>
          <p className="mt-5 max-w-[420px] text-[16px] leading-relaxed text-cream-2">
            This is Orbis&apos;s real answer for a US coffee chain entering Australia in 2000, judged only on what was knowable then. {data.findings} findings from{" "}
            {data.sources.length} sources.
          </p>
          <ol className="mt-10 max-w-[420px] divide-y divide-cream/8 border-y border-cream/8">
            {STEPS.map((s, i) => (
              <li key={s} className="flex gap-4 py-3.5 text-[15px] text-cream">
                <span className="w-4 shrink-0 text-cream-3">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Link href="/demo" className="mt-10 inline-flex items-center gap-2 border-b-2 border-neon pb-1 text-[15px] font-medium text-cream transition-colors hover:text-neon">
            Replay the full run
          </Link>
        </div>

        <article aria-label="Sample report" className="border-t border-cream/15 pt-10">
          <p className="text-[13px] text-cream-3">Verdict, Starbucks in Australia, 2000</p>
          <div className="mt-3 grid gap-6 md:grid-cols-[auto_1fr] md:items-end md:gap-10">
            <p className={`font-display text-[64px] leading-[0.9] sm:text-[88px] ${VERDICT_TONE[data.verdict]}`}>{VERDICT_TEXT[data.verdict]}</p>
            <p className="max-w-[560px] text-[18px] leading-relaxed text-cream">{data.oneLiner}</p>
          </div>

          <div className="mt-16 flex items-baseline justify-between gap-6">
            <h3 className="text-[18px] font-semibold">The riskiest assumptions, and the cheap test for each</h3>
            <span className="hidden shrink-0 text-[13px] text-cream-3 sm:block">Worst first</span>
          </div>
          <ol className="mt-5 divide-y divide-cream/8 border-t border-cream/12">
            {risks.map((r) => (
              <li key={r.test.name} className="grid gap-5 py-8 md:grid-cols-[112px_1fr] md:gap-8">
                <SeverityMeter severity={r.severity} />
                <div>
                  <p className="text-[19px] font-semibold leading-snug">{r.test.name}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-cream-2">
                    <span className="text-cream-3">Assumes </span>
                    {r.assumption}
                  </p>
                  <dl className="mt-5 grid gap-x-10 gap-y-4 sm:grid-cols-[auto_auto_1fr]">
                    <div>
                      <dt className="text-[13px] text-cream-3">Costs</dt>
                      <dd className="mt-1 whitespace-nowrap text-[15px]">{money(r.test.costEstimate)}</dd>
                    </div>
                    <div>
                      <dt className="text-[13px] text-cream-3">Takes</dt>
                      <dd className="mt-1 whitespace-nowrap text-[15px]">{r.test.durationDays} days</dd>
                    </div>
                    <div>
                      <dt className="text-[13px] text-cream-3">Stop if</dt>
                      <dd className="mt-1 text-[15px] leading-relaxed text-cream-2">{r.test.killCriterion}</dd>
                    </div>
                  </dl>
                </div>
              </li>
            ))}
          </ol>

          <div className="border-t border-cream/12 pt-6">
            <h3 className="text-[13px] text-cream-3">Sources Orbis read</h3>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
              {data.sources.slice(0, 10).map((s) => (
                <li key={s.domain}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-cream-2 underline decoration-cream/20 underline-offset-4 transition-colors hover:text-cream hover:decoration-cream/60">
                    {s.domain}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}
