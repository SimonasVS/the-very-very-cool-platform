import { Orbis } from "@/components/mascot/Orbis";
import { Nav } from "@/components/Nav";

export const metadata = { title: "Orbis, video and 3D · LaunchLab" };

/** Side-by-side preview to choose between the cut-out video and the 3D model. */
export default function OrbisLab() {
  return (
    <main className="min-h-dvh">
      <Nav />
      <div className="mx-auto grid max-w-[1200px] gap-6 px-5 py-10 sm:grid-cols-2 sm:px-8">
        <figure className="rounded-panel border border-cream/8 bg-navy-2/50 p-6">
          <Orbis className="h-[520px]" />
          <figcaption className="mt-3 text-[13px] text-cream-3">Original video, cut out</figcaption>
        </figure>
        <figure className="rounded-panel border border-cream/8 bg-navy-2/50 p-6">
          <Orbis mode="3d" className="h-[520px]" />
          <figcaption className="mt-3 text-[13px] text-cream-3">3D model, follows the pointer</figcaption>
        </figure>
      </div>
    </main>
  );
}
