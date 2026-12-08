import { Suspense } from "react";
import { CheckFlow } from "@/components/check/CheckFlow";
import { Nav } from "@/components/Nav";

export const metadata = { title: "Check what Orbis understood · LaunchLab" };

export default function CheckPage() {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_60%_at_80%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <Suspense>
        <CheckFlow />
      </Suspense>
    </main>
  );
}
