"use client";

import dynamic from "next/dynamic";

// The world canvas is heavy (three + rapier + wasm). Load it only on the
// client, on demand — `ssr: false` is allowed here because this is a Client
// Component (see Next 16 lazy-loading docs).
const ExploreSandbox = dynamic(() => import("@/components/world/ExploreSandbox"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0b140d] text-[#F3F1E8]">
      <div className="animate-pulse text-lg tracking-wide text-[#8FE388]">
        Planting the garden…
      </div>
    </div>
  ),
});

export default function ExplorePage() {
  return <ExploreSandbox />;
}
