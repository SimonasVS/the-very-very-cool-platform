"use client";
/**
 * Orbis as a real 3D model (TRELLIS, from Simon's image). The texture carries
 * baked light, so materials are unlit. He sways within about ±30° of the
 * front, where the model is most faithful, and leans toward the pointer.
 */
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const URL_GLB = "/orbis/orbis.glb";

function Model() {
  const { scene } = useGLTF(URL_GLB);
  const group = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const model = useMemo(() => {
    const s = scene.clone(true);
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const src = m.material as THREE.MeshStandardMaterial;
        if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
        m.material = new THREE.MeshBasicMaterial({ map: src.map ?? null, color: src.map ? 0xffffff : src.color });
      }
    });
    return s;
  }, [scene]);

  useEffect(() => {
    const on = (e: PointerEvent) => {
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
    };
    window.addEventListener("pointermove", on);
    return () => window.removeEventListener("pointermove", on);
  }, []);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targetY = reduce ? 0 : Math.sin(t * 0.6) * 0.32 + pointer.current.x * 0.22;
    const targetX = reduce ? 0 : pointer.current.y * 0.08;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, THREE.MathUtils.clamp(targetY, -0.55, 0.55), 3, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 3, dt);
    g.position.y = reduce ? 0 : Math.sin(t * 1.4) * 0.025;
  });

  return (
    <group ref={group}>
      <primitive object={model} />
    </group>
  );
}

export default function Orbis3DScene({ className = "" }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas camera={{ position: [0, 0.05, 2.35], fov: 30 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true }} onCreated={({ gl }) => (gl.outputColorSpace = THREE.SRGBColorSpace)}>
        <Suspense fallback={null}>
          <Model />
        </Suspense>
      </Canvas>
    </div>
  );
}

useGLTF.preload(URL_GLB);
