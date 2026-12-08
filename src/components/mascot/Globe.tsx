"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/** Dim wireframe globe with market nodes that light up, echoing the hero clip. */
export function Globe({ radius = 1.6, lit = 6 }: { radius?: number; lit?: number }) {
  const g = useRef<THREE.Group>(null);
  const nodes = useMemo(() => {
    const out: { pos: THREE.Vector3; phase: number }[] = [];
    for (let i = 0; i < 26; i++) {
      const y = 1 - (i / 25) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      out.push({ pos: new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(radius * 1.005), phase: (i * 0.618) % 1 });
    }
    return out;
  }, [radius]);
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (g.current) g.current.rotation.y = t * 0.08;
    mats.current.forEach((m, i) => {
      if (!m) return;
      const on = i < lit ? 0.5 + 0.5 * Math.sin(t * 2 + nodes[i].phase * 6.28) : 0.05;
      m.emissiveIntensity = on * 2.5;
      m.opacity = 0.25 + on * 0.75;
    });
  });

  return (
    <group ref={g}>
      <mesh>
        <sphereGeometry args={[radius, 36, 24]} />
        <meshBasicMaterial color="#2a4cff" wireframe transparent opacity={0.18} />
      </mesh>
      <mesh>
        <sphereGeometry args={[radius * 0.985, 48, 32]} />
        <meshBasicMaterial color="#03103f" transparent opacity={0.55} />
      </mesh>
      {nodes.map((n, i) => (
        <mesh key={i} position={n.pos}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial
            ref={(m) => {
              if (m) mats.current[i] = m;
            }}
            color="#6fff00"
            emissive="#6fff00"
            transparent
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
