"use client";
/**
 * The Launch plan upgrade drawn around the real Orbis footage: an orbiting
 * ring of data that passes behind and in front of him, and a thinking
 * lattice above his helmet. Rendered twice, clipped at z = 0, so the back
 * half sits under the video and the front half over it.
 */
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const NEON = new THREE.Color("#6fff00");
const SKY = new THREE.Color("#5ab8ff");
const GOLD = new THREE.Color("#ffc76b");

function Rig({ half, on }: { half: "front" | "back"; on: boolean }) {
  const ring = useRef<THREE.Group>(null);
  const lattice = useRef<THREE.Mesh>(null);
  const root = useRef<THREE.Group>(null);
  const amount = useRef(on ? 1 : 0);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, half === "front" ? 1 : -1), 0), [half]);
  const mats = useMemo(() => {
    const m = (c: THREE.Color, i = 1.6, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, toneMapped: false, clippingPlanes: [plane], transparent: true, ...extra });
    return { neon: m(NEON), sky: m(SKY), gold: m(GOLD, 1.2), track: m(SKY, 1, { opacity: 0.55 }), wire: m(NEON, 1.4, { wireframe: true, clippingPlanes: [] }) };
  }, [plane]);
  const cubes = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * Math.PI * 2, s: 0.035 + ((i * 37) % 5) * 0.012, y: Math.sin(i * 1.7) * 0.06 })), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    amount.current = THREE.MathUtils.damp(amount.current, on ? 1 : 0, 3, dt);
    const s = THREE.MathUtils.smoothstep(amount.current, 0, 1);
    if (root.current) {
      root.current.scale.setScalar(0.001 + s);
      root.current.visible = amount.current > 0.01;
    }
    if (ring.current) ring.current.rotation.y = t * 0.5;
    if (lattice.current) {
      lattice.current.rotation.set(t * 0.35, t * 0.8, 0);
      lattice.current.position.y = 1.38 + Math.sin(t * 2) * 0.05;
    }
    Object.values(mats).forEach((m) => (m.opacity = (m === mats.track ? 0.55 : 1) * s));
  });

  return (
    <group ref={root}>
      <group ref={ring} position={[0, 0.1, 0]} rotation={[0.28, 0, 0.12]}>
        <mesh material={mats.track} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.25, 0.008, 8, 160]} />
        </mesh>
        {cubes.map((c, i) => (
          <mesh key={i} material={i % 4 === 0 ? mats.neon : i % 4 === 1 ? mats.gold : mats.sky} position={[Math.cos(c.a) * 1.25, c.y, Math.sin(c.a) * 1.25]} rotation={[c.a, c.a, 0]}>
            <boxGeometry args={[c.s, c.s, c.s]} />
          </mesh>
        ))}
      </group>
      {half === "front" && (
        <mesh ref={lattice} material={mats.wire} position={[0, 1.38, 0]}>
          <icosahedronGeometry args={[0.22, 1]} />
        </mesh>
      )}
    </group>
  );
}

export default function DeepRig({ half, on, className = "" }: { half: "front" | "back"; on: boolean; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <Canvas camera={{ position: [0, 0.4, 5], fov: 38 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, localClippingEnabled: true }}>
        <ambientLight intensity={0.6} />
        <Rig half={half} on={on} />
      </Canvas>
    </div>
  );
}
