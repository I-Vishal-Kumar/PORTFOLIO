"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import CountUp from "@/components/garden/CountUp";
import ContributionGarden from "@/components/garden/ContributionGarden";
import { GITHUB, LEETCODE, EDUCATION, STATS_ARE_MOCK } from "@/lib/stats";

// 3D garden is client-only WebGL — load on demand when the user toggles it.
const ContributionGarden3D = dynamic(
  () => import("@/components/garden/ContributionGarden3D"),
  { ssr: false, loading: () => <div className="h-[340px] w-full" /> },
);

const ease = [0.22, 1, 0.36, 1] as const;

export default function Garden() {
  const [view, setView] = useState<"2d" | "3d">("2d");
  return (
    <section
      id="garden"
      className="relative mx-auto max-w-6xl px-8 py-28 md:px-14 md:py-36"
    >
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.6, ease }}
        className="mb-12 max-w-2xl"
      >
        <p className="font-hand text-2xl text-accent">where I plant commits</p>
        <h2 className="mt-1 font-display text-5xl font-semibold tracking-tight md:text-6xl">
          The Garden of Work
        </h2>
        <p className="mt-4 text-lg text-ink-muted">
          Every contribution is a seed. Here&apos;s the proof-of-work — GitHub
          activity and problem-solving, grown over time.
          {STATS_ARE_MOCK && (
            <span className="ml-2 rounded-full border border-white/10 px-2 py-0.5 align-middle font-hand text-sm text-ink-muted">
              sample data — live stats coming
            </span>
          )}
        </p>
      </motion.header>

      {/* GitHub stat cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Repositories" value={GITHUB.repos} />
        <Stat label="Stars earned" value={GITHUB.stars} />
        <Stat label="Followers" value={GITHUB.followers} />
        <Stat label="Contributions / yr" value={GITHUB.contributionsThisYear} />
      </div>

      {/* Contribution garden */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.6, ease }}
        className="mt-6 rounded-2xl border border-white/10 bg-surface/40 p-6"
      >
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-muted">@{GITHUB.username}</p>
            <p className="font-display text-2xl font-semibold">
              <CountUp to={GITHUB.contributionsThisYear} /> contributions this year
            </p>
          </div>
          <div className="flex items-center gap-4">
            {view === "2d" && <Legend />}
            <ViewToggle view={view} setView={setView} />
          </div>
        </div>
        {view === "2d" ? <ContributionGarden /> : <ContributionGarden3D />}
      </motion.div>

      {/* LeetCode + Education */}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <LeetCodePanel />
        <EducationPanel />
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.5, ease }}
      className="rounded-2xl border border-white/10 bg-surface/40 p-5"
    >
      <p className="font-display text-4xl font-semibold text-accent">
        <CountUp to={value} />
      </p>
      <p className="mt-1 text-sm text-ink-muted">{label}</p>
    </motion.div>
  );
}

function ViewToggle({
  view,
  setView,
}: {
  view: "2d" | "3d";
  setView: (v: "2d" | "3d") => void;
}) {
  return (
    <div className="flex rounded-full border border-white/10 bg-canvas/40 p-0.5 text-xs">
      {(["2d", "3d"] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => setView(v)}
          className={`rounded-full px-3 py-1 font-medium transition-colors ${
            view === v ? "bg-accent text-canvas" : "text-ink-muted hover:text-ink"
          }`}
        >
          {v === "2d" ? "2D" : "3D garden"}
        </button>
      ))}
    </div>
  );
}

function Legend() {
  const MIX = [8, 18, 40, 64, 92];
  return (
    <div className="hidden items-center gap-1.5 text-xs text-ink-muted sm:flex">
      <span>less</span>
      {MIX.map((m, i) => (
        <span
          key={i}
          className="size-3 rounded-[3px]"
          style={{
            backgroundColor:
              i === 0
                ? "color-mix(in srgb, var(--ink) 8%, transparent)"
                : `color-mix(in srgb, var(--accent) ${m}%, transparent)`,
          }}
        />
      ))}
      <span>more</span>
    </div>
  );
}

function LeetCodePanel() {
  const pct = LEETCODE.totalSolved / LEETCODE.totalProblems;
  const r = 54;
  const c = 2 * Math.PI * r;
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.6, ease }}
      className="rounded-2xl border border-white/10 bg-surface/40 p-6"
    >
      <p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-ink-muted">
        LeetCode
      </p>
      <div className="flex items-center gap-6">
        <div className="relative grid place-items-center">
          <svg width={140} height={140} viewBox="0 0 140 140">
            <circle cx={70} cy={70} r={r} className="stroke-white/10" strokeWidth={12} fill="none" />
            <motion.circle
              cx={70}
              cy={70}
              r={r}
              className="stroke-accent"
              strokeWidth={12}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              whileInView={{ strokeDashoffset: c * (1 - pct) }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 1.4, ease }}
              transform="rotate(-90 70 70)"
            />
          </svg>
          <div className="absolute text-center">
            <p className="font-display text-3xl font-semibold">
              <CountUp to={LEETCODE.totalSolved} />
            </p>
            <p className="text-xs text-ink-muted">/ {LEETCODE.totalProblems}</p>
          </div>
        </div>
        <div className="space-y-2 text-sm">
          <Breakdown label="Easy" value={LEETCODE.easy} />
          <Breakdown label="Medium" value={LEETCODE.medium} />
          <Breakdown label="Hard" value={LEETCODE.hard} />
          <p className="pt-1 text-xs text-ink-muted">{LEETCODE.rankingPercentile}</p>
        </div>
      </div>
    </motion.div>
  );
}

function Breakdown({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="size-2 rounded-full bg-accent" />
      <span className="w-16 text-ink-muted">{label}</span>
      <span className="font-medium">
        <CountUp to={value} />
      </span>
    </div>
  );
}

function EducationPanel() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.6, ease }}
      className="rounded-2xl border border-white/10 bg-surface/40 p-6"
    >
      <p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-ink-muted">
        Education
      </p>
      <div className="space-y-5">
        {EDUCATION.map((e) => (
          <div key={e.level}>
            <div className="flex items-baseline justify-between">
              <p className="font-medium">{e.level}</p>
              <p className="text-sm text-accent">{e.score}</p>
            </div>
            <p className="text-xs text-ink-muted">{e.place}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-accent"
                initial={{ width: 0 }}
                whileInView={{ width: `${e.pct}%` }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ duration: 1.2, ease }}
              />
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
