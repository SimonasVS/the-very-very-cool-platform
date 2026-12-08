import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { RunView } from "@/components/run/RunView";
import { DEMO_CASES, isDemoCase } from "@/lib/demo";

export const metadata = { title: "Watch a real case · Pre-Game" };

export function generateStaticParams() {
  return Object.keys(DEMO_CASES).map((c) => ({ case: c }));
}

async function Body({ params }: { params: Promise<{ case: string }> }) {
  const { case: id } = await params;
  if (!isDemoCase(id)) notFound();
  const d = DEMO_CASES[id];
  return <RunView source={{ kind: "demo", caseId: id, title: d.title, note: d.note }} />;
}

export default function DemoCasePage(props: { params: Promise<{ case: string }> }) {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_60%_at_20%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <Suspense fallback={<div className="mx-auto max-w-[1200px] px-5 py-24 text-cream-3 sm:px-8 lg:px-12">Loading the case…</div>}>
        <Body {...props} />
      </Suspense>
    </main>
  );
}
