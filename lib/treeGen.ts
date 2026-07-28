// Deterministic ILLUSTRATED tree generator for the Greenhouse (v2).
// v1 drew straight polylines with stroke caps — it read as a diagram. v2 builds
// the two things real 2D tree illustrations are made of (see STORY refs:
// tuts+ 2D tree shapes, ez-tree taper, Ghibli foliage breakdowns):
//   1. BRANCHES as curved, TAPERED filled shapes — each limb is a cubic bézier
//      centreline sampled and offset by a lerped half-width into a closed path,
//      with a root flare on the trunk.
//   2. CANOPY as bubble CLUSTERS (one per outer limb + a crown) that the
//      renderer layers shadow/mid/highlight — not individual leaves.
// Pure + seeded → SSR and client render identical geometry.

export interface TreeBranchShape {
  /** Closed filled outline path (the tapered limb). */
  d: string;
  /** Base point — the limb sprouts (scales) from here on scroll. */
  bx: number;
  by: number;
  level: number;
}

export interface TreeCluster {
  x: number;
  y: number;
  r: number;
  /** Stable per-cluster jitter seeds (0..1) for the blob layout. */
  j: [number, number, number];
}

export interface TreeTip {
  x: number;
  y: number;
  /** Outward direction (radians) — used to splay fruit labels outward. */
  angle: number;
}

export interface GeneratedTree {
  branches: TreeBranchShape[];
  clusters: TreeCluster[];
  tips: TreeTip[];
  maxLevel: number;
}

// Children per level. Product = tip count. [3,3,2] → 18 tips = 18 skills.
const CHILD_COUNTS = [3, 3, 2];

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = 9; // samples per limb outline

export function generateTree(): GeneratedTree {
  const branches: TreeBranchShape[] = [];
  const clusters: TreeCluster[] = [];
  const tips: TreeTip[] = [];
  const rnd = mulberry32(70023);
  const maxLevel = CHILD_COUNTS.length;

  /**
   * Grow one limb as a curved tapered shape; returns its end + end tangent.
   * The centreline bends from `angle` toward `angle + curl` (an S-ish arc).
   */
  function limb(
    x: number,
    y: number,
    angle: number,
    len: number,
    w0: number,
    w1: number,
    level: number,
  ): { x: number; y: number; angle: number } {
    const curl = (rnd() - 0.5) * (level === 0 ? 0.3 : 0.85);
    const a2 = angle + curl;
    const mid = (angle + a2) / 2;
    const p0 = { x, y };
    const p3 = { x: x + Math.cos(mid) * len, y: y + Math.sin(mid) * len };
    const c1 = { x: x + Math.cos(angle) * len * 0.38, y: y + Math.sin(angle) * len * 0.38 };
    const c2 = { x: p3.x - Math.cos(a2) * len * 0.34, y: p3.y - Math.sin(a2) * len * 0.34 };

    // sample the cubic + its tangent
    const pts: { x: number; y: number; tx: number; ty: number }[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const u = 1 - t;
      const px =
        u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x;
      const py =
        u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y;
      const dx =
        3 * u * u * (c1.x - p0.x) + 6 * u * t * (c2.x - c1.x) + 3 * t * t * (p3.x - c2.x);
      const dy =
        3 * u * u * (c1.y - p0.y) + 6 * u * t * (c2.y - c1.y) + 3 * t * t * (p3.y - c2.y);
      const dl = Math.hypot(dx, dy) || 1;
      pts.push({ x: px, y: py, tx: dx / dl, ty: dy / dl });
    }

    // offset both sides by the tapered half-width (+ root flare on the trunk)
    const left: string[] = [];
    const right: string[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      let hw = (w0 + (w1 - w0) * t) / 2;
      if (level === 0) hw *= 1 + 1.1 * Math.max(0, (0.16 - t) / 0.16); // root flare
      const p = pts[i];
      const nx = -p.ty;
      const ny = p.tx;
      left.push(`${(p.x + nx * hw).toFixed(1)} ${(p.y + ny * hw).toFixed(1)}`);
      right.unshift(`${(p.x - nx * hw).toFixed(1)} ${(p.y - ny * hw).toFixed(1)}`);
    }
    branches.push({
      d: `M ${left[0]} L ${left.slice(1).join(" L ")} L ${right.join(" L ")} Z`,
      bx: p0.x,
      by: p0.y,
      level,
    });
    return { x: p3.x, y: p3.y, angle: a2 };
  }

  function grow(x: number, y: number, angle: number, len: number, w: number, level: number) {
    const wEnd = level >= maxLevel ? 2.5 : Math.max(w * 0.62, 4);
    const end = limb(x, y, angle, len, w, wEnd, level);

    if (level >= maxLevel) {
      tips.push({ x: end.x, y: end.y, angle: end.angle });
      return;
    }
    // a bubble cluster crowns each second-tier limb end
    if (level === maxLevel - 1) {
      clusters.push({
        x: end.x,
        y: end.y - 8,
        r: 62 + rnd() * 26,
        j: [rnd(), rnd(), rnd()],
      });
    }

    const nc = CHILD_COUNTS[level];
    const spread = (level === 0 ? 1.5 : 1.05) + rnd() * 0.35;
    for (let i = 0; i < nc; i++) {
      const f = nc === 1 ? 0.5 : i / (nc - 1);
      const childAngle = end.angle - spread / 2 + f * spread + (rnd() - 0.5) * 0.22;
      const childLen = len * (0.66 + rnd() * 0.12);
      grow(end.x, end.y, childAngle, childLen, wEnd, level + 1);
    }
  }

  // Root: bottom-centre, growing up. Short trunk, canopy dominates.
  grow(500, 1320, -Math.PI / 2, 250, 64, 0);

  // crown cluster at the canopy centroid (fills the middle of the silhouette)
  if (clusters.length > 0) {
    let cx = 0;
    let cy = 0;
    for (const c of clusters) {
      cx += c.x;
      cy += c.y;
    }
    cx /= clusters.length;
    cy /= clusters.length;
    clusters.push({ x: cx, y: cy - 26, r: 88, j: [rnd(), rnd(), rnd()] });
  }

  return { branches, clusters, tips, maxLevel };
}
