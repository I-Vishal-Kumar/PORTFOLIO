"use client";

import { useSeason } from "@/components/providers/SeasonProvider";
import { SEASON_META, VISIBLE_SEASONS } from "@/lib/seasons";
import type { Season } from "@/lib/seasons";

/**
 * Season switcher (DESIGN_SPEC §3 Hero). Foundation version: a clean row of
 * accent swatches. The radial menu + shader-dissolve transition (special
 * interaction #2) layer on in the Hero phase. Monsoon appears only once unlocked.
 */
export default function SeasonSwitcher() {
  const { season, setSeason, monsoonUnlocked } = useSeason();

  const seasons: Season[] = monsoonUnlocked
    ? [...VISIBLE_SEASONS, "monsoon"]
    : [...VISIBLE_SEASONS];

  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-surface/60 px-3 py-2 backdrop-blur-md">
      {seasons.map((s) => {
        const meta = SEASON_META[s];
        const active = s === season;
        return (
          <button
            key={s}
            type="button"
            onClick={() => setSeason(s)}
            aria-label={`Switch to ${meta.label}`}
            aria-pressed={active}
            title={meta.label}
            className="group relative grid place-items-center"
          >
            <span
              className="block rounded-full transition-all duration-300"
              style={{
                width: active ? 18 : 12,
                height: active ? 18 : 12,
                backgroundColor: meta.accent,
                boxShadow: active ? `0 0 14px ${meta.accent}` : "none",
                opacity: active ? 1 : 0.55,
              }}
            />
          </button>
        );
      })}
    </div>
  );
}
