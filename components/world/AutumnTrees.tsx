"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector2,
  Vector3,
  Color,
  CylinderGeometry,
  PlaneGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  DoubleSide,
} from "three";
import { rng, type TreeSpot } from "@/lib/world/cardTree";
import { getFoliageAlpha, getBarkTextures, getLeafSprite, getSnowSprite } from "./leafTexture";

/**
 * AUTUMN TREES — the season's identity. NOT sakura's discrete blossom-balls:
 * deciduous fall trees are a continuous, irregular crown threaded by many thin
 * branches, with foliage growing at the TWIG TIPS. So we grow a recursive branch
 * skeleton (trunk → main limbs → progressively thinner twigs) and cluster small,
 * overlapping, irregular leaf-cards at every tip — they merge into one lumpy,
 * lively crown with a ragged edge instead of separated spheres.
 *
 * Everything is instanced: all branches across all trees = 1 draw call, all
 * leaf-cards = 1 draw call. Per-species colour lives in the canopy (base → sunlit
 * tip); the light + ground stay crisp (A1). Bare trees keep the branches, drop
 * the leaves.
 */

export type Species = "maple" | "redmaple" | "ginkgo" | "liquidambar" | "redbud" | "bare";

export interface AutumnSpot extends TreeSpot {
  sp: Species;
}

// Per-variant tree form. The silhouette emerges from how the branches spread:
// spread = main-limb tilt from vertical (small = upright/columnar, large = wide);
// rise = how strongly children curve back upward; depth = branching generations.
interface Form {
  fork: number;
  trunkR: [number, number]; // [top, bottom] radius
  lean: number; // trunk lean amount
  limbs: number;
  spread: number;
  rise: number;
  depth: number;
  firstLen: number; // main-limb length
  // crown ellipsoid (a DENSE rounded mass — real maples/ginkgo are solid crowns,
  // not airy twig-tufts). Irregularity comes from lobe noise + the ragged alpha.
  crownY: number;
  rx: number;
  ry: number;
  rz: number;
  foot: number; // footprint radius (blob shadows)
}

const FORMS: Form[] = [
  // 0 classic — broad, dense, rounded maple crown
  { fork: 1.6, trunkR: [0.13, 0.24], lean: 0.12, limbs: 4, spread: 0.75, rise: 0.55, depth: 3, firstLen: 1.05, crownY: 3.0, rx: 1.95, ry: 1.6, rz: 1.95, foot: 2.1 },
  // 1 broad — low, wide-spreading
  { fork: 1.35, trunkR: [0.16, 0.3], lean: 0.16, limbs: 5, spread: 1.0, rise: 0.34, depth: 3, firstLen: 1.2, crownY: 2.7, rx: 2.4, ry: 1.5, rz: 2.4, foot: 2.8 },
  // 2 grand — tall, big
  { fork: 2.15, trunkR: [0.18, 0.36], lean: 0.1, limbs: 5, spread: 0.75, rise: 0.55, depth: 4, firstLen: 1.25, crownY: 3.95, rx: 2.35, ry: 2.2, rz: 2.35, foot: 2.7 },
  // 3 young — small, low, wide vase (redbud)
  { fork: 1.2, trunkR: [0.1, 0.18], lean: 0.18, limbs: 4, spread: 0.9, rise: 0.36, depth: 2, firstLen: 0.95, crownY: 2.5, rx: 1.6, ry: 1.35, rz: 1.6, foot: 1.7 },
  // 4 columnar — narrow, tall, upright (ginkgo)
  { fork: 1.85, trunkR: [0.12, 0.19], lean: 0.08, limbs: 4, spread: 0.5, rise: 0.85, depth: 3, firstLen: 1.1, crownY: 3.7, rx: 1.25, ry: 2.5, rz: 1.25, foot: 1.5 },
];

/** Approx canopy footprint radius per variant — re-exported for GardenEnvironment. */
export const AUTUMN_FOOTPRINT = FORMS.map((f) => f.foot);

// Per-species canopy gradient: dull/dark at the shaded base & interior →
// saturated at the sunlit top (the height `shade` drives the lerp).
const SPECIES_COLORS: Record<"maple" | "redmaple" | "ginkgo" | "redbud", [string, string]> = {
  maple: ["#b8560f", "#f6a83c"], // sugar maple: deep amber → vivid orange
  redmaple: ["#8f241b", "#e8583a"], // red maple: crimson → fiery red-orange
  ginkgo: ["#c9992a", "#f2d75a"], // ginkgo: old-gold → glowing yellow
  redbud: ["#6b2a3c", "#a85560"], // forest pansy: deep wine → dusty rose
};
// Liquidambar's signature is MULTI-colour star foliage — a different tint per
// main limb, so one sweet-gum carries crimson, plum and orange at once.
const LIQUIDAMBAR_TINTS = ["#a8353f", "#7a3a5e", "#d8662f"];

// Fallen-leaf tint per species — a touch muted vs the live canopy (sun-bleached
// on the ground). Used for litter, carpets AND the per-species falling leaves.
// Bare trees have already dropped everything → a dried-brown drift.
export const AUTUMN_LEAF_COLORS: Record<Species, string> = {
  maple: "#d0742a",
  redmaple: "#bf3d2c",
  ginkgo: "#e2c948",
  liquidambar: "#a23a46",
  redbud: "#95505b",
  bare: "#9c6d33",
};
// Species that still have a canopy to shed falling leaves from (not bare).
export const SHEDDING_SPECIES: Exclude<Species, "bare">[] = ["maple", "redmaple", "ginkgo", "liquidambar", "redbud"];

// Species mix (maple-heavy; ginkgo/liquidambar accents; ~15% bare). Deterministic
// by tree index so the woods look the same each visit.
const SPECIES_BAG: Species[] = [
  "maple", "maple", "maple", "bare", "redmaple", "ginkgo", "maple",
  "redmaple", "liquidambar", "redbud", "maple", "bare", "ginkgo",
];
const SPECIES_VARIANT: Record<Species, number[]> = {
  maple: [0, 2],
  redmaple: [0, 1],
  ginkgo: [4],
  liquidambar: [2, 1],
  redbud: [3],
  bare: [0, 1, 2, 3],
};

/** Assign a species + suitable variant + size to a converted green-tree slot. */
export function makeAutumnSpot(p: { x: number; z: number; rot: number }, j: number): AutumnSpot {
  const sp = SPECIES_BAG[j % SPECIES_BAG.length];
  const vs = SPECIES_VARIANT[sp];
  const v = vs[(j * 7 + 3) % vs.length];
  const s = 0.92 + ((j * 13) % 10) * 0.045;
  return { x: p.x, z: p.z, rot: p.rot, s, v, sp };
}

// Standalone hero specimens (like sakura's SAKURA_SPOTS): a grand sugar maple, a
// multi-colour liquidambar, and a golden ginkgo, placed in open spots.
export const AUTUMN_HEROES: AutumnSpot[] = [
  { x: 12, z: -16, rot: 0.5, s: 1.18, v: 2, sp: "maple" },
  { x: -30, z: 20, rot: 2.1, s: 1.12, v: 2, sp: "liquidambar" },
  { x: 28, z: 24, rot: -1.2, s: 1.12, v: 4, sp: "ginkgo" },
];

// ---------------------------------------------------------------------------
// Generation (pure math, seeded → stable). Grows in LOCAL space then transforms
// to world so all trees share two instanced meshes.
// ---------------------------------------------------------------------------

interface Seg {
  pos: [number, number, number];
  quat: Quaternion;
  len: number;
  thick: number;
}
interface Card {
  pos: [number, number, number];
  nrm: [number, number, number];
  scale: number;
  shade: number;
  sp: Species;
  tint: number; // liquidambar limb tint index
}

const UP = new Vector3(0, 1, 0);

/** Rotate `dir` by up to ±ampl around a random axis (natural branch wander). */
function perturb(dir: Vector3, ampl: number, r: () => number): Vector3 {
  const axis = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5);
  if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
  axis.normalize();
  return dir.clone().applyAxisAngle(axis, (r() * 2 - 1) * ampl).normalize();
}

function buildTree(spot: AutumnSpot, r: () => number, segs: Seg[], cards: Card[]) {
  const form = FORMS[spot.v];
  const cos = Math.cos(spot.rot);
  const sin = Math.sin(spot.rot);
  const S = spot.s;
  // local → world helpers
  const wp = (l: Vector3): [number, number, number] => [
    spot.x + (l.x * cos - l.z * sin) * S,
    l.y * S,
    spot.z + (l.x * sin + l.z * cos) * S,
  ];
  const wd = (l: Vector3): Vector3 => new Vector3(l.x * cos - l.z * sin, l.y, l.x * sin + l.z * cos);

  const pushSeg = (a: Vector3, b: Vector3, thick: number) => {
    const wa = wp(a);
    const dir = wd(new Vector3().subVectors(b, a));
    const len = dir.length() * S;
    if (len < 1e-4) return;
    dir.normalize();
    segs.push({ pos: wa, quat: new Quaternion().setFromUnitVectors(UP, dir), len, thick: thick * S });
  };

  const isBare = spot.sp === "bare";

  // trunk (single slightly-leaning tapered segment)
  const fork = new Vector3((r() - 0.5) * form.lean * 2, form.fork, (r() - 0.5) * form.lean * 2);
  pushSeg(new Vector3(0, 0, 0), fork, form.trunkR[1]);

  // recursive limbs — the branch skeleton (visible below/through the crown, and
  // the whole tree for bare specimens). Children stay short.
  const grow = (from: Vector3, dir: Vector3, len: number, thick: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len);
    pushSeg(from, to, thick);
    if (depth <= 0 || thick < 0.02) return;
    const n = depth >= 3 ? (r() < 0.4 ? 3 : 2) : 2;
    for (let i = 0; i < n; i++) {
      const nd = perturb(dir, 0.42 + 0.34 * r(), r);
      nd.y += form.rise * (0.12 + 0.14 * r());
      nd.normalize();
      grow(to, nd, len * (0.5 + 0.16 * r()), thick * 0.62, depth - 1);
    }
  };
  for (let i = 0; i < form.limbs; i++) {
    if (form.limbs > 4 && r() < 0.14) continue;
    const az = (i / form.limbs) * Math.PI * 2 + r() * 0.95;
    const tilt = form.spread * (0.7 + 0.5 * r());
    const dir = new Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az)).normalize();
    grow(fork, dir, form.firstLen * (0.72 + 0.5 * r()), form.trunkR[0] * 0.92, form.depth);
  }

  // ---- DENSE crown: a solid rounded mass (shell + interior fill) over the
  // branch structure. Lobe noise + the ragged foliage alpha keep the outline
  // irregular so it reads as a real crown, not a smooth ball. Bare trees skip it.
  if (isBare) return;
  const { crownY, rx, ry, rz } = form;
  const bottom = crownY - ry;
  const span = ry * 2;
  const sectorTint = (a: number) =>
    spot.sp === "liquidambar" ? (((Math.floor((a / (Math.PI * 2)) * LIQUIDAMBAR_TINTS.length) % LIQUIDAMBAR_TINTS.length) + LIQUIDAMBAR_TINTS.length) % LIQUIDAMBAR_TINTS.length) : 0;

  const nShell = Math.round(260 + rx * ry * rz * 50);
  for (let i = 0; i < nShell; i++) {
    const a = r() * Math.PI * 2;
    const v = Math.acos(1 - 1.5 * r()); // slight bias toward the top
    const sy = Math.cos(v);
    const sr = Math.sin(v);
    // lumpy shell radius (low-freq lobes → irregular outline, not a clean sphere)
    const lobe = 1 + 0.13 * Math.sin(a * 3 + sy * 2.2) + 0.09 * Math.sin(a * 5 - sy * 3.3) + 0.06 * Math.sin(a * 2 + sy * 6);
    const band = (0.82 + 0.2 * r()) * lobe;
    const dx = sr * Math.cos(a);
    const dz = sr * Math.sin(a);
    const lp = new Vector3(dx * rx * band, crownY + sy * ry * band, dz * rz * band);
    if (lp.y < form.fork * 0.7) continue; // keep foliage off the ground
    const nl = new Vector3(dx / rx, sy / ry, dz / rz);
    if (nl.lengthSq() < 1e-6) nl.set(0, 1, 0);
    nl.normalize().add(new Vector3(0, 0.1, 0));
    const nrm = wd(nl.normalize());
    const heightFrac = Math.min(1, Math.max(0, (lp.y - bottom) / span));
    const shade = 0.66 + 0.4 * heightFrac + (r() - 0.5) * 0.12;
    cards.push({ pos: wp(lp), nrm: [nrm.x, nrm.y, nrm.z], scale: 0.36 + r() * 0.34, shade, sp: spot.sp, tint: sectorTint(a) });
  }
  const nIn = Math.round(nShell * 0.34);
  for (let i = 0; i < nIn; i++) {
    const a = r() * Math.PI * 2;
    const v = Math.acos(2 * r() - 1);
    const rr = Math.pow(r(), 0.6) * 0.72;
    const dx = Math.sin(v) * Math.cos(a);
    const dz = Math.sin(v) * Math.sin(a);
    const lp = new Vector3(dx * rx * rr, crownY + Math.cos(v) * ry * rr * 0.9, dz * rz * rr);
    if (lp.y < form.fork * 0.7) continue;
    const nl = new Vector3(r() - 0.5, r() - 0.2, r() - 0.5);
    if (nl.lengthSq() < 1e-6) nl.set(0, 1, 0);
    const nrm = wd(nl.normalize());
    const heightFrac = Math.min(1, Math.max(0, (lp.y - bottom) / span));
    const shade = 0.56 + 0.24 * heightFrac + (r() - 0.5) * 0.1; // darker interior
    cards.push({ pos: wp(lp), nrm: [nrm.x, nrm.y, nrm.z], scale: 0.34 + r() * 0.3, shade, sp: spot.sp, tint: sectorTint(a) });
  }
}

// ---------------------------------------------------------------------------
// Ground story — fallen leaves drifting under each tree + a soft carpet disc,
// tinted to the tree's own species (a red maple drops red leaves, the ginkgo
// gold). Denser near the trunk, thinning outward; bare trees drop the most.
// ---------------------------------------------------------------------------

interface Litter {
  pos: [number, number, number];
  rot: number;
  tilt: number;
  scale: number;
  sp: Species;
}
interface Carpet {
  pos: [number, number, number];
  scale: number;
  sp: Species;
}

function makeGround(spots: AutumnSpot[]): { litter: Litter[]; carpets: Carpet[] } {
  const r = rng(0x1eaf22);
  const litter: Litter[] = [];
  const carpets: Carpet[] = [];
  for (const t of spots) {
    const fp = AUTUMN_FOOTPRINT[t.v] * t.s;
    const dens = t.sp === "bare" ? 1.5 : 1.0; // bare trees have shed everything
    const n = Math.round((26 + fp * 13) * dens);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.pow(r(), 0.6) * (fp + 0.9);
      litter.push({
        pos: [t.x + Math.cos(a) * rad, 0.02 + r() * 0.02, t.z + Math.sin(a) * rad],
        rot: r() * Math.PI * 2,
        tilt: (r() - 0.5) * 0.5,
        scale: 0.7 + r() * 0.8,
        sp: t.sp,
      });
    }
    carpets.push({ pos: [t.x, 0.014, t.z], scale: fp * 2.0, sp: t.sp });
  }
  return { litter, carpets };
}

// ---------------------------------------------------------------------------
// Geometry + materials (built once).
// ---------------------------------------------------------------------------

const cardGeo = new PlaneGeometry(1, 1);
// Tapered branch unit: base at y=0, top 0.5× the base radius → natural taper;
// scale [thick, len, thick] per instance. Deeper twigs use a smaller `thick`.
const branchGeo = (() => {
  const g = new CylinderGeometry(0.5, 1.0, 1, 5);
  g.translate(0, 0.5, 0);
  return g;
})();

const bark = getBarkTextures("maple");
const barkMat = new MeshStandardMaterial({
  map: bark.color,
  normalMap: bark.normal,
  normalScale: new Vector2(0.9, 0.9),
  roughness: 1,
  metalness: 0,
});

let _cardMat: MeshStandardMaterial | null = null;
function cardMaterial() {
  if (!_cardMat) {
    _cardMat = new MeshStandardMaterial({
      alphaMap: getFoliageAlpha(),
      alphaTest: 0.42,
      side: DoubleSide,
      roughness: 0.92,
      metalness: 0,
    });
  }
  return _cardMat;
}

// Fallen leaves lying flat on the ground (individual leaf sprites, per-tree tint).
const litterGeo = (() => {
  const g = new PlaneGeometry(0.34, 0.34);
  g.rotateX(-Math.PI / 2);
  return g;
})();
let _litterMat: MeshStandardMaterial | null = null;
function litterMaterial() {
  if (!_litterMat) {
    _litterMat = new MeshStandardMaterial({
      map: getLeafSprite(),
      alphaTest: 0.3,
      side: DoubleSide,
      roughness: 1,
      metalness: 0,
    });
  }
  return _litterMat;
}
// Soft warm carpet disc under each tree (radial sprite, tinted, low opacity).
const carpetGeo = (() => {
  const g = new PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
})();
const carpetMat = new MeshBasicMaterial({
  map: getSnowSprite(),
  transparent: true,
  opacity: 0.24,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -4,
});

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export default function AutumnTrees({ spots }: { spots: AutumnSpot[] }) {
  const branchRef = useRef<InstancedMesh>(null);
  const cardsRef = useRef<InstancedMesh>(null);
  const litterRef = useRef<InstancedMesh>(null);
  const carpetRef = useRef<InstancedMesh>(null);

  const { segs, cards } = useMemo(() => {
    const r = rng(0xa47c11);
    const segs: Seg[] = [];
    const cards: Card[] = [];
    for (const spot of spots) buildTree(spot, r, segs, cards);
    return { segs, cards };
  }, [spots]);
  const ground = useMemo(() => makeGround(spots), [spots]);

  useLayoutEffect(() => {
    const mesh = branchRef.current;
    if (!mesh) return;
    const d = new Object3D();
    segs.forEach((b, i) => {
      d.position.set(b.pos[0], b.pos[1], b.pos[2]);
      d.quaternion.copy(b.quat);
      d.scale.set(b.thick, b.len, b.thick);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [segs]);

  useLayoutEffect(() => {
    const mesh = cardsRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    const baseCol = new Color();
    const tipCol = new Color();
    const q1 = new Quaternion();
    const q2 = new Quaternion();
    const zAxis = new Vector3(0, 0, 1);
    const nv = new Vector3();
    cards.forEach((p, i) => {
      d.position.set(p.pos[0], p.pos[1], p.pos[2]);
      nv.set(p.nrm[0], p.nrm[1], p.nrm[2]).normalize();
      q1.setFromUnitVectors(zAxis, nv);
      q2.setFromAxisAngle(nv, i * 2.399963); // golden-angle spin, deterministic
      d.quaternion.multiplyQuaternions(q2, q1);
      d.scale.setScalar(p.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);

      const t = clamp01((p.shade - 0.62) / 0.44);
      if (p.sp === "liquidambar") {
        c.set(LIQUIDAMBAR_TINTS[p.tint % LIQUIDAMBAR_TINTS.length]).multiplyScalar(0.66 + 0.4 * t);
      } else {
        const pair = SPECIES_COLORS[p.sp as "maple" | "redmaple" | "ginkgo" | "redbud"] ?? SPECIES_COLORS.maple;
        baseCol.set(pair[0]);
        tipCol.set(pair[1]);
        c.copy(baseCol).lerp(tipCol, t);
      }
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cards]);

  useLayoutEffect(() => {
    const mesh = litterRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    ground.litter.forEach((p, i) => {
      d.position.set(p.pos[0], p.pos[1], p.pos[2]);
      d.rotation.set(p.tilt * 0.4, p.rot, p.tilt);
      d.scale.setScalar(p.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      mesh.setColorAt(i, c.set(AUTUMN_LEAF_COLORS[p.sp]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [ground]);

  useLayoutEffect(() => {
    const mesh = carpetRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    ground.carpets.forEach((p, i) => {
      d.position.set(p.pos[0], p.pos[1], p.pos[2]);
      d.scale.set(p.scale, 1, p.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      mesh.setColorAt(i, c.set(AUTUMN_LEAF_COLORS[p.sp]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [ground]);

  return (
    <group>
      <instancedMesh key={`ab${segs.length}`} ref={branchRef} args={[branchGeo, barkMat, segs.length]} frustumCulled={false} />
      <instancedMesh key={`ac${cards.length}`} ref={cardsRef} args={[cardGeo, cardMaterial(), cards.length]} frustumCulled={false} />
      <instancedMesh key={`acp${ground.carpets.length}`} ref={carpetRef} args={[carpetGeo, carpetMat, ground.carpets.length]} frustumCulled={false} renderOrder={1} />
      <instancedMesh key={`al${ground.litter.length}`} ref={litterRef} args={[litterGeo, litterMaterial(), ground.litter.length]} frustumCulled={false} renderOrder={2} />
    </group>
  );
}
