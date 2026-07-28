// GitHub / LeetCode Garden data — DESIGN_SPEC §3.5.
//
// ⚠️ MOCK DATA — placeholder until wired to real sources (same pattern as the
// project screenshots). Swap-in later:
//   - GitHub stats + contribution calendar → public REST API + a contributions
//     proxy for `I-Vishal-Kumar` (no token).
//   - LeetCode → public GraphQL endpoint once the username is provided.
// Keep this file's shape; only the values/source change.

export const STATS_ARE_MOCK = true;

export interface GitHubStats {
  username: string;
  repos: number;
  stars: number;
  followers: number;
  contributionsThisYear: number;
}

export const GITHUB: GitHubStats = {
  username: "I-Vishal-Kumar",
  repos: 28, // TODO real
  stars: 47, // TODO real
  followers: 19, // TODO real
  contributionsThisYear: 1240, // TODO real
};

export interface LeetCodeStats {
  username: string | null;
  totalSolved: number;
  totalProblems: number;
  easy: number;
  medium: number;
  hard: number;
  rankingPercentile: string;
}

export const LEETCODE: LeetCodeStats = {
  username: null, // TODO provide handle
  totalSolved: 44, // from original portfolio (44/100)
  totalProblems: 100,
  easy: 28, // TODO real breakdown
  medium: 14, // TODO real
  hard: 2, // TODO real
  rankingPercentile: "Top 25%", // TODO real
};

export interface Education {
  level: string;
  place: string;
  score: string;
  /** 0–100 for the progress bar. */
  pct: number;
}

export const EDUCATION: Education[] = [
  { level: "B.Tech", place: "Bhagwati Institute, Ghaziabad", score: "7.73 CGPA", pct: 77.3 },
  { level: "Senior Secondary", place: "D.A.V. Public School, Jharkhand", score: "82.3%", pct: 82.3 },
  { level: "Secondary", place: "D.A.V. Public School, Jharkhand", score: "76.8%", pct: 76.8 },
];

// Deterministic mock contribution grid (53 weeks × 7 days, intensity 0–4),
// weighted to look busier in recent weeks. Seeded so SSR/client match.
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CONTRIB_WEEKS = 53;
export const CONTRIB_GRID: number[][] = (() => {
  const r = mulberry32(424242);
  const grid: number[][] = [];
  for (let w = 0; w < CONTRIB_WEEKS; w++) {
    const col: number[] = [];
    for (let d = 0; d < 7; d++) {
      const recency = w / CONTRIB_WEEKS;
      const base = r() * (0.45 + recency * 0.85);
      const intensity = base < 0.4 ? 0 : base < 0.6 ? 1 : base < 0.78 ? 2 : base < 0.92 ? 3 : 4;
      col.push(intensity);
    }
    grid.push(col);
  }
  return grid;
})();
