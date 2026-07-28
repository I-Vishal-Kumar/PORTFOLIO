"use client";

import Link from "next/link";
import { ZONES } from "@/lib/world/zones";
import { PROJECTS } from "@/lib/projects";
import { EXPERIENCE } from "@/lib/experience";
import { SKILLS } from "@/lib/skills";
import { GITHUB, LEETCODE, EDUCATION, STATS_ARE_MOCK } from "@/lib/stats";

/**
 * Discovery panel — a right-side drawer that opens when you "view" a zone.
 * Content is pulled straight from the same `lib/*` data the scroll site uses
 * (single source of truth). Text lives in this DOM overlay, not in 3D.
 */
export default function ZonePanel({ id, onClose }: { id: string; onClose: () => void }) {
  const zone = ZONES.find((z) => z.id === id);
  if (!zone) return null;

  return (
    <div className="pointer-events-auto absolute inset-y-0 right-0 z-80 flex w-full max-w-md flex-col border-l border-white/10 bg-[#0b140d]/92 text-[#F3F1E8] shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-[#F3F1E8]/50">{zone.blurb}</div>
          <h2 className="text-2xl font-semibold" style={{ color: zone.color }}>{zone.label}</h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded-full border border-white/15 px-3 py-1 text-sm text-[#F3F1E8]/80 transition hover:bg-white/10"
        >
          ✕ Esc
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm leading-relaxed">
        {id === "projects" &&
          PROJECTS.map((p) => (
            <div key={p.index} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <span className="text-xs text-[#F3F1E8]/50">{p.year}</span>
              </div>
              <div className="text-[#8FE388]">{p.tagline}</div>
              <p className="mt-2 text-[#F3F1E8]/75">{p.solution}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.tech.map((t) => (
                  <span key={t} className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{t}</span>
                ))}
              </div>
              {p.links.live && (
                <div className="mt-3 text-xs">
                  <a href={p.links.live} target="_blank" rel="noreferrer" className="text-[#9BC9FF] underline underline-offset-2">
                    Live{p.liveStatus === "down" ? " (currently offline)" : ""} ↗
                  </a>
                </div>
              )}
            </div>
          ))}

        {id === "experience" &&
          EXPERIENCE.map((e) => (
            <div key={e.company} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold">{e.company}</h3>
                <span className="text-xs text-[#F3F1E8]/50">{e.period}</span>
              </div>
              <div className="text-[#9BC9FF]">{e.title}</div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[#F3F1E8]/75">
                {e.highlights.map((h, i) => (
                  <li key={i}>{h.replace(/^\[draft\]\s*/, "")}</li>
                ))}
              </ul>
            </div>
          ))}

        {id === "skills" && (
          <div className="flex flex-wrap gap-2">
            {SKILLS.map((s) => (
              <span key={s.name} className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1">{s.name}</span>
            ))}
          </div>
        )}

        {id === "stats" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["Repos", GITHUB.repos],
                ["Stars", GITHUB.stars],
                ["Followers", GITHUB.followers],
                ["Contributions", GITHUB.contributionsThisYear],
              ].map(([label, n]) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                  <div className="text-2xl font-semibold text-[#b07cd0]">{n}</div>
                  <div className="text-xs text-[#F3F1E8]/55">{label}</div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="font-semibold">LeetCode</div>
              <div className="text-[#F3F1E8]/75">{LEETCODE.totalSolved} / {LEETCODE.totalProblems} solved · {LEETCODE.rankingPercentile}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="font-semibold">Education</div>
              <ul className="mt-1 space-y-1 text-[#F3F1E8]/75">
                {EDUCATION.map((ed) => (
                  <li key={ed.level}>{ed.level} — {ed.place} · {ed.score}</li>
                ))}
              </ul>
            </div>
            {STATS_ARE_MOCK && <p className="text-xs text-[#F3F1E8]/40">Stats are placeholder values pending live API wiring.</p>}
          </div>
        )}

        {id === "contact" && (
          <div className="space-y-4">
            <p className="text-[#F3F1E8]/80">Like what you found in the garden? Let&apos;s talk.</p>
            <div className="flex flex-col gap-2">
              <a href={`https://github.com/${GITHUB.username}`} target="_blank" rel="noreferrer" className="rounded-lg border border-white/15 px-4 py-2 text-center transition hover:bg-white/10">
                GitHub — @{GITHUB.username} ↗
              </a>
              <Link href="/#contact" className="rounded-lg border border-white/15 px-4 py-2 text-center transition hover:bg-white/10">
                Open the contact form →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
