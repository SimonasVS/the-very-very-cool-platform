"use client";
/**
 * Orbis, from the original footage: a transparent-background cut of the
 * template's video. Launch plan wraps him in the 3D data ring and lattice.
 * Safari cannot play transparent WebM, so it gets the still cutout.
 */
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePlan } from "../plan";

const DeepRig = dynamic(() => import("./DeepRig"), { ssr: false });

export function Orbis({ className = "" }: { className?: string }) {
  const { plan } = usePlan();
  const deep = plan === "deep";
  const [canAlphaVideo, setCanAlphaVideo] = useState(true);
  useEffect(() => {
    const ua = navigator.userAgent;
    setCanAlphaVideo(!(/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)));
  }, []);

  return (
    <div className={`relative ${className}`}>
      {/* Launch plan aura */}
      <div
        className={`absolute left-1/2 top-[38%] h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-1000 ${deep ? "opacity-100" : "opacity-0"}`}
        style={{ background: "radial-gradient(circle, rgba(111,255,0,0.28), rgba(90,184,255,0.18) 45%, transparent 70%)" }}
      />
      <DeepRig half="back" on={deep} className="absolute inset-0" />
      {canAlphaVideo ? (
        <video className="relative h-full w-full object-contain" src="/orbis/orbis.webm" poster="/orbis/orbis-still.png" autoPlay loop muted playsInline aria-label="Orbis, the LaunchLab analyst" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="relative h-full w-full object-contain" src="/orbis/orbis-still.png" alt="Orbis, the LaunchLab analyst" />
      )}
      <DeepRig half="front" on={deep} className="pointer-events-none absolute inset-0" />
      {/* Soft floor shadow */}
      <div className="absolute bottom-[4%] left-1/2 h-6 w-[38%] -translate-x-1/2 rounded-[50%] bg-black/45 blur-xl" />
    </div>
  );
}
