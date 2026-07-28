"use client";

import { ReactLenis } from "lenis/react";

/**
 * Lenis smooth scrolling (DESIGN_SPEC §4 B1). Kept gentle — no extreme inertia.
 * GSAP ScrollTrigger is synced to Lenis where scroll-scrubbed sections are built.
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  return (
    <ReactLenis
      root
      options={{
        lerp: 0.1,
        smoothWheel: true,
        wheelMultiplier: 1,
      }}
    >
      {children}
    </ReactLenis>
  );
}
