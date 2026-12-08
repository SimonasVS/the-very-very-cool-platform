"use client";
/**
 * Orbis, from the original footage: a transparent-background cut of the
 * template's video. Launch plan wraps him in the 3D data ring and lattice.
 * Safari cannot play transparent WebM, so it gets the still cutout, as do
 * people who ask for reduced motion.
 */
import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import { useSyncExternalStore } from "react";
import { usePlan } from "../plan";

const noop = () => () => {};
/** Every browser but Safari plays transparent WebM. Safari gets the animated WebP instead. */
const alphaVideoSupported = () => {
  const ua = navigator.userAgent;
  return !(/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua));
};
const DeepRig = dynamic(() => import("./DeepRig"), { ssr: false });
const Orbis3DScene = dynamic(() => import("./Orbis3DScene"), { ssr: false });

export function Orbis({ className = "", mode = "video" }: { className?: string; mode?: "video" | "3d" }) {
  const { plan } = usePlan();
  const deep = plan === "deep";
  const still = useReducedMotion();
  // Server and first paint use the still, so Safari never flashes a black video box.
  const canAlphaVideo = useSyncExternalStore(noop, alphaVideoSupported, () => false);
  const onClient = useSyncExternalStore(noop, () => true, () => false);

  return (
    // An absolute className must not be paired with "relative": then inset-0 does nothing and the 3D canvas falls back to 150px tall.
    <div className={/\b(absolute|fixed)\b/.test(className) ? className : `relative ${className}`}>
      <DeepRig half="back" on={deep} className="absolute inset-0" />
      {mode === "3d" ? (
        <Orbis3DScene className="relative h-full w-full" />
      ) : canAlphaVideo && !still ? (
        <video className="relative h-full w-full object-contain" src="/orbis/orbis.webm" poster="/orbis/orbis-still.png" autoPlay loop muted playsInline aria-label="Orbis, the Pre-Game analyst" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="relative h-full w-full object-contain"
          // Safari cannot play transparent WebM, but it does animate transparent WebP.
          src={onClient && !still ? "/orbis/orbis-anim.webp" : "/orbis/orbis-still.png"}
          alt="Orbis, the Pre-Game analyst"
        />
      )}
      <DeepRig half="front" on={deep} className="pointer-events-none absolute inset-0" />
      {/* Soft floor shadow */}
      <div className="absolute bottom-[4%] left-1/2 h-6 w-[38%] -translate-x-1/2 rounded-[50%] bg-black/45 blur-xl" />
    </div>
  );
}
