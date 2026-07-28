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
  BufferGeometry,
  MeshStandardMaterial,
  DoubleSide,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getLeafAlpha } from "./leafTexture";

/**
 * Standalone leaf-card BUSH — a compact round version of LeafHedge (same recipe):
 * a few overlapping clumps (one main + two smaller), each a dark core + a dome of
 * alpha leaf-clump cards oriented outward (shade as one soft volume) + a base skirt
 * meeting the ground + top porosity + a couple of twigs. Built ~2u wide; scale per
 * placement. Instanced; season tint via `color`.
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

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLUMPS = [
  { x: 0.0, y: 0.74, z: 0.0, r: 0.95 },
  { x: 0.62, y: 0.52, z: 0.28, r: 0.6 },
  { x: -0.5, y: 0.56, z: -0.32, r: 0.64 },
];

function makeCards(): Card[] {
  const r = rng(0x4b0b17);
  const out: Card[] = [];
  for (const cl of CLUMPS) {
    const nDome = Math.round(48 + cl.r * 58);
    for (let i = 0; i < nDome; i++) {
      const a = r() * Math.PI * 2;
      const v = Math.acos(1 - 1.5 * r());
      const sy = Math.cos(v);
      const sr = Math.sin(v);
      const heightFrac = sy * 0.5 + 0.5;
      if (heightFrac > 0.72 && r() < ((heightFrac - 0.72) / 0.28) * 0.6) continue;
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
      const shade = 0.55 + 0.5 * Math.min(1, Math.max(0, (py - 0.05) / 1.0)) + (r() - 0.5) * 0.1;
      out.push({ pos: [px, py, pz], nrm: [nx / nl, ny / nl, nz / nl], scale: 0.32 + r() * 0.3, shade, spin: r() * Math.PI * 2 });
    }
    // base skirt
    const nb = Math.round(cl.r * 16);
    for (let i = 0; i < nb; i++) {
      const a = r() * Math.PI * 2;
      const rr = cl.r * (0.72 + r() * 0.5);
      const px = cl.x + Math.cos(a) * rr;
      const pz = cl.z + Math.sin(a) * rr;
      const py = 0.06 + r() * 0.26;
      const nx = Math.cos(a) + (r() - 0.5) * 0.5;
      const ny = -0.05 + (r() - 0.5) * 0.4;
      const nz = Math.sin(a) + (r() - 0.5) * 0.5;
      const nl = Math.hypot(nx, ny, nz) || 1;
      out.push({ pos: [px, py, pz], nrm: [nx / nl, ny / nl, nz / nl], scale: 0.28 + r() * 0.26, shade: 0.42 + (r() - 0.5) * 0.12, spin: r() * Math.PI * 2 });
    }
  }
  return out;
}

function makeTwigs(): Twig[] {
  const r = rng(0x2a71e3);
  const out: Twig[] = [];
  for (const cl of CLUMPS) {
    const nt = 1 + Math.floor(r() * 2);
    for (let k = 0; k < nt; k++) {
      const base = new Vector3(cl.x + (r() - 0.5) * cl.r * 0.7, 0.03, cl.z + (r() - 0.5) * cl.r * 0.7);
      const ang = r() * Math.PI * 2;
      const top = new Vector3(
        cl.x + Math.cos(ang) * cl.r * (0.35 + r() * 0.4),
        cl.y + cl.r * (0.2 + r() * 0.4),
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

const CARDS = makeCards();
const TWIGS = makeTwigs();
const cardGeo = new PlaneGeometry(1, 1);
const coreGeo: BufferGeometry = (() => {
  const parts = CLUMPS.map((cl) => {
    const g = new IcosahedronGeometry(cl.r * 0.78, 2);
    g.translate(cl.x, cl.y, cl.z);
    return g;
  });
  return mergeGeometries(parts, false)!;
})();
const coreMat = new MeshStandardMaterial({ color: "#22401a", roughness: 1, metalness: 0 });
const twigGeo = (() => {
  const g = new CylinderGeometry(0.012, 0.03, 1, 5);
  g.translate(0, 0.5, 0);
  return g;
})();
const twigMat = new MeshStandardMaterial({ color: "#473320", roughness: 1, flatShading: true });

let _cardMat: MeshStandardMaterial | null = null;
function cardMaterial() {
  if (!_cardMat) {
    _cardMat = new MeshStandardMaterial({ alphaMap: getLeafAlpha(), alphaTest: 0.42, side: DoubleSide, roughness: 1, metalness: 0 });
  }
  return _cardMat;
}

export default function LeafBush({ color }: { color: string }) {
  const cardsRef = useRef<InstancedMesh>(null);
  const twigsRef = useRef<InstancedMesh>(null);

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
    const mesh = twigsRef.current;
    if (!mesh) return;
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
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      <mesh geometry={coreGeo} material={coreMat} />
      <instancedMesh ref={twigsRef} args={[twigGeo, twigMat, TWIGS.length]} frustumCulled={false} />
      <instancedMesh ref={cardsRef} args={[cardGeo, cardMaterial(), CARDS.length]} frustumCulled={false} />
    </group>
  );
}
