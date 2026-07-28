import {
  PlaneGeometry,
  CylinderGeometry,
  Vector3,
  Quaternion,
} from "three";

/**
 * CARD-TREE SKELETON — the shared, species-agnostic geometry + card-scatter used
 * by both Sakura (spring) and AutumnTrees (autumn). Pure math / geometry only:
 * NO colours, NO materials, NO bark — those belong to each species' component.
 *
 * What lives here:
 *  - VARIANTS       clump layouts (classic/broad/grand/young/columnar)
 *  - FOOTPRINT      canopy radius per variant (blob shadows / carpets)
 *  - TRUNKS         round-but-irregular displaced trunk geometry per variant
 *  - BRANCHES       two-segment (elbow) branch transforms per variant, thin tips
 *  - makeCards()    dense shell + shadowed inner-fill canopy card scatter
 *
 * Sakura's visuals must not change: the scatter math + seeds are moved verbatim.
 */

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Minimal spot every card-tree needs. Species components extend this. */
export interface TreeSpot {
  x: number;
  z: number;
  rot: number;
  s: number;
  v: number; // variant index
}

export interface Clump {
  x: number;
  y: number;
  z: number;
  r: number;
}
export interface Variant {
  fork: number;
  trunkR: [number, number]; // top, bottom radius
  clumps: Clump[];
}

export const VARIANTS: Variant[] = [
  {
    // 0 — classic (approved)
    fork: 1.45,
    trunkR: [0.15, 0.26],
    clumps: [
      { x: 0, y: 2.75, z: 0, r: 1.4 },
      { x: 1.0, y: 2.25, z: 0.35, r: 0.95 },
      { x: -0.9, y: 2.4, z: -0.3, r: 1.0 },
      { x: 0.2, y: 3.4, z: 0.15, r: 0.85 },
    ],
  },
  {
    // 1 — broad: low wide-spreading crown
    fork: 1.2,
    trunkR: [0.18, 0.32],
    clumps: [
      { x: 0, y: 2.5, z: 0, r: 1.5 },
      { x: 1.75, y: 2.1, z: 0.5, r: 1.15 },
      { x: -1.65, y: 2.2, z: -0.45, r: 1.2 },
      { x: 0.95, y: 2.95, z: -0.85, r: 1.0 },
      { x: -0.85, y: 2.85, z: 0.95, r: 1.05 },
    ],
  },
  {
    // 2 — grand: tall hero tree
    fork: 2.1,
    trunkR: [0.2, 0.38],
    clumps: [
      { x: 0, y: 3.7, z: 0, r: 1.7 },
      { x: 1.5, y: 3.1, z: 0.45, r: 1.2 },
      { x: -1.4, y: 3.2, z: -0.4, r: 1.25 },
      { x: 0.35, y: 4.6, z: 0.2, r: 1.15 },
      { x: -0.6, y: 2.7, z: 0.9, r: 0.95 },
      { x: 0.75, y: 2.8, z: -0.95, r: 0.9 },
    ],
  },
  {
    // 3 — young: small slender tree
    fork: 1.5,
    trunkR: [0.1, 0.18],
    clumps: [
      { x: 0, y: 2.5, z: 0, r: 1.0 },
      { x: 0.6, y: 2.1, z: 0.25, r: 0.7 },
      { x: -0.5, y: 2.9, z: -0.2, r: 0.75 },
    ],
  },
  {
    // 4 — columnar: tall, narrow, upright stack (ginkgo). Small horizontal
    // spread + clumps stacked vertically → a slim upright silhouette.
    fork: 1.8,
    trunkR: [0.13, 0.2],
    clumps: [
      { x: 0, y: 2.4, z: 0, r: 0.85 },
      { x: 0.28, y: 3.15, z: -0.16, r: 0.8 },
      { x: -0.22, y: 3.85, z: 0.2, r: 0.72 },
      { x: 0.12, y: 4.55, z: 0.05, r: 0.62 },
    ],
  },
];

/** Approx canopy footprint radius per variant (for blob shadows / carpets). */
export const FOOTPRINT = [2.1, 2.95, 3.15, 1.5, 1.35];

export interface Card {
  pos: [number, number, number];
  nrm: [number, number, number];
  scale: number;
  shade: number;
  spin: number;
  spot: number; // index into the spots[] array passed to makeCards
  clump: number; // index into that variant's clumps (per-clump colour, e.g. liquidambar)
}

/**
 * Dense outer shell + shadowed inner fill canopy cards for each spot. The cards
 * ARE the canopy (no solid core). `shade` encodes the height/AO gradient (darker
 * inside & at the base → brightest at the sunlit top); species components turn
 * `shade` into a colour. Seed differs per species so canopies don't clone.
 */
export function makeCards(spots: TreeSpot[], seed: number): Card[] {
  const r = rng(seed);
  const out: Card[] = [];
  spots.forEach((t, si) => {
    const variant = VARIANTS[t.v];
    const cosR = Math.cos(t.rot);
    const sinR = Math.sin(t.rot);
    variant.clumps.forEach((cl, ci) => {
      const cx = t.x + (cl.x * cosR - cl.z * sinR) * t.s;
      const cy = cl.y * t.s;
      const cz = t.z + (cl.x * sinR + cl.z * cosR) * t.s;
      const cr = cl.r * t.s;
      // dense outer shell — the cards ARE the canopy (no solid core)
      const n = Math.round(90 + cr * 75);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2;
        const v = Math.acos(1 - 1.7 * r());
        const sy = Math.cos(v);
        const sr = Math.sin(v);
        const heightFrac = sy * 0.5 + 0.5;
        if (heightFrac > 0.8 && r() < ((heightFrac - 0.8) / 0.2) * 0.4) continue;
        const dx = Math.cos(a) * sr;
        const dz = Math.sin(a) * sr;
        const rad = cr * (0.78 + r() * 0.3);
        const nx = dx + (r() - 0.5) * 0.5;
        const ny = sy + (r() - 0.5) * 0.35 + 0.08;
        const nz = dz + (r() - 0.5) * 0.5;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const shade = 0.72 + 0.34 * heightFrac + (r() - 0.5) * 0.1;
        out.push({
          pos: [cx + dx * rad, cy + sy * rad, cz + dz * rad],
          nrm: [nx / nl, ny / nl, nz / nl],
          scale: 0.3 + r() * 0.28,
          shade,
          spin: r() * Math.PI * 2,
          spot: si,
          clump: ci,
        });
      }
      // shadowed inner fill (replaces the old solid core)
      const nInner = Math.round(n * 0.35);
      for (let i = 0; i < nInner; i++) {
        const a = r() * Math.PI * 2;
        const v = Math.acos(2 * r() - 1);
        const rad = cr * Math.pow(r(), 0.6) * 0.7;
        const px = cx + Math.sin(v) * Math.cos(a) * rad;
        const py = cy + Math.cos(v) * rad * 0.85;
        const pz = cz + Math.sin(v) * Math.sin(a) * rad;
        const nx = r() - 0.5;
        const ny = r() - 0.2;
        const nz = r() - 0.5;
        const nl = Math.hypot(nx, ny, nz) || 1;
        out.push({
          pos: [px, py, pz],
          nrm: [nx / nl, ny / nl, nz / nl],
          scale: 0.3 + r() * 0.26,
          shade: 0.6 + r() * 0.16,
          spin: r() * Math.PI * 2,
          spot: si,
          clump: ci,
        });
      }
    });
  });
  return out;
}

// ---------------------------------------------------------------------------
// Shared geometry (built once at module load).
// ---------------------------------------------------------------------------

export const cardGeo = new PlaneGeometry(1, 1);

// Branch segments taper hard — the bits poking out of the canopy must be THIN
// twigs, not pipes. Lower limb: 0.10 → 0.055; upper limb: 0.05 → to a 0.015 tip.
export const branchLowGeo = (() => {
  const g = new CylinderGeometry(0.055, 0.1, 1, 5);
  g.translate(0, 0.5, 0);
  return g;
})();
export const branchTipGeo = (() => {
  const g = new CylinderGeometry(0.015, 0.055, 1, 5);
  g.translate(0, 0.5, 0);
  return g;
})();

const UP = new Vector3(0, 1, 0);

// Per-variant trunk geometry. Round (12 radial segs, smooth-shaded) but
// IRREGULAR — vertices displaced by deterministic sine noise (bulges/furrows +
// a slight sway) so they read organic, not lathe-turned.
export const TRUNKS = VARIANTS.map((v, vi) => {
  const h = v.fork + 0.25;
  const g = new CylinderGeometry(v.trunkR[0], v.trunkR[1], h, 12, 6);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const f =
      1 +
      0.1 * Math.sin(ang * 3 + y * 2.1 + vi * 1.7) +
      0.07 * Math.sin(ang * 5 - y * 3.3) +
      0.05 * Math.sin(y * 7.7 + ang * 2 + vi);
    pos.setX(i, x * f + 0.045 * Math.sin(y * 2.4 + vi)); // radial bumps + gentle sway
    pos.setZ(i, z * f + 0.03 * Math.sin(y * 3.1 - vi));
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.translate(0, h / 2, 0);
  return g;
});

export interface Seg {
  pos: [number, number, number];
  quat: Quaternion;
  len: number;
  thick: number;
}
export interface BranchDef {
  low: Seg;
  tip: Seg;
  twig?: Seg;
}

function seg(from: Vector3, to: Vector3, thick: number, overshoot = 1): Seg {
  const dir = to.clone().sub(from);
  const len = dir.length() * overshoot;
  return {
    pos: [from.x, from.y, from.z],
    quat: new Quaternion().setFromUnitVectors(UP, dir.normalize()),
    len,
    thick,
  };
}

// One branch per clump = TWO segments through an elbow (steep near the trunk,
// bending outward to the clump), tips reaching into the canopy; some branches
// grow a thin secondary twig at the elbow.
export const BRANCHES: BranchDef[][] = VARIANTS.map((v) =>
  v.clumps.map((cl, k) => {
    const fork = new Vector3(0, v.fork, 0);
    const end = new Vector3(cl.x, cl.y, cl.z);
    const horiz = Math.hypot(cl.x, cl.z);
    // elbow: steeper rise near the trunk, then the limb flattens outward
    const elbow = new Vector3(cl.x * 0.42, v.fork + (cl.y - v.fork) * 0.55 + horiz * 0.14, cl.z * 0.42);
    const thick = 0.75 + cl.r * 0.2;
    const def: BranchDef = {
      low: seg(fork, elbow, thick),
      tip: seg(elbow, end, thick * 0.9, 1.25), // thin tapered limb, tip pokes past centre
    };
    // occasional thin secondary twig off the elbow
    if (k % 2 === 0) {
      const tipDir = end.clone().sub(elbow).normalize();
      const perp = new Vector3().crossVectors(tipDir, UP).normalize().multiplyScalar(k % 4 < 2 ? 1 : -1);
      const twigDir = perp.multiplyScalar(0.55).add(new Vector3(0, 0.8, 0)).normalize();
      const twigEnd = elbow.clone().addScaledVector(twigDir, 0.45 + cl.r * 0.35);
      def.twig = seg(elbow, twigEnd, 0.5);
    }
    return def;
  }),
);
