import { Nav } from "@/components/Nav";
import { RunView } from "@/components/run/RunView";
import { DEMO_CASES } from "@/lib/demo";

export const metadata = { title: "Would Orbis have stopped Starbucks? · LaunchLab" };

export default function DemoPage() {
  const d = DEMO_CASES["starbucks-au-2000"];
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_60%_at_20%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <RunView source={{ kind: "demo", caseId: "starbucks-au-2000", title: d.title, note: d.note }} />
    </main>
  );
}
