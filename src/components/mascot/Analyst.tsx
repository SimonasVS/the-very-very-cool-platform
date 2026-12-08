"use client";
/**
 * Orbis, the analyst: the template's chubby astronaut, rebuilt in three.js so
 * it can be posed, react to the analysis and be upgraded. Fit check = the
 * base analyst. Launch plan = the same analyst with gold reading glasses, a
 * lit antenna, a ring of orbiting data and a thinking lattice above the
 * helmet. Every upgrade grows in, never pops.
 */
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

export type Mood = "idle" | "thinking" | "happy" | "worried";

const NEON = new THREE.Color("#6fff00");
const SKY = new THREE.Color("#5ab8ff");
const damp = THREE.MathUtils.damp;

function useMaterials() {
  return useMemo(
    () => ({
      suit: new THREE.MeshPhysicalMaterial({ color: "#f3f5ff", roughness: 0.55, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color("#c9d4ff"), clearcoat: 0.25 }),
      trim: new THREE.MeshPhysicalMaterial({ color: "#dfe4f5", roughness: 0.4, metalness: 0.1, clearcoat: 0.6 }),
      gold: new THREE.MeshStandardMaterial({ color: "#f0b45a", metalness: 0.9, roughness: 0.25 }),
      face: new THREE.MeshStandardMaterial({ color: "#ff9a5c", emissive: new THREE.Color("#ff7a45"), emissiveIntensity: 0.55, roughness: 0.6 }),
      visor: new THREE.MeshPhysicalMaterial({ color: "#ffc4dd", roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.32, depthWrite: false }),
      ink: new THREE.MeshBasicMaterial({ color: "#3a1a14" }),
      blush: new THREE.MeshBasicMaterial({ color: "#ff5d73", transparent: true, opacity: 0.45 }),
      panel: new THREE.MeshStandardMaterial({ color: "#c7cde0", roughness: 0.5, metalness: 0.2 }),
      neon: new THREE.MeshStandardMaterial({ color: NEON, emissive: NEON, emissiveIntensity: 2, toneMapped: false }),
      coral: new THREE.MeshStandardMaterial({ color: "#ff5d73", emissive: new THREE.Color("#ff5d73"), emissiveIntensity: 1.2, toneMapped: false }),
      sky: new THREE.MeshStandardMaterial({ color: SKY, emissive: SKY, emissiveIntensity: 1.4, toneMapped: false }),
    }),
    [],
  );
}

export function Analyst({ deep = false, mood = "idle", wave = false }: { deep?: boolean; mood?: Mood; wave?: boolean }) {
  const m = useMaterials();
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const openEyes = useRef<THREE.Group>(null);
  const smileEyes = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const deepParts = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const lattice = useRef<THREE.Mesh>(null);
  const antennaTip = useRef<THREE.MeshStandardMaterial>(null);
  const deepAmount = useRef(deep ? 1 : 0);
  const blink = useRef({ next: 2.2, t: 0 });

  const dataCubes = useMemo(
    () => Array.from({ length: 16 }, (_, i) => ({ angle: (i / 16) * Math.PI * 2, size: 0.03 + ((i * 37) % 5) * 0.01, y: Math.sin(i * 1.7) * 0.05 })),
    [],
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const d = (deepAmount.current = damp(deepAmount.current, deep ? 1 : 0, 3.2, dt));
    if (root.current) root.current.position.y = Math.sin(t * 1.2) * 0.06;
    if (head.current) {
      const tilt = mood === "thinking" ? 0.14 + Math.sin(t * 1.6) * 0.05 : mood === "worried" ? -0.06 : 0;
      head.current.rotation.y = damp(head.current.rotation.y, state.pointer.x * 0.5, 4, dt);
      head.current.rotation.x = damp(head.current.rotation.x, -state.pointer.y * 0.25, 4, dt);
      head.current.rotation.z = damp(head.current.rotation.z, tilt, 3, dt);
    }
    // Eyes: happy = closed smiling arcs, otherwise open ovals that blink.
    const happy = mood === "happy";
    if (smileEyes.current) smileEyes.current.visible = happy;
    if (openEyes.current) {
      openEyes.current.visible = !happy;
      const b = blink.current;
      b.t += dt;
      let open = 1;
      if (b.t > b.next) {
        const k = (b.t - b.next) / 0.14;
        open = k < 1 ? Math.abs(1 - 2 * k) : 1;
        if (k >= 1) {
          b.t = 0;
          b.next = 2.2 + ((t * 7.31) % 2.5);
        }
      }
      openEyes.current.scale.y = Math.max(0.1, open * (mood === "worried" ? 0.7 : 1));
    }
    if (mouth.current) mouth.current.scale.x = damp(mouth.current.scale.x, mood === "worried" ? 0.6 : mood === "thinking" ? 0.4 : 1, 6, dt);
    // Arms: gentle sway; a wave on the right arm when greeting.
    if (armR.current) armR.current.rotation.z = damp(armR.current.rotation.z, wave ? 2.3 + Math.sin(t * 9) * 0.35 : 0.35 + Math.sin(t * 1.2) * 0.05, 6, dt);
    if (armL.current) armL.current.rotation.z = damp(armL.current.rotation.z, mood === "thinking" ? -1.9 : -0.35 - Math.sin(t * 1.2) * 0.05, 5, dt);
    if (deepParts.current) {
      const s = THREE.MathUtils.smoothstep(d, 0, 1);
      deepParts.current.scale.setScalar(0.001 + s);
      deepParts.current.visible = d > 0.01;
    }
    if (ring.current) ring.current.rotation.y = t * 0.55;
    if (lattice.current) {
      lattice.current.rotation.y = t * 0.8;
      lattice.current.rotation.x = t * 0.35;
      lattice.current.position.y = 1.08 + Math.sin(t * 2) * 0.04;
    }
    if (antennaTip.current) antennaTip.current.emissiveIntensity = 0.5 + d * (2.4 + Math.sin(t * 5) * 0.6);
  });

  return (
    <group ref={root}>
      {/* Body */}
      <mesh material={m.suit} position={[0, -0.78, 0]} scale={[0.6, 0.62, 0.5]}>
        <sphereGeometry args={[1, 64, 48]} />
      </mesh>
      {/* Belt seam */}
      <mesh material={m.trim} position={[0, -0.98, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 1]}>
        <torusGeometry args={[0.52, 0.025, 12, 64]} />
      </mesh>
      {/* Chest panel */}
      <group position={[0, -0.62, 0.46]} rotation={[-0.12, 0, 0]}>
        <RoundedBox args={[0.42, 0.26, 0.06]} radius={0.03} smoothness={4} material={m.panel} />
        <mesh position={[-0.12, -0.05, 0.035]} material={m.coral}>
          <cylinderGeometry args={[0.03, 0.03, 0.02, 20]} />
        </mesh>
        <mesh position={[0.1, 0.05, 0.035]} material={m.neon} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.02, 20]} />
        </mesh>
        <mesh position={[0.02, 0.05, 0.035]} material={m.sky}>
          <boxGeometry args={[0.07, 0.035, 0.02]} />
        </mesh>
      </group>
      {/* Legs */}
      {[-0.24, 0.24].map((x) => (
        <group key={x} position={[x, -1.35, 0.02]}>
          <mesh material={m.suit}>
            <capsuleGeometry args={[0.17, 0.16, 12, 24]} />
          </mesh>
          <mesh material={m.trim} position={[0, -0.2, 0.05]} scale={[1, 0.55, 1.25]}>
            <sphereGeometry args={[0.19, 32, 24]} />
          </mesh>
        </group>
      ))}
      {/* Arms: pivot at the shoulder */}
      <group ref={armR} position={[0.5, -0.5, 0]}>
        <mesh material={m.suit} position={[0, -0.26, 0]}>
          <capsuleGeometry args={[0.13, 0.3, 12, 24]} />
        </mesh>
        <mesh material={m.gold} position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.135, 0.018, 10, 32]} />
        </mesh>
        <mesh material={m.suit} position={[0, -0.52, 0]}>
          <sphereGeometry args={[0.15, 32, 24]} />
        </mesh>
      </group>
      <group ref={armL} position={[-0.5, -0.5, 0]}>
        <mesh material={m.suit} position={[0, -0.26, 0]}>
          <capsuleGeometry args={[0.13, 0.3, 12, 24]} />
        </mesh>
        <mesh material={m.gold} position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.135, 0.018, 10, 32]} />
        </mesh>
        <mesh material={m.suit} position={[0, -0.52, 0]}>
          <sphereGeometry args={[0.15, 32, 24]} />
        </mesh>
      </group>
      {/* Neck collar */}
      <mesh material={m.trim} position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.42, 0.07, 16, 64]} />
      </mesh>

      <group ref={head} position={[0, 0.34, 0]}>
        {/* Helmet shell */}
        <mesh material={m.suit} scale={[1, 0.94, 0.8]}>
          <sphereGeometry args={[0.66, 64, 48]} />
        </mesh>
        {/* Face glow behind the visor */}
        <mesh material={m.face} position={[0, -0.03, 0.27]} scale={[0.9, 0.64, 0.6]}>
          <sphereGeometry args={[0.52, 48, 32]} />
        </mesh>
        {/* Visor rim */}
        <mesh material={m.trim} position={[0, -0.03, 0.4]} scale={[1, 0.74, 1]}>
          <torusGeometry args={[0.5, 0.05, 16, 64]} />
        </mesh>
        {/* Glass visor */}
        <mesh material={m.visor} position={[0, -0.03, 0.22]} scale={[0.97, 0.71, 0.78]}>
          <sphereGeometry args={[0.52, 48, 32]} />
        </mesh>
        {/* Face */}
        <group position={[0, -0.03, 0.585]}>
          <group ref={openEyes}>
            {[-0.14, 0.14].map((x) => (
              <mesh key={x} material={m.ink} position={[x, 0.04, 0]} scale={[0.7, 1, 0.4]}>
                <sphereGeometry args={[0.05, 20, 16]} />
              </mesh>
            ))}
          </group>
          <group ref={smileEyes}>
            {[-0.14, 0.14].map((x) => (
              <mesh key={x} material={m.ink} position={[x, 0.02, 0]}>
                <torusGeometry args={[0.045, 0.011, 8, 24, Math.PI]} />
              </mesh>
            ))}
          </group>
          <mesh ref={mouth} material={m.ink} position={[0, -0.055, 0]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.035, 0.01, 8, 24, Math.PI]} />
          </mesh>
          {[-0.24, 0.24].map((x) => (
            <mesh key={x} material={m.blush} position={[x, -0.04, -0.02]}>
              <circleGeometry args={[0.045, 24]} />
            </mesh>
          ))}
        </group>
        {/* Ear discs */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.64, -0.02, 0]} rotation={[0, 0, (s * Math.PI) / 2]}>
            <mesh material={m.trim}>
              <cylinderGeometry args={[0.17, 0.17, 0.12, 32]} />
            </mesh>
            <mesh material={m.gold} position={[0, s * -0.065, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.02, 32]} />
            </mesh>
          </group>
        ))}
        {/* Antenna */}
        <mesh material={m.trim} position={[-0.28, 0.66, 0]} rotation={[0, 0, 0.35]}>
          <cylinderGeometry args={[0.014, 0.014, 0.22, 10]} />
        </mesh>
        <mesh position={[-0.32, 0.78, 0]}>
          <sphereGeometry args={[0.045, 20, 20]} />
          <meshStandardMaterial ref={antennaTip} color={NEON} emissive={NEON} emissiveIntensity={0.5} toneMapped={false} />
        </mesh>

        {/* Launch plan upgrades */}
        <group ref={deepParts}>
          <group position={[0, 0.01, 0.66]}>
            {[-0.15, 0.15].map((x) => (
              <mesh key={x} material={m.gold} position={[x, 0, 0]}>
                <torusGeometry args={[0.1, 0.012, 12, 40]} />
              </mesh>
            ))}
            <mesh material={m.gold}>
              <boxGeometry args={[0.1, 0.014, 0.014]} />
            </mesh>
          </group>
          <mesh ref={lattice} position={[0, 1.08, 0]}>
            <icosahedronGeometry args={[0.17, 1]} />
            <meshStandardMaterial color={NEON} emissive={NEON} emissiveIntensity={1.4} wireframe toneMapped={false} />
          </mesh>
          <group ref={ring} rotation={[0.3, 0, 0.18]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.98, 0.006, 8, 140]} />
              <meshStandardMaterial color={SKY} emissive={SKY} emissiveIntensity={1.2} toneMapped={false} transparent opacity={0.7} />
            </mesh>
            {dataCubes.map((c, i) => (
              <mesh key={i} material={i % 3 ? m.sky : m.neon} position={[Math.cos(c.angle) * 0.98, c.y, Math.sin(c.angle) * 0.98]} rotation={[c.angle, c.angle, 0]}>
                <boxGeometry args={[c.size, c.size, c.size]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}
