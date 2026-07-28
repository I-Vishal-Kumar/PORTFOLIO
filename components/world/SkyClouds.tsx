"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, IcosahedronGeometry, MeshStandardMaterial } from "three";

/**
 * Low-poly drifting clouds — clusters of flattened blobs high in the sky,
 * slowly rotating around the world so they drift. Cohesive with the rest of the
 * low-poly garden (vs. drei's transparent volumetric clouds). Count + colour are
 * per season (sparse + light on clear nights, heavy + dark in monsoon).
 */

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function SkyClouds({ color, count }: { color: string; count: number }) {
  const ref = useRef<Group>(null);

  const geo = useMemo(() => new IcosahedronGeometry(1, 0), []);
  useEffect(() => () => geo.dispose(), [geo]);

  const mat = useMemo(
    () => new MeshStandardMaterial({ color, flatShading: true, roughness: 1, transparent: true, opacity: 0.9, fog: false }),
    [color],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  const clusters = useMemo(() => {
    const rnd = rng(0xc10d11);
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + rnd() * 0.6;
      const r = 95 + rnd() * 75;
      return { x: Math.cos(a) * r, y: 34 + rnd() * 22, z: Math.sin(a) * r, s: 6 + rnd() * 9, rot: rnd() * Math.PI };
    });
  }, [count]);

  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.005; // gentle drift
  });

  return (
    <group ref={ref}>
      {clusters.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} rotation={[0, c.rot, 0]} scale={[c.s, c.s * 0.5, c.s]}>
          <mesh geometry={geo} material={mat} />
          <mesh geometry={geo} material={mat} position={[1.1, -0.1, 0.2]} scale={0.7} />
          <mesh geometry={geo} material={mat} position={[-1.1, -0.05, -0.2]} scale={0.75} />
          <mesh geometry={geo} material={mat} position={[0.3, 0.2, 0.8]} scale={0.6} />
        </group>
      ))}
    </group>
  );
}
