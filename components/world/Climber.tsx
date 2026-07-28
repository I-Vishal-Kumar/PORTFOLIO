"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector3,
  Color,
  PlaneGeometry,
  CylinderGeometry,
  TorusGeometry,
  IcosahedronGeometry,
  BufferGeometry,
  MeshStandardMaterial,
  DoubleSide,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getLeafAlpha } from "./leafTexture";

/**
 * Flowering garden ARCH with a CLIMBER (rose/clematis style) — vertical variety.
 * A thin wooden arch (two posts + a half-torus top) is covered in a vine of alpha
 * leaf-clump CARDS scattered along the structure, with little FLOWER blooms dotted
 * through it. Same leaf-card recipe as the bushes/hedge; instanced. Season leaf
 * tint via `color`.
 */

const TAU = Math.PI * 2;
const W = 1.35; // half-width / arch radius
const H = 2.3; // post height
const FLOWER_COLORS = ["#f4f4ee", "#ef7fae", "#c98cf0", "#f0654e", "#ffd56b"];

interface Card {
  pos: [number, number, number];
  nrm: [number, number, number];
  scale: number;
  shade: number;
  spin: number;
}
interface Bloom {
  pos: [number, number, number];
  scale: number;
  color: number;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Points + outward normals along the arch (two posts + the semicircular top).
function pathPoints() {
  const pts: { pos: [number, number, number]; out: [number, number, number] }[] = [];
  for (const sx of [-1, 1]) {
    const steps = 9;
    for (let i = 0; i <= steps; i++) {
      pts.push({ pos: [sx * W, (i / steps) * H, 0], out: [sx, 0, 0] });
    }
  }
  const asteps = 15;
  for (let i = 0; i <= asteps; i++) {
    const a = (i / asteps) * Math.PI;
    pts.push({ pos: [Math.cos(a) * W, H + Math.sin(a) * W, 0], out: [Math.cos(a), Math.sin(a), 0] });
  }
  return pts;
}

const POINTS = pathPoints();

function makeLeaves(): Card[] {
  const r = rng(0x9f12cd);
  const out: Card[] = [];
  for (const pt of POINTS) {
    const n = 6 + ((r() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const a = r() * TAU;
      const v = Math.acos(2 * r() - 1);
      const rr = 0.14 + r() * 0.32;
      const ox = Math.sin(v) * Math.cos(a) * rr;
      const oy = Math.cos(v) * rr * 0.7;
      const oz = (r() - 0.5) * 0.55; // bulge off the arch plane
      const px = pt.pos[0] + ox;
      const py = pt.pos[1] + oy;
      const pz = pt.pos[2] + oz;
      let nx = pt.out[0] + ox * 2 + (r() - 0.5) * 0.4;
      let ny = pt.out[1] + oy * 2 + (r() - 0.5) * 0.4 + 0.05;
      let nz = oz * 2.2 + (r() - 0.5) * 0.6;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const shade = 0.55 + (r() - 0.5) * 0.25;
      out.push({ pos: [px, py, pz], nrm: [nx / nl, ny / nl, nz / nl], scale: 0.26 + r() * 0.24, shade, spin: r() * TAU });
    }
  }
  return out;
}

function makeBlooms(): Bloom[] {
  const r = rng(0x33aa71);
  const out: Bloom[] = [];
  for (const pt of POINTS) {
    if (r() > 0.45) continue;
    const m = 1 + ((r() * 2) | 0);
    for (let k = 0; k < m; k++) {
      const px = pt.pos[0] + (r() - 0.5) * 0.4;
      const py = pt.pos[1] + (r() - 0.5) * 0.3;
      const pz = pt.pos[2] + (r() - 0.5) * 0.6;
      out.push({ pos: [px, py, pz], scale: 0.05 + r() * 0.05, color: (r() * FLOWER_COLORS.length) | 0 });
    }
  }
  return out;
}

const LEAVES = makeLeaves();
const BLOOMS = makeBlooms();

const cardGeo = new PlaneGeometry(1, 1);
const bloomGeo = new IcosahedronGeometry(1, 0);
const bloomMat = new MeshStandardMaterial({ roughness: 0.7, metalness: 0, emissive: "#1a1208", emissiveIntensity: 0.2 });
const structureGeo: BufferGeometry = (() => {
  const parts: BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const post = new CylinderGeometry(0.05, 0.065, H, 6);
    post.translate(sx * W, H / 2, 0);
    parts.push(post);
  }
  const arch = new TorusGeometry(W, 0.05, 6, 22, Math.PI);
  arch.translate(0, H, 0);
  parts.push(arch);
  return mergeGeometries(parts, false)!;
})();
const woodMat = new MeshStandardMaterial({ color: "#6a4f33", roughness: 0.9, metalness: 0, flatShading: true });

let _leafMat: MeshStandardMaterial | null = null;
function leafMaterial() {
  if (!_leafMat) {
    _leafMat = new MeshStandardMaterial({ alphaMap: getLeafAlpha(), alphaTest: 0.42, side: DoubleSide, roughness: 1, metalness: 0 });
  }
  return _leafMat;
}

export default function Climber({ color }: { color: string }) {
  const leafRef = useRef<InstancedMesh>(null);
  const bloomRef = useRef<InstancedMesh>(null);

  const palette = useMemo(() => FLOWER_COLORS.map((h) => new Color(h)), []);

  useLayoutEffect(() => {
    const mesh = leafRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    const base = new Color(color);
    const q1 = new Quaternion();
    const q2 = new Quaternion();
    const zAxis = new Vector3(0, 0, 1);
    const nv = new Vector3();
    LEAVES.forEach((p, i) => {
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
    const mesh = bloomRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    BLOOMS.forEach((b, i) => {
      d.position.set(b.pos[0], b.pos[1], b.pos[2]);
      d.scale.setScalar(b.scale);
      d.rotation.set(b.color, b.scale * 30, 0);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      mesh.setColorAt(i, c.copy(palette[b.color]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [palette]);

  return (
    <group>
      <mesh geometry={structureGeo} material={woodMat} />
      <instancedMesh ref={leafRef} args={[cardGeo, leafMaterial(), LEAVES.length]} frustumCulled={false} />
      <instancedMesh ref={bloomRef} args={[bloomGeo, bloomMat, BLOOMS.length]} frustumCulled={false} />
    </group>
  );
}
