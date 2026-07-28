"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from "three";
import { getPetalSprite } from "./leafTexture";

/**
 * CONFETTI — a one-shot petal/leaf burst for celebrations (the ramp "Full Send",
 * journey completion). Fires when `trigger` increments: N sprites launch up &
 * out from `origin`, fall under gravity, and fade over ~1.6s. Deterministic-ish
 * randomness is fine here (purely cosmetic, one-shot).
 */
const N = 90;
const PALETTE: [number, number, number][] = [
  [0.95, 0.78, 0.29], // gold
  [0.9, 0.35, 0.24], // rust
  [0.86, 0.5, 0.72], // pink
  [1.0, 1.0, 1.0], // white
];

export default function Confetti({ trigger, origin }: { trigger: number; origin: [number, number, number] }) {
  const ref = useRef<Points>(null);
  const vel = useMemo(() => new Float32Array(N * 3), []);
  const life = useRef(0);
  const active = useRef(false);

  const geom = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  useEffect(() => () => geom.dispose(), [geom]);

  useEffect(() => {
    if (!trigger) return; // trigger starts at 0 → don't fire on mount
    const pos = geom.getAttribute("position") as BufferAttribute;
    const col = geom.getAttribute("color") as BufferAttribute;
    for (let i = 0; i < N; i++) {
      pos.setXYZ(i, origin[0], origin[1], origin[2]);
      const a = Math.random() * Math.PI * 2;
      const up = 4.5 + Math.random() * 4.5;
      const out = 1.5 + Math.random() * 3.5;
      vel[i * 3] = Math.cos(a) * out;
      vel[i * 3 + 1] = up;
      vel[i * 3 + 2] = Math.sin(a) * out;
      const c = PALETTE[(Math.random() * PALETTE.length) | 0];
      col.setXYZ(i, c[0], c[1], c[2]);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    life.current = 0;
    active.current = true;
    if (ref.current) ref.current.visible = true;
    // origin/vel are refs; trigger is the intended dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  useFrame((_, dt) => {
    if (!active.current || !ref.current) return;
    const d = Math.min(dt, 0.05);
    life.current += d;
    const pos = geom.getAttribute("position") as BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < N; i++) {
      vel[i * 3 + 1] -= 9.8 * d; // gravity
      arr[i * 3] += vel[i * 3] * d;
      arr[i * 3 + 1] += vel[i * 3 + 1] * d;
      arr[i * 3 + 2] += vel[i * 3 + 2] * d;
    }
    pos.needsUpdate = true;
    const mat = ref.current.material as PointsMaterial;
    mat.opacity = Math.max(0, 1 - life.current / 1.6);
    if (life.current > 1.6) {
      active.current = false;
      ref.current.visible = false;
    }
  });

  return (
    <points ref={ref} geometry={geom} visible={false} frustumCulled={false}>
      <pointsMaterial map={getPetalSprite()} size={0.5} sizeAttenuation vertexColors transparent depthWrite={false} alphaTest={0.1} />
    </points>
  );
}
