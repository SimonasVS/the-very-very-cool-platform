"use client";
import { Environment, Float, Lightformer, Sparkles } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { usePlan } from "../plan";
import { Analyst, type Mood } from "./Analyst";
import { Globe } from "./Globe";

/** A self-contained 3D scene: the analyst, optionally in front of the globe. */
export default function MascotStage({ mood = "idle", globe = true, wave = false, className = "" }: { mood?: Mood; globe?: boolean; wave?: boolean; className?: string }) {
  const { plan } = usePlan();
  return (
    <div className={className} aria-hidden="true">
      <Canvas camera={{ position: [0, 0.2, 5.2], fov: 36 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <Suspense fallback={null}>
          <ambientLight intensity={0.35} />
          <directionalLight position={[3, 4, 5]} intensity={1.6} />
          <pointLight position={[-3, -1, 2]} intensity={6} color="#6fff00" distance={6} />
          <pointLight position={[2.5, 1.5, -2]} intensity={10} color="#2a4cff" distance={8} />
          <Environment resolution={64}>
            <Lightformer intensity={2} position={[0, 3, 4]} scale={[6, 2, 1]} />
            <Lightformer intensity={0.8} color="#5ab8ff" position={[-4, 0, 1]} scale={[2, 6, 1]} />
          </Environment>
          {globe && (
            <group position={[1.6, 0.1, -1.8]}>
              <Globe radius={1.75} />
            </group>
          )}
          <Float speed={1.4} rotationIntensity={0.15} floatIntensity={0.2}>
            <group position={[0.15, 0, 0]} scale={0.95}>
              <Analyst deep={plan === "deep"} mood={mood} wave={wave} />
            </group>
          </Float>
          <Sparkles count={40} scale={[6, 4, 3]} size={2} speed={0.3} color="#eff4ff" opacity={0.5} />
        </Suspense>
      </Canvas>
    </div>
  );
}
