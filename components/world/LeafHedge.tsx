"use client";

import { useLayoutEffect, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector3,
  Color,
  PlaneGeometry,
  IcosahedronGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
  DoubleSide,
} from "three";
import { getLeafAlpha } from "./leafTexture";

/**
 * Leaf-card bush cluster (ASSET_GUIDE §11 + scatter research). A natural GROUP of
 * bush-clumps (mixed big + small) spread in 2D — not a single-file line — each a
 * dark core + a dome of alpha leaf-cards (dense, with light top porosity) plus a
 * BASE SKIRT of low cards so the foliage meets the ground, a few brown TWIGS, and
 * small STONES scattered at the base for grounding. Everything instanced.
 */

interface Card {
  pos: [number, number, number];
  nrm: [number, number, number];
  scale: number;
  shade: number;
  spin: number;
}
interface Twig {
  base: [number, number, number];
  dir: [number, number, number];
  len: number;
}
interface Stone {
  pos: [number, number, number];
  scale: number;
  rot: number;
  tone: number;
}
interface Clump {
  x: number;
  y: number;
  z: number;
  r: number;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mixed big + small clumps spread in 2D (x along the row, real z depth) so the
// group reads as a natural cluster of bushes rather than a line.
function makeClumps(): Clump[] {
  const r = rng(0x5eed11);
  const out: Clump[] = [];
  let t = -2.0 + r() * 0.3;
  while (t < 2.0) {
    const rad = 0.72 + r() * 0.42;
    out.push({ x: t + (r() - 0.5) * 0.4, y: rad * 0.82, z: (r() - 0.5) * 1.7, r: rad });
    t += 0.95 + r() * 0.65;
  }
  const nSmall = 3 + Math.floor(r() * 3);
  for (let k = 0; k < nSmall; k++) {
    const rad = 0.42 + r() * 0.22;
    out.push({ x: (r() - 0.5) * 4.0, y: rad * 0.82, z: (r() - 0.5) * 1.95, r: rad });
  }
  return out;
}

const CLUMPS = makeClumps();

function makeCards(): Card[] {
  const r = rng(0xbee5ed);
  const out: Card[] = [];
  for (const cl of CLUMPS) {
    const nDome = Math.round(55 + cl.r * 62);
    for (let i = 0; i < nDome; i++) {
      const a = r() * Math.PI * 2;
      const v = Math.acos(1 - 1.5 * r()); // upper-biased dome (dense coverage)
      const sy = Math.cos(v);
      const sr = Math.sin(v);
      const heightFrac = sy * 0.5 + 0.5;
      if (heightFrac > 0.72 && r() < ((heightFrac - 0.72) / 0.28) * 0.6) continue; // top see-through
      const dx = Math.cos(a) * sr;
      const dz = Math.sin(a) * sr;
      const rad = cl.r * (0.82 + r() * 0.28);
      const px = cl.x + dx * rad;
      const py = cl.y + sy * rad;
      const pz = cl.z + dz * rad;
      const nx = dx + (r() - 0.5) * 0.5;
      const ny = sy + (r() - 0.5) * 0.35 + 0.1;
      const nz = dz + (r() - 0.5) * 0.5;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const scale = 0.34 + r() * 0.32;
      const shade = 0.55 + 0.5 * Math.min(1, Math.max(0, (py - 0.05) / 1.1)) + (r() - 0.5) * 0.1;
      out.push({ pos: [px, py, pz], nrm: [nx / nl, ny / nl, nz / nl], scale, shade, spin: r() * Math.PI * 2 });
    }
    // base skirt — low cards spreading out so foliage meets the ground (darker = AO)
    const nb = Math.round(cl.r * 20);
    for (let i = 0; i < nb; i++) {
      const a = r() * Math.PI * 2;
      const rr = cl.r * (0.72 + r() * 0.5);
      const px = cl.x + Math.cos(a) * rr;
      const pz = cl.z + Math.sin(a) * rr;
      const py = 0.07 + r() * 0.3;
      const nx = Math.cos(a) + (r() - 0.5) * 0.5;
      const ny = -0.05 + (r() - 0.5) * 0.4;
      const nz = Math.sin(a) + (r() - 0.5) * 0.5;
      const nl = Math.hypot(nx, ny, nz) || 1;
      out.push({ pos: [px, py, pz], nrm: [nx / nl, ny / nl, nz / nl], scale: 0.3 + r() * 0.3, shade: 0.42 + (r() - 0.5) * 0.12, spin: r() * Math.PI * 2 });
    }
  }
  return out;
}

function makeTwigs(): Twig[] {
  const r = rng(0x713a90);
  const out: Twig[] = [];
  for (const cl of CLUMPS) {
    const nt = 3 + Math.floor(r() * 2);
    for (let k = 0; k < nt; k++) {
      const base = new Vector3(cl.x + (r() - 0.5) * cl.r * 0.8, 0.04, cl.z + (r() - 0.5) * cl.r * 0.8);
      const ang = r() * Math.PI * 2;
      const top = new Vector3(
        cl.x + Math.cos(ang) * cl.r * (0.35 + r() * 0.4),
        cl.y + cl.r * (0.25 + r() * 0.45),
        cl.z + Math.sin(ang) * cl.r * (0.3 + r() * 0.35),
      );
      const dir = top.clone().sub(base);
      const len = dir.length();
      dir.normalize();
      out.push({ base: [base.x, base.y, base.z], dir: [dir.x, dir.y, dir.z], len });
    }
  }
  return out;
}

function makeStones(): Stone[] {
  const r = rng(0x57021e);
  const out: Stone[] = [];
  for (const cl of CLUMPS) {
    const ns = 1 + Math.floor(r() * 3);
    for (let k = 0; k < ns; k++) {
      const a = r() * Math.PI * 2;
      const rr = cl.r * (0.78 + r() * 0.7);
      out.push({ pos: [cl.x + Math.cos(a) * rr, 0.0, cl.z + Math.sin(a) * rr], scale: 0.08 + r() * 0.15, rot: r() * Math.PI * 2, tone: r() });
    }
  }
  return out;
}

const CARDS = makeCards();
const TWIGS = makeTwigs();
const STONES = makeStones();
const cardGeo = new PlaneGeometry(1, 1);
const coreGeo = new IcosahedronGeometry(1, 2);
const coreMat = new MeshStandardMaterial({ color: "#2a4d20", roughness: 1, metalness: 0 });
const twigGeo = (() => {
  const g = new CylinderGeometry(0.014, 0.035, 1, 5);
  g.translate(0, 0.5, 0);
  return g;
})();
const twigMat = new MeshStandardMaterial({ color: "#473320", roughness: 1, flatShading: true });
const stoneGeo = (() => {
  const g = new IcosahedronGeometry(1, 0);
  g.scale(1, 0.55, 1);
  return g;
})();
const stoneMat = new MeshStandardMaterial({ color: "#ffffff", roughness: 1, metalness: 0, flatShading: true });

let _cardMat: MeshStandardMaterial | null = null;
function cardMaterial() {
  if (!_cardMat) {
    _cardMat = new MeshStandardMaterial({
      alphaMap: getLeafAlpha(),
      alphaTest: 0.42,
      side: DoubleSide,
      roughness: 1,
      metalness: 0,
    });
  }
  return _cardMat;
}

export default function LeafHedge({ color }: { color: string }) {
  const cardsRef = useRef<InstancedMesh>(null);
  const twigsRef = useRef<InstancedMesh>(null);
  const stonesRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = cardsRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    const base = new Color(color);
    const q1 = new Quaternion();
    const q2 = new Quaternion();
    const zAxis = new Vector3(0, 0, 1);
    const nv = new Vector3();
    CARDS.forEach((p, i) => {
      d.position.set(p.pos[0], p.pos[1], p.pos[2]);
      nv.set(p.nrm[0], p.nrm[1], p.nrm[2]).normalize();
      q1.setFromUnitVectors(zAxis, nv);
      q2.setFromAxisAngle(nv, p.spin);
      d.quaternion.multiplyQuaternions(q2, q1);
      d.scale.setScalar(p.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      c.copy(base).multiplyScalar(p.shade);
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [color]);

  useLayoutEffect(() => {
    const tw = twigsRef.current;
    if (tw) {
      const d = new Object3D();
      const q = new Quaternion();
      const up = new Vector3(0, 1, 0);
      const dir = new Vector3();
      TWIGS.forEach((t, i) => {
        d.position.set(t.base[0], t.base[1], t.base[2]);
        dir.set(t.dir[0], t.dir[1], t.dir[2]).normalize();
        q.setFromUnitVectors(up, dir);
        d.quaternion.copy(q);
        d.scale.set(1, t.len, 1);
        d.updateMatrix();
        tw.setMatrixAt(i, d.matrix);
      });
      tw.instanceMatrix.needsUpdate = true;
    }
    const st = stonesRef.current;
    if (st) {
      const d = new Object3D();
      const c = new Color();
      const grey = new Color("#8c8780");
      STONES.forEach((s, i) => {
        d.position.set(s.pos[0], s.pos[1], s.pos[2]);
        d.rotation.set((s.tone - 0.5) * 0.4, s.rot, (s.tone - 0.5) * 0.3);
        d.scale.set(s.scale, s.scale, s.scale);
        d.updateMatrix();
        st.setMatrixAt(i, d.matrix);
        c.copy(grey).multiplyScalar(0.75 + s.tone * 0.4);
        st.setColorAt(i, c);
      });
      st.instanceMatrix.needsUpdate = true;
      if (st.instanceColor) st.instanceColor.needsUpdate = true;
    }
  }, []);

  return (
    <group>
      {CLUMPS.map((cl, i) => (
        <mesh key={i} geometry={coreGeo} material={coreMat} position={[cl.x, cl.y, cl.z]} scale={cl.r * 0.8} />
      ))}
      <instancedMesh ref={stonesRef} args={[stoneGeo, stoneMat, STONES.length]} frustumCulled={false} />
      <instancedMesh ref={twigsRef} args={[twigGeo, twigMat, TWIGS.length]} frustumCulled={false} />
      <instancedMesh ref={cardsRef} args={[cardGeo, cardMaterial(), CARDS.length]} frustumCulled={false} />
    </group>
  );
}
