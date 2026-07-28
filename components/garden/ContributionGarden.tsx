"use client";

import { motion } from "motion/react";
import { CONTRIB_GRID } from "@/lib/stats";

/**
 * GitHub contribution calendar rendered as garden beds (DESIGN_SPEC §3.5):
 * each day is a cell whose "growth" (accent intensity) reflects activity.
 * Reads as both a familiar contribution graph and a seasonal garden bed.
 */

// intensity 0–4 → accent mix %.
const MIX = [0, 18, 40, 64, 92];

export default function ContributionGarden() {
  return (
    <div className="overflow-x-auto">
      <div className="flex gap-[3px]" style={{ minWidth: "max-content" }}>
        {CONTRIB_GRID.map((week, w) => (
          <div key={w} className="flex flex-col gap-[3px]">
            {week.map((intensity, d) => (
              <motion.span
                key={d}
                initial={{ opacity: 0, scale: 0.6 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: Math.min(w * 0.006 + d * 0.004, 0.6) }}
                className="size-3 rounded-[3px]"
                style={{
                  backgroundColor:
                    intensity === 0
                      ? "color-mix(in srgb, var(--ink) 8%, transparent)"
                      : `color-mix(in srgb, var(--accent) ${MIX[intensity]}%, transparent)`,
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
