"use client";

import { motion } from "motion/react";
import MagneticButton from "@/components/contact/MagneticButton";

const ease = [0.22, 1, 0.36, 1] as const;

// TODO: confirm the public contact email (old portfolio used an @example.com placeholder).
const EMAIL = "vishal2983kumar@example.com";
const SOCIALS = [
  { label: "GitHub", href: "https://github.com/I-Vishal-Kumar" },
  { label: "Instagram", href: "https://www.instagram.com/joker._9.0/" },
  { label: "Email", href: `mailto:${EMAIL}` },
];

export default function Contact() {
  return (
    <section
      id="contact"
      className="relative mx-auto flex min-h-[80vh] max-w-5xl flex-col items-center justify-center px-8 py-28 text-center md:px-14"
    >
      <motion.p
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.6, ease }}
        className="font-hand text-2xl text-accent"
      >
        the last seed
      </motion.p>

      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.7, ease }}
        className="mt-2 max-w-3xl font-display text-5xl font-semibold leading-[1.05] tracking-tight text-balance md:text-7xl"
      >
        Let&apos;s grow something together.
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.6, ease, delay: 0.05 }}
        className="mt-6 max-w-md text-lg text-ink-muted"
      >
        Open to full-stack roles and freelance builds. The fastest way to reach
        me is email — or grab the résumé.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.6, ease, delay: 0.1 }}
        className="mt-10 flex flex-col items-center gap-5"
      >
        <MagneticButton
          href="/resume.pdf"
          external
          className="inline-block rounded-full bg-accent px-8 py-4 text-base font-medium text-canvas"
        >
          Download Résumé ↓
        </MagneticButton>

        <a
          href={`mailto:${EMAIL}`}
          className="text-lg underline decoration-accent/40 decoration-2 underline-offset-4 transition-colors hover:decoration-accent"
        >
          {EMAIL}
        </a>

        <div className="mt-2 flex items-center gap-6 text-sm text-ink-muted">
          {SOCIALS.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-accent"
            >
              {s.label}
            </a>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
