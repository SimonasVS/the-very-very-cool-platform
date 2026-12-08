"use client";
import dynamic from "next/dynamic";

/** Client-only 3D mascot. A soft glow holds its place while three.js loads. */
export const Mascot = dynamic(() => import("./MascotStage"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-full bg-[radial-gradient(circle,rgba(90,184,255,0.18),transparent_60%)]" />,
});
