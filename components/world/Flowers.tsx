"use client";

import { useEffect, useMemo } from "react";
import {
  InstancedMesh,
  Object3D,
  Color,
  PlaneGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  BufferGeometry,
  MeshStandardMaterial,
  DoubleSide,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getPetalAlpha } from "./leafTexture";
import { grassCoverage, bareness } from "@/lib/world/terrain";
import { applyCrush } from "@/lib/world/tracks";
import { useSeason } from "@/components/providers/SeasonProvider";

/**
 * Stylized wildflowers with SPECIES variety (foliage recipe). Several flower TYPES
 * — daisy, aster, cup/tulip, lavender spire, buttercup, drooping bell — each a
 * different petal arrangement (count / shape / tilt) + stem height + optional
 * centre. Petals are alpha cards (cutout); spire florets are tiny solid blobs.
 * A patch = one species + colour (so flowers cluster naturally). Built per type as
 * instanced stem/petal/centre meshes; petals tinted per flower.
 */

const TAU = Math.PI * 2;
const R_MIN = 4;
const R_MAX = 66;

const FLOWER_COLORS = ["#ffffff", "#f6d33a", "#ef7fae", "#b98cf0", "#f0654e", "#ff9ec4", "#ffd56b", "#e85d6e"];
// Autumn = asters & chrysanthemums: white, deep gold, purples, rust, burgundy,
// mauve (same length as FLOWER_COLORS so the stored colour index maps across).
const AUTUMN_FLOWER_COLORS = ["#ffffff", "#e8b83a", "#b06cc4", "#7d4f9e", "#d86a3a", "#9c3f52", "#e0d28a", "#c65a7a"];

interface Placed {
  x: number;
  z: number;
  rot: number;
  tilt: number;
  scale: number;
  color: number;
  type: number;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A ring of `count` alpha petals radiating from the stem top, tilt sets the cup
// angle (~-π/2 flat daisy, ~-0.5 upright cup, ~-2.3 drooping bell).
function petalRing(count: number, len: number, wid: number, tilt: number, lift: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const p = new PlaneGeometry(wid, len);
    p.translate(0, len / 2, 0);
    p.rotateX(tilt);
    p.rotateY((i / count) * TAU);
    p.translate(0, lift, 0);
    parts.push(p);
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((x) => x.dispose());
  return g;
}

// Lavender/spire: tiny solid florets up the upper stem.
function spireFlorets(stemH: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const f = new IcosahedronGeometry((1 - t) * 0.045 + 0.018, 0);
    const ang = i * 2.39996;
    const off = (1 - t) * 0.045;
    f.translate(Math.cos(ang) * off, stemH * 0.4 + t * stemH * 0.62, Math.sin(ang) * off);
    parts.push(f);
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((x) => x.dispose());
  return g;
}

interface FlowerType {
  stemH: number;
  center: number; // 0 = no centre
  centerCol: string;
  solid: boolean; // petals are solid florets (spire) vs alpha cards
  petals: (h: number) => BufferGeometry;
}

const TYPES: FlowerType[] = [
  { stemH: 0.42, center: 0.045, centerCol: "#f2b033", solid: false, petals: (h) => petalRing(6, 0.16, 0.11, -1.45, h) }, // daisy
  { stemH: 0.4, center: 0.04, centerCol: "#e8902a", solid: false, petals: (h) => petalRing(12, 0.15, 0.05, -1.3, h) }, // aster
  { stemH: 0.5, center: 0, centerCol: "", solid: false, petals: (h) => petalRing(5, 0.19, 0.13, -0.5, h) }, // cup / tulip
  { stemH: 0.58, center: 0, centerCol: "", solid: true, petals: (h) => spireFlorets(h) }, // lavender spire
  { stemH: 0.33, center: 0.035, centerCol: "#f2c233", solid: false, petals: (h) => petalRing(5, 0.13, 0.1, -1.1, h) }, // buttercup
  { stemH: 0.46, center: 0, centerCol: "", solid: false, petals: (h) => petalRing(5, 0.16, 0.12, -2.3, h) }, // drooping bell
];

function makeFlowers(patches: number): Placed[] {
  const r = rng(0x10f0a7);
  const out: Placed[] = [];
  for (let p = 0; p < patches; p++) {
    let cx = 0;
    let cz = 0;
    let ok = false;
    for (let tries = 0; tries < 14; tries++) {
      const a = r() * TAU;
      const rr = Math.sqrt(R_MIN * R_MIN + r() * (R_MAX * R_MAX - R_MIN * R_MIN));
      cx = Math.cos(a) * rr;
      cz = Math.sin(a) * rr;
      // S3 composition: flowers hug the PATH EDGES (gardened borders), so the
      // open meadow stays restful grass instead of uniform sprinkles.
      const b = bareness(cx, cz);
      if (grassCoverage(cx, cz) > 0.52 && b > 0.04 && b < 0.55) {
        ok = true;
        break;
      }
    }
    if (!ok) continue;
    const color = (r() * FLOWER_COLORS.length) | 0;
    const type = (r() * TYPES.length) | 0; // patch = one species
    const per = 4 + ((r() * 9) | 0);
    for (let k = 0; k < per; k++) {
      const aa = r() * TAU;
      const rr = Math.pow(r(), 0.7) * 1.7;
      const x = cx + Math.cos(aa) * rr;
      const z = cz + Math.sin(aa) * rr;
      if (grassCoverage(x, z) < 0.46) continue;
      out.push({ x, z, rot: r() * TAU, tilt: (r() - 0.5) * 0.3, scale: 0.7 + r() * 0.6, color, type });
    }
  }
  return out;
}

export default function Flowers() {
  const { season } = useSeason();
  const autumn = season === "autumn";
  // Spring owns the flower show → autumn thins the patch count (deterministic
  // subset — same seed) and swaps to the aster/mum palette + a drier stem.
  const flowers = useMemo(() => makeFlowers(autumn ? 30 : 52), [autumn]);

  const built = useMemo(() => {
    const d = new Object3D();
    const c = new Color();
    const pal = (autumn ? AUTUMN_FLOWER_COLORS : FLOWER_COLORS).map((h) => new Color(h));
    const stemMat = new MeshStandardMaterial({ color: autumn ? "#6b7038" : "#4e7a36", roughness: 1, metalness: 0 });
    const petalAlphaMat = new MeshStandardMaterial({ alphaMap: getPetalAlpha(), alphaTest: 0.4, side: DoubleSide, roughness: 0.85, metalness: 0 });
    const petalSolidMat = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
    // flatten flowers where the kart drives over them (tire-tracks RT)
    applyCrush(stemMat);
    applyCrush(petalAlphaMat);
    applyCrush(petalSolidMat);
    const geos: BufferGeometry[] = [];
    const mats: MeshStandardMaterial[] = [stemMat, petalAlphaMat, petalSolidMat];
    const meshes: InstancedMesh[] = [];

    const buckets = TYPES.map(() => [] as Placed[]);
    flowers.forEach((f) => buckets[f.type].push(f));

    TYPES.forEach((t, ti) => {
      const items = buckets[ti];
      if (!items.length) return;
      const petalGeo = t.petals(t.stemH);
      const stemGeo = new CylinderGeometry(0.011, 0.018, t.stemH, 5);
      stemGeo.translate(0, t.stemH / 2, 0);
      geos.push(petalGeo, stemGeo);
      let centerGeo: BufferGeometry | null = null;
      let centerMat: MeshStandardMaterial | null = null;
      if (t.center > 0) {
        centerGeo = new IcosahedronGeometry(t.center, 0);
        centerGeo.translate(0, t.stemH, 0);
        centerMat = new MeshStandardMaterial({ color: t.centerCol, roughness: 0.8, metalness: 0, emissive: "#2a1c00", emissiveIntensity: 0.25 });
        applyCrush(centerMat);
        geos.push(centerGeo);
        mats.push(centerMat);
      }
      const stems = new InstancedMesh(stemGeo, stemMat, items.length);
      const petals = new InstancedMesh(petalGeo, t.solid ? petalSolidMat : petalAlphaMat, items.length);
      const centers = centerGeo ? new InstancedMesh(centerGeo, centerMat!, items.length) : null;
      items.forEach((f, i) => {
        d.position.set(f.x, 0, f.z);
        d.rotation.set(f.tilt, f.rot, f.tilt * 0.5);
        d.scale.setScalar(f.scale);
        d.updateMatrix();
        stems.setMatrixAt(i, d.matrix);
        petals.setMatrixAt(i, d.matrix);
        petals.setColorAt(i, c.copy(pal[f.color]));
        if (centers) centers.setMatrixAt(i, d.matrix);
      });
      [stems, petals, ...(centers ? [centers] : [])].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        m.frustumCulled = false;
      });
      if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
      meshes.push(stems, petals);
      if (centers) meshes.push(centers);
    });
    return { meshes, geos, mats };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowers, autumn]);

  useEffect(
    () => () => {
      built.geos.forEach((g) => g.dispose());
      built.mats.forEach((m) => m.dispose());
      built.meshes.forEach((m) => m.dispose());
    },
    [built],
  );

  return (
    <group>
      {built.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}
