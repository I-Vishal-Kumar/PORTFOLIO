"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import SeasonSwitcher from "@/components/SeasonSwitcher";

// R3F worlds are client-only — never server-render them.
const GardenWorld = dynamic(() => import("@/components/three/GardenWorld"), {
  ssr: false,
  loading: () => <div className="size-full" />,
});
const ExploreSandbox = dynamic(() => import("@/components/world/ExploreSandbox"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-100 bg-black" />,
});

export default function Hero() {
  // The full drivable world opens as an IN-PAGE overlay (no route change), so the
  // hero's dive-in flows straight into it. Season carries over (shared provider).
  const [entered, setEntered] = useState(false);

  return (
    <section className="relative min-h-dvh w-full overflow-hidden">
      {/* Drivable world overlay — mounts on top of the whole page when entered */}
      {entered && (
        <div className="fixed inset-0 z-100">
          <ExploreSandbox onExit={() => setEntered(false)} />
        </div>
      )}

      {/* Soft season-tinted halo so the island floats in a glow, not a void.
          Transitions with the theme (CSS var → smooth on season change). */}
      <div
        className="absolute inset-0 z-0 transition-opacity duration-700"
        style={{
          background:
            "radial-gradient(52% 44% at 55% 40%, color-mix(in srgb, var(--accent) 13%, transparent), transparent 72%)",
        }}
      />

      {/* 3D preview (drag to orbit, click to dive in). Sits behind everything. */}
      <div className="absolute inset-0 z-0">
        <GardenWorld onEnter={() => setEntered(true)} />
      </div>

      {/* Readability scrim — lighter at top so the world shows, darker at bottom
          behind the headline. pointer-events-none so drags reach the canvas. */}
      <div className="pointer-events-none absolute inset-0 z-1 bg-linear-to-b from-canvas/30 via-transparent to-canvas" />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between px-8 py-6 md:px-14">
        <span className="font-display text-lg tracking-tight">VK</span>
        <div className="pointer-events-auto">
          <SeasonSwitcher />
        </div>
      </header>

      {/* Hero copy — pinned bottom-left. Container ignores pointer events so the
          world stays draggable; only the links re-enable them. */}
      <div className="pointer-events-none relative z-10 flex min-h-[calc(100dvh-84px)] flex-col justify-end px-8 pb-14 md:px-14">
        <p className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-surface/50 px-4 py-1.5 text-sm text-ink-muted backdrop-blur-sm">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          Open to work
        </p>

        <h1 className="font-display text-[clamp(3rem,9vw,8rem)] font-semibold leading-[0.9] tracking-tight">
          Vishal <span className="text-accent">Kumar</span>
        </h1>

        <p className="mt-5 max-w-md text-lg text-ink-muted">
          Full-stack developer <span className="text-ink">(MERN)</span>. I design
          and ship end-to-end web products — interfaces, APIs, and the systems
          behind them.
        </p>

        <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3">
          <button
            onClick={() => setEntered(true)}
            className="group rounded-full bg-accent px-6 py-3 text-sm font-medium text-canvas transition-transform hover:scale-[1.03]"
          >
            Enter the garden <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
          </button>
          <a
            href="/resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-white/15 px-6 py-3 text-sm font-medium backdrop-blur-sm transition-colors hover:border-accent hover:text-accent"
          >
            Download Résumé
          </a>
          <a
            href="#projects"
            className="rounded-full border border-white/15 px-6 py-3 text-sm font-medium backdrop-blur-sm transition-colors hover:border-accent hover:text-accent"
          >
            View work
          </a>
        </div>

        <p className="mt-8 flex items-center gap-2 text-sm text-ink-muted">
          <span className="font-hand text-base text-accent">click the island to drive in</span>
          <span className="mx-2 h-px w-8 bg-ink-muted/40" />
          drag to look · scroll for work
        </p>
      </div>
    </section>
  );
}
