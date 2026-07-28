import Image from "next/image";

/**
 * Browser-chrome frame for project visuals (DESIGN_SPEC §3.2 — "screenshots first").
 * Until real screenshots land in /public/projects, renders a bespoke on-brand
 * wireframe per project kind. Pass `image` to swap in the real screenshot with
 * zero layout change.
 */
export default function MockupFrame({
  url,
  image,
  alt,
  kind,
}: {
  url: string;
  image?: string;
  alt: string;
  kind: "betting" | "transfer" | "ai";
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-surface shadow-2xl shadow-black/40">
      {/* Title bar */}
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex gap-1.5">
          <span className="size-3 rounded-full bg-white/15" />
          <span className="size-3 rounded-full bg-white/15" />
          <span className="size-3 rounded-full bg-white/15" />
        </div>
        <div className="flex-1 truncate rounded-md bg-canvas/60 px-3 py-1 text-center text-xs text-ink-muted">
          {url.replace(/^https?:\/\//, "")}
        </div>
      </div>

      {/* Viewport */}
      <div className="relative aspect-[16/10] w-full bg-canvas">
        {image ? (
          <Image src={image} alt={alt} fill className="object-cover object-top" />
        ) : (
          <>
            {kind === "betting" ? <BettingWireframe /> : kind === "transfer" ? <TransferWireframe /> : <AIWireframe />}
            <span className="absolute bottom-3 right-4 font-hand text-sm text-ink-muted/70">
              mockup — final screenshot soon
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/* ---- bespoke wireframe stubs (accent-tinted, intentional) ---- */

function BettingWireframe() {
  return (
    <div className="absolute inset-0 flex flex-col gap-3 p-5">
      {/* top nav */}
      <div className="flex items-center justify-between">
        <div className="h-3 w-20 rounded bg-accent/40" />
        <div className="flex gap-2">
          <div className="h-3 w-10 rounded bg-white/10" />
          <div className="h-3 w-10 rounded bg-white/10" />
          <div className="h-3 w-7 rounded bg-accent/30" />
        </div>
      </div>
      {/* match cards */}
      <div className="grid flex-1 grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col justify-between rounded-lg border border-white/10 bg-surface/60 p-3">
            <div className="flex items-center justify-between">
              <div className="size-5 rounded-full bg-white/15" />
              <div className="h-5 w-10 rounded bg-accent/30" />
              <div className="size-5 rounded-full bg-white/15" />
            </div>
            <div className="mt-2 flex items-center justify-center gap-2">
              <div className="h-6 w-8 rounded bg-accent/20" />
              <div className="text-xs text-ink-muted">:</div>
              <div className="h-6 w-8 rounded bg-white/10" />
            </div>
            <div className="mt-2 h-2 w-full rounded bg-white/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AIWireframe() {
  return (
    <div className="absolute inset-0 flex flex-col gap-3 p-5">
      {/* prompt bar */}
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-surface/60 p-2">
        <div className="h-3 flex-1 rounded bg-white/10" />
        <div className="h-6 w-16 rounded bg-accent/40" />
      </div>
      {/* generated-image gallery */}
      <div className="grid flex-1 grid-cols-3 gap-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="relative overflow-hidden rounded-lg border border-white/10 bg-linear-to-br from-accent/25 to-white/5">
            <div className="absolute bottom-1 left-1 h-1.5 w-8 rounded bg-white/15" />
          </div>
        ))}
      </div>
    </div>
  );
}

function TransferWireframe() {
  return (
    <div className="absolute inset-0 flex items-center justify-between gap-4 p-6">
      {/* device A */}
      <div className="flex flex-col items-center gap-2">
        <div className="h-20 w-12 rounded-lg border border-white/15 bg-surface/60" />
        <div className="h-2 w-10 rounded bg-white/10" />
      </div>
      {/* drop zone */}
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-accent/40 bg-accent/5 py-8">
        <div className="grid size-10 place-items-center rounded-full bg-accent/20">
          <div className="h-4 w-4 rotate-45 border-r-2 border-t-2 border-accent" />
        </div>
        <div className="h-2 w-24 rounded bg-white/10" />
        <div className="h-2 w-16 rounded bg-accent/30" />
      </div>
      {/* device B */}
      <div className="flex flex-col items-center gap-2">
        <div className="h-20 w-12 rounded-lg border border-white/15 bg-surface/60" />
        <div className="h-2 w-10 rounded bg-white/10" />
      </div>
    </div>
  );
}
