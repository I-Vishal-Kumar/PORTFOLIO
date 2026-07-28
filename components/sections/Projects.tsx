"use client";

import { motion } from "motion/react";
import { PROJECTS } from "@/lib/projects";
import ProjectCard from "@/components/projects/ProjectCard";

/**
 * Featured Projects — the star of the portfolio (DESIGN_SPEC §3.2).
 * Sits directly after the hero; engineering-first case studies.
 */
export default function Projects() {
  return (
    <section id="projects" className="relative mx-auto max-w-6xl px-8 py-28 md:px-14 md:py-36">
      {/* Section header */}
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mb-20 max-w-2xl"
      >
        <p className="font-hand text-2xl text-accent">selected work</p>
        <h2 className="mt-1 font-display text-5xl font-semibold tracking-tight md:text-6xl">
          Featured Projects
        </h2>
        <p className="mt-4 text-lg text-ink-muted">
          The engineering, not the decoration. Each one is a real product —
          here&apos;s the problem it solved, how it&apos;s built, and what it shipped.
        </p>
      </motion.header>

      {/* Case studies */}
      <div className="space-y-28 md:space-y-36">
        {PROJECTS.map((project, i) => (
          <ProjectCard key={project.index} project={project} flip={i % 2 === 1} />
        ))}
      </div>
    </section>
  );
}
