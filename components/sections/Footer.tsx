"use client";

import { useSeason, SEASON_META } from "@/components/providers/SeasonProvider";

/**
 * Footer (DESIGN_SPEC §3.7) — slim: name, season note, command-palette hint.
 * The ⌘K handler ships with the easter-egg layer; the hint is shown now.
 */
export default function Footer() {
  const { season } = useSeason();
  const meta = SEASON_META[season];

  return (
    <footer className="border-t border-white/10 px-8 py-10 md:px-14">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-ink-muted md:flex-row">
        <p>
          <span className="font-display text-base text-ink">Vishal Kumar</span>
          {" · built with Next.js, Three.js & a little sunlight"}
        </p>

        <p className="font-hand text-base">
          currently {meta.label.toLowerCase()} — {meta.mood}
        </p>

        <p className="flex items-center gap-2">
          press
          <kbd className="rounded-md border border-white/15 bg-surface/60 px-2 py-0.5 font-sans text-xs">
            ⌘K
          </kbd>
        </p>
      </div>
    </footer>
  );
}
