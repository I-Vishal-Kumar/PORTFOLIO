// Season system — single source of truth for the Living Garden theme.
// Palettes here MUST stay in sync with the CSS variables in app/globals.css.
// See DESIGN_SPEC.md §2 (Art Direction).

export const VISIBLE_SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type VisibleSeason = (typeof VISIBLE_SEASONS)[number];
export type Season = VisibleSeason | "monsoon";

export type ParticleKind = "petals" | "leaves" | "fallingLeaves" | "snow" | "rain";

export interface SeasonMeta {
  label: string;
  /** Accent hex — mirrors --accent in CSS, used by Three.js / swatches. */
  accent: string;
  /** Canvas/background hex — mirrors --canvas in CSS. */
  canvas: string;
  /** Particle type that drifts in this season's atmosphere. */
  particle: ParticleKind;
  /** Short mood line, used in the hero season indicator. */
  mood: string;
  /** Whether the season is hidden until unlocked (Monsoon easter egg). */
  hidden?: boolean;
}

export const SEASON_META: Record<Season, SeasonMeta> = {
  spring: { label: "Spring", accent: "#FF8FC7", canvas: "#170D18", particle: "petals", mood: "bloom at dusk" },
  summer: { label: "Summer", accent: "#8FE388", canvas: "#0E1A12", particle: "leaves", mood: "night garden" },
  autumn: { label: "Autumn", accent: "#FF9B45", canvas: "#1A120C", particle: "fallingLeaves", mood: "golden hour" },
  winter: { label: "Winter", accent: "#9BC9FF", canvas: "#0C1220", particle: "snow", mood: "first snow" },
  monsoon: { label: "Monsoon", accent: "#5FD3D6", canvas: "#0A1413", particle: "rain", mood: "the lost season", hidden: true },
};

/** Month (1-12) → season, mirroring the original portfolio's logic. */
export function monthToSeason(month: number): VisibleSeason {
  if ([3, 4, 5].includes(month)) return "spring";
  if ([6, 7, 8].includes(month)) return "summer";
  if ([9, 10, 11].includes(month)) return "autumn";
  return "winter";
}

export function currentSeason(): VisibleSeason {
  return monthToSeason(new Date().getMonth() + 1);
}
