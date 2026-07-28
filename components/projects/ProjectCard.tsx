"use client";

import { motion } from "motion/react";
import type { Project } from "@/lib/projects";
import MockupFrame from "./MockupFrame";
import ArchitectureDiagram from "./ArchitectureDiagram";

const ease = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};
const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};

export default function ProjectCard({
  project,
  flip,
}: {
  project: Project;
  flip: boolean;
}) {
  return (
    <motion.article
      variants={container}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.2 }}
      className="relative"
    >
      <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
        {/* Visual */}
        <motion.div
          variants={item}
          className={`relative ${flip ? "md:order-last" : ""}`}
        >
          <span className="pointer-events-none absolute -top-14 -left-2 z-0 font-display text-[7rem] font-semibold leading-none text-ink/5 select-none">
            {project.index}
          </span>
          <div className="relative z-10">
            <MockupFrame
              url={project.links.live ?? project.name}
              image={project.image}
              alt={`${project.name} screenshot`}
              kind={project.mockupKind}
            />
          </div>
        </motion.div>

        {/* Content */}
        <div>
          <motion.div variants={item} className="flex items-baseline gap-3">
            <h3 className="font-display text-4xl font-semibold tracking-tight">
              {project.name}
            </h3>
            <span className="text-sm text-ink-muted">{project.year}</span>
          </motion.div>
          <motion.p variants={item} className="mt-1 text-lg text-accent">
            {project.tagline}
          </motion.p>
          <motion.p variants={item} className="mt-1 text-sm text-ink-muted">
            {project.role}
          </motion.p>

          <motion.dl variants={item} className="mt-6 space-y-4">
            <Beat label="Problem" text={project.problem} />
            <Beat label="Solution" text={project.solution} />
            <Beat label="Impact" text={project.impact} accent />
          </motion.dl>

          {/* Tech */}
          <motion.ul variants={item} className="mt-6 flex flex-wrap gap-2">
            {project.tech.map((t) => (
              <li
                key={t}
                className="rounded-full border border-white/10 bg-surface/50 px-3 py-1 text-xs text-ink-muted"
              >
                {t}
              </li>
            ))}
          </motion.ul>

          {/* Links */}
          <motion.div variants={item} className="mt-6 flex flex-wrap items-center gap-3">
            {project.links.live &&
              (project.liveStatus === "down" ? (
                <span
                  title="Deployment currently offline"
                  className="cursor-not-allowed rounded-full border border-white/10 px-5 py-2.5 text-sm text-ink-muted/60"
                >
                  Live demo — offline
                </span>
              ) : (
                <a
                  href={project.links.live}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-canvas transition-transform hover:scale-[1.03]"
                >
                  Live ↗
                </a>
              ))}
            {project.links.github && (
              <a
                href={project.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-medium transition-colors hover:border-accent hover:text-accent"
              >
                GitHub ↗
              </a>
            )}
          </motion.div>
        </div>
      </div>

      {/* Architecture — full width under the case study */}
      <motion.div variants={item} className="mt-10">
        <ArchitectureDiagram
          nodes={project.architecture.nodes}
          note={project.architecture.note}
        />
      </motion.div>
    </motion.article>
  );
}

function Beat({
  label,
  text,
  accent,
}: {
  label: string;
  text: string;
  accent?: boolean;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3">
      <dt
        className={`pt-0.5 text-xs font-semibold uppercase tracking-[0.15em] ${
          accent ? "text-accent" : "text-ink-muted"
        }`}
      >
        {label}
      </dt>
      <dd className="text-sm leading-relaxed text-ink/90">{text}</dd>
    </div>
  );
}
