import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { RunView } from "@/components/run/RunView";
import { DEMO_CASES, isDemoCase } from "@/lib/demo";

export async function generateMetadata({ params }: { params: Promise<{ case: string }> }) {
  const { case: id } = await params;
  return { title: `${isDemoCase(id) ? DEMO_CASES[id].title : "Demo"} · Pre-Game` };
}

export function generateStaticParams() {
  return Object.keys(DEMO_CASES).map((c) => ({ case: c }));
}

export default async function DemoCasePage({ params }: { params: Promise<{ case: string }> }) {
  const { case: id } = await params;
  if (!isDemoCase(id)) notFound();
  const d = DEMO_CASES[id];
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_60%_at_20%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <RunView source={{ kind: "demo", caseId: id, title: d.title, note: d.note }} />
    </main>
  );
}
