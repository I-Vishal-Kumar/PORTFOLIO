"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshStandardMaterial,
} from "three";
import { applyCrush } from "@/lib/world/tracks";

/**
 * Procedural mushrooms (replaces the toy-like Kenney GLBs). Placement follows the
 * WORLD_FIX_PLAN rule: mushrooms grow in RINGS at tree feet (shaded ground), never
 * alone in the open. A ring = one species (shared cap colour); caps are flattened
 * domes with a cream stem, per-shroom size/tone/tilt variation. Two instanced
 * meshes total (stems + caps).
 */

interface Placed {
  x: number;
  z: number;
  rot: number;
  s: number;
  tone: number;
}
interface Shroom {
  x: number;
  z: number;
  capR: number;
  stemH: number;
  tiltX: number;
  tiltZ: number;
  species: number;
  tone: number;
}

const CAP_COLORS = ["#b0522f", "#c9a06a", "#8a6d4e", "#a34d42"];
const TAU = Math.PI * 2;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeShrooms(trees: Placed[]): Shroom[] {
  const r = rng(0xf06611);
  const out: Shroom[] = [];
  for (const t of trees) {
    if (r() < 0.45) continue; // ~half the trees host a ring
    const species = (r() * CAP_COLORS.length) | 0;
    const n = 3 + ((r() * 4) | 0);
    const a0 = r() * TAU;
    const span = 1.2 + r() * 1.8; // partial arc, not a perfect circle
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * span + (r() - 0.5) * 0.3;
      const rad = 1.1 + r() * 0.9;
      out.push({
        x: t.x + Math.cos(a) * rad,
        z: t.z + Math.sin(a) * rad,
        capR: 0.1 + r() * 0.13,
        stemH: 0.13 + r() * 0.2,
        tiltX: (r() - 0.5) * 0.3,
        tiltZ: (r() - 0.5) * 0.3,
        species,
        tone: 0.82 + r() * 0.36,
      });
    }
  }
  return out;
}

const stemGeo = (() => {
  const g = new CylinderGeometry(0.05, 0.07, 1, 6);
  g.translate(0, 0.5, 0);
  return g;
})();
const capGeo = (() => {
  const g = new IcosahedronGeometry(1, 1);
  g.scale(1, 0.58, 1);
  return g;
})();
const stemMat = new MeshStandardMaterial({ color: "#e6dcc4", roughness: 0.9, metalness: 0, flatShading: true });
const capMat = new MeshStandardMaterial({ roughness: 0.7, metalness: 0, flatShading: true });
// flatten when the kart drives over them (samples the tire-tracks RT)
applyCrush(stemMat, 0.8);
applyCrush(capMat, 0.8);

export default function Mushrooms({ trees }: { trees: Placed[] }) {
  const stemRef = useRef<InstancedMesh>(null);
  const capRef = useRef<InstancedMesh>(null);
  const shrooms = useMemo(() => makeShrooms(trees), [trees]);

  useLayoutEffect(() => {
    const stems = stemRef.current;
    const caps = capRef.current;
    if (!stems || !caps) return;
    const d = new Object3D();
    const c = new Color();
    const palette = CAP_COLORS.map((h) => new Color(h));
    shrooms.forEach((s, i) => {
      const w = 0.6 + s.capR * 2.4;
      d.position.set(s.x, 0, s.z);
      d.rotation.set(s.tiltX, 0, s.tiltZ);
      d.scale.set(w, s.stemH, w);
      d.updateMatrix();
      stems.setMatrixAt(i, d.matrix);
      d.position.set(s.x + s.tiltZ * s.stemH * 0.5, s.stemH * 0.92, s.z + s.tiltX * s.stemH * 0.5);
      d.scale.setScalar(s.capR);
      d.updateMatrix();
      caps.setMatrixAt(i, d.matrix);
      caps.setColorAt(i, c.copy(palette[s.species]).multiplyScalar(s.tone));
    });
    stems.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  }, [shrooms]);

  return (
    <group>
      <instancedMesh ref={stemRef} args={[stemGeo, stemMat, shrooms.length]} frustumCulled={false} />
      <instancedMesh ref={capRef} args={[capGeo, capMat, shrooms.length]} frustumCulled={false} />
    </group>
  );
}
