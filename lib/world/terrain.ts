// Terrain shaping for the world ground.
//
// The playable garden (inside the fence, r ≲ 72) stays FLAT at y=0 so the box
// collider, the kart, and every placed prop stay grounded with no float. Beyond
// the fence the ground is a sandy SHORE sloping gently below sea level — the
// garden is an island; the Sea plane (y ≈ -1.1) meets it partway down the slope.
// (The kart can't reach the shore, so it needs no collider.)

/** Height (y) of the ground at world (x, z). 0 inside the play area. */
export function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const t = Math.min(1, Math.max(0, (r - 74) / 26)); // 0 inside fence → 1 by ~100
  const falloff = t * t * (3 - 2 * t); // smoothstep
  const dune = Math.sin(x * 0.05) * Math.cos(z * 0.06) * 0.4; // subtle beach undulation
  return (-2.6 + dune) * falloff;
}

// ---------------------------------------------------------------------------
// Path network (WORLD_FIX_PLAN §3): central plaza + 5 spokes to the zone
// beacons + a ring road + a court at each beacon + a short spur to the VISHAL
// sign/ramp. Bare earth now MEANS path; the meadow is grass-dominant.
// These constants MUST stay in sync with the GLSL `bare()` in ExploreSandbox.
// ---------------------------------------------------------------------------
const SPOKES: [number, number][] = [
  [0, -42], // projects
  [42, -12], // experience
  [30, 32], // skills
  [-30, 32], // stats
  [-42, -12], // contact
  [0, 18], // spur to the VISHAL sign + ramp
];
const PLAZA_R = 8;
const RING_R = 43;
const COURT_R = 5;
const PATH_HALF = 1.5;
const RING_HALF = 1.6;
const FEATHER = 2.4;

function segDist(px: number, pz: number, bx: number, bz: number): number {
  const h = Math.min(1, Math.max(0, (px * bx + pz * bz) / (bx * bx + bz * bz)));
  return Math.hypot(px - bx * h, pz - bz * h);
}

/** 1 on paths/plaza/courts, feathering to 0 in the meadow. */
export function bareness(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let d = r - PLAZA_R;
  d = Math.min(d, Math.abs(r - RING_R) - RING_HALF);
  for (const [bx, bz] of SPOKES) {
    d = Math.min(d, segDist(x, z, bx, bz) - PATH_HALF);
    if (bz !== 18) d = Math.min(d, Math.hypot(x - bx, z - bz) - COURT_R);
  }
  d += Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.9; // organic edge wobble
  const t = Math.min(1, Math.max(0, d / FEATHER));
  return 1 - t * t * (3 - 2 * t);
}

/** Meadow lushness noise, biased grass-dominant (~85% above threshold). */
export function meadowNoise(x: number, z: number): number {
  const n =
    Math.sin(x * 0.07 + 1.0) * Math.cos(z * 0.06) * 0.4 +
    Math.sin((x + z) * 0.085 + 2.0) * 0.32 +
    Math.sin(x * 0.16 - 0.5) * Math.cos(z * 0.14) * 0.26 +
    Math.sin(x * 0.37 + 0.5) * Math.cos(z * 0.43 + 1.0) * 0.18;
  return Math.min(1, Math.max(0, 0.68 + n * 0.32));
}

/**
 * Grass-coverage field, 0..1: meadow noise carved by the path network. Drives
 * the ground colour (GLSL mirror in ExploreSandbox), grass-tuft placement and
 * flower placement, so they all agree: ~0 on paths/plaza, high in the meadow.
 */
export function grassCoverage(x: number, z: number): number {
  return meadowNoise(x, z) * (1 - bareness(x, z));
}
