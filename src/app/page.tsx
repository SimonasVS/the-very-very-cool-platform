import { Nav } from "@/components/Nav";
import { StartHero } from "@/components/start/StartHero";
import { Proof } from "@/components/start/Proof";
import { DemoTeaser, Pricing } from "@/components/start/Sections";
import { loadDemoPreview } from "@/lib/demo-preview";

export default function Home() {
  const demo = loadDemoPreview();
  return (
    <main className="relative overflow-x-clip bg-[radial-gradient(120%_80%_at_70%_0%,#0a1c6b_0%,#010828_55%)]">
      <Nav />
      <StartHero demo={demo} />
      {demo && <Proof data={demo} />}
      <DemoTeaser />
      <Pricing />
      <footer className="mx-auto w-full max-w-[1600px] px-5 pb-12 pt-6 text-xs text-cream/40 sm:px-8 lg:px-12">
        Pre-Game · built at CoFoundry by Team Tema Hack
      </footer>
    </main>
  );
}
