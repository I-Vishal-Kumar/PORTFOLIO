"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { EXPERIENCE } from "@/lib/experience";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Experience() {
  return (
    <section
      id="experience"
      className="relative mx-auto max-w-5xl px-8 py-28 md:px-14 md:py-36"
    >
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.6, ease }}
        className="mb-16 max-w-2xl"
      >
        <p className="font-hand text-2xl text-accent">the road so far</p>
        <h2 className="mt-1 font-display text-5xl font-semibold tracking-tight md:text-6xl">
          Experience
        </h2>
      </motion.header>

      {/* Timeline — the understated "vine" (DESIGN_SPEC §3.3) */}
      <ol className="relative ml-2 border-l border-accent/25">
        {EXPERIENCE.map((role, i) => (
          <motion.li
            key={role.company}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease, delay: i * 0.05 }}
            className="relative pb-16 pl-8 last:pb-0 md:pl-12"
          >
            {/* Vine node */}
            <span className="absolute -left-[7px] top-1.5 size-3.5 rounded-full border-2 border-canvas bg-accent" />

            <div className="rounded-2xl border border-white/10 bg-surface/40 p-6 md:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-canvas/60">
                    <Image
                      src={role.logo}
                      alt={`${role.company} logo`}
                      width={32}
                      height={32}
                      className="object-contain"
                    />
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-semibold tracking-tight">
                      {role.title}
                    </h3>
                    <a
                      href={role.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-accent underline-offset-4 hover:underline"
                    >
                      {role.company} ↗
                    </a>
                  </div>
                </div>
                <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-ink-muted">
                  {role.period}
                </span>
              </div>

              <ul className="mt-5 space-y-2.5">
                {role.highlights.map((h, hi) => (
                  <li key={hi} className="flex gap-3 text-sm leading-relaxed text-ink/90">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent/70" />
                    {h}
                  </li>
                ))}
              </ul>

              {role.tech && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {role.tech.map((t) => (
                    <li
                      key={t}
                      className="rounded-full border border-white/10 bg-canvas/50 px-3 py-1 text-xs text-ink-muted"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
