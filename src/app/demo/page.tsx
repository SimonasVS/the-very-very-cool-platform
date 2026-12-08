import { existsSync } from "node:fs";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { DEMO_CASES, type DemoCaseId, cassettePath } from "@/lib/demo";

export const metadata = { title: "Would Orbis have stopped them? · Pre-Game" };

const OUTCOME: Record<DemoCaseId, string> = {
  "starbucks-au-2000": "Closed 61 of its 84 stores in 2008",
  "walmart-de-1997": "Sold its 85 German stores and left in 2006",
  "home-depot-cn-2006": "Closed its last big-box stores in China in 2012",
};

export default function DemoPage() {
  const cases = (Object.keys(DEMO_CASES) as DemoCaseId[]).map((id) => ({ id, ...DEMO_CASES[id], ready: existsSync(cassettePath(id)) }));
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_60%_at_20%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <section className="mx-auto w-full max-w-[1200px] px-5 pb-24 pt-16 sm:px-8 lg:px-12">
        <h1 className="font-display text-[48px] leading-[1] sm:text-[72px]">Would Orbis have stopped them?</h1>
        <p className="mt-5 max-w-[560px] text-[17px] leading-relaxed text-cream-2">
          Three real launches that went wrong. Orbis gets the plan as it might have looked at the time, with no hindsight, and you watch the recorded analysis play back. Free.
        </p>
        <ul className="mt-14 border-t border-cream/10">
          {cases.map((c, i) => {
            const row = (
              <>
                <span className="text-[14px] tabular-nums text-cream-3">0{i + 1}</span>
                <span>
                  <span className="block text-[22px] font-semibold leading-snug text-cream sm:text-[26px]">{c.title}</span>
                  <span className="mt-1.5 block text-[15px] text-cream-3">What happened: {OUTCOME[c.id]}</span>
                </span>
                {c.ready ? (
                  <span className="flex items-center gap-2 text-[15px] font-medium text-cream transition-colors group-hover:text-neon">
                    Watch <ArrowRight size={16} />
                  </span>
                ) : (
                  <span className="rounded-tag border border-cream/12 px-2 py-0.5 text-[12px] text-cream-3">Coming soon</span>
                )}
              </>
            );
            const cls = "group grid grid-cols-[40px_1fr_auto] items-center gap-6 border-b border-cream/10 py-8";
            return (
              <li key={c.id}>
                {c.ready ? (
                  <Link href={`/demo/${c.id}`} className={cls}>
                    {row}
                  </Link>
                ) : (
                  <div className={`${cls} opacity-70`}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
