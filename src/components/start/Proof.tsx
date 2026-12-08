import Link from "next/link";
import type { DemoPreview } from "@/lib/demo-preview";

const VERDICT_TEXT = { go: "Go", adapt: "Adapt", test_first: "Test first", kill: "Kill" } as const;
const money = (c: { min: number; max: number; currency: string }) =>
  `${c.currency} ${c.min.toLocaleString("en-AU")}–${c.max.toLocaleString("en-AU")}`;

/** Real output from the recorded Starbucks run, laid out like the report. */
export function Proof({ data }: { data: DemoPreview }) {
  return (
    <section id="how" className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.6fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="font-display text-[40px] leading-[1] sm:text-[56px]">What you get back</h2>
          <p className="mt-5 max-w-[420px] text-sm leading-relaxed text-cream/65">
            This is Orbis&apos;s real answer for a US coffee chain entering Australia in 2000, judged only on what was knowable then. {data.findings} findings from {data.sources.length} sources.
          </p>
          <ol className="mt-8 space-y-4 text-sm text-cream/75">
            <li className="border-l border-cream/15 pl-4">Orbis reads your plan and asks for what is missing</li>
            <li className="border-l border-cream/15 pl-4">Live research on habits, prices, rivals and rules</li>
            <li className="border-l border-cream/15 pl-4">Six analyses, then a critic that challenges them</li>
            <li className="border-l border-cream/15 pl-4">The verdict, and the tests to run first</li>
          </ol>
          <Link href="/demo" className="mt-10 inline-flex items-center gap-2 border-b-2 border-neon pb-1 text-sm text-cream transition-colors hover:text-neon">
            Replay the full run
          </Link>
        </div>

        <div className="rounded-[28px] border border-cream/10 bg-navy-2/70 p-6 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.8)] sm:p-10">
          <div className="flex flex-wrap items-center gap-4 border-b border-cream/10 pb-8">
            <span className="rounded-full bg-amber px-5 py-2 font-display text-2xl text-navy">{VERDICT_TEXT[data.verdict]}</span>
            <p className="max-w-[560px] text-[15px] leading-relaxed text-cream/90">{data.oneLiner}</p>
          </div>

          <h3 className="mt-8 text-xs text-cream/50">The riskiest assumptions, and the cheap test for each</h3>
          <div className="mt-4 divide-y divide-cream/10">
            {data.risks.map((r) => (
              <div key={r.test.name} className="grid gap-3 py-6 md:grid-cols-[1.2fr_1fr]">
                <div>
                  <span className={`text-xs ${r.severity === "critical" ? "text-coral" : "text-amber"}`}>{r.severity === "critical" ? "Critical risk" : "High risk"}</span>
                  <p className="mt-1 font-display text-xl leading-tight">{r.test.name}</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                  <div>
                    <dt className="text-cream/45">Costs</dt>
                    <dd>{money(r.test.costEstimate)}</dd>
                  </div>
                  <div>
                    <dt className="text-cream/45">Takes</dt>
                    <dd>{r.test.durationDays} days</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-cream/45">Stop if</dt>
                    <dd className="text-cream/80">{r.test.killCriterion}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-cream/10 pt-6">
            <h3 className="text-xs text-cream/50">Sources Orbis read</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {data.sources.slice(0, 10).map((s) => (
                <li key={s.domain}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="block rounded-chip border border-cream/12 px-3 py-1.5 text-xs text-cream/70 transition-colors hover:border-sky hover:text-cream">
                    {s.domain}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
