import type { ArchNode } from "@/lib/projects";

/**
 * Small, clean system diagram per project (DESIGN_SPEC §3.2).
 * Horizontal flow of labelled nodes connected by arrows, with an optional
 * caption for auxiliary flow (cron job, ephemeral room, etc.).
 */
export default function ArchitectureDiagram({
  nodes,
  note,
}: {
  nodes: ArchNode[];
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-surface/40 p-5">
      <p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-ink-muted">
        Architecture
      </p>

      <div className="flex flex-wrap items-stretch gap-2">
        {nodes.map((node, i) => (
          <div key={node.id} className="flex items-stretch gap-2">
            <div className="flex min-w-[8.5rem] flex-col rounded-lg border border-white/10 bg-canvas/60 px-3 py-2.5">
              <span className="flex items-center gap-2 text-sm font-medium text-ink">
                <span className="size-1.5 rounded-full bg-accent" />
                {node.label}
              </span>
              {node.sub && (
                <span className="mt-0.5 pl-3.5 text-xs text-ink-muted">{node.sub}</span>
              )}
            </div>
            {i < nodes.length - 1 && (
              <span className="flex items-center text-accent/70" aria-hidden>
                <svg width="22" height="12" viewBox="0 0 22 12" fill="none">
                  <path
                    d="M0 6h19m0 0-5-5m5 5-5 5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
          </div>
        ))}
      </div>

      {note && (
        <p className="mt-4 border-t border-white/5 pt-3 text-sm leading-relaxed text-ink-muted">
          {note}
        </p>
      )}
    </div>
  );
}
