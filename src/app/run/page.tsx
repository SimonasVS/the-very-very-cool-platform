import { Nav } from "@/components/Nav";
import { RunView } from "@/components/run/RunView";

export const metadata = { title: "Orbis is checking · LaunchLab" };

export default function RunPage() {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_60%_at_20%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <RunView source={{ kind: "live" }} />
    </main>
  );
}
