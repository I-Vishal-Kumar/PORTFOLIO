// Featured projects — DESIGN_SPEC §3.2.
// Engineering-first case studies: Problem → Solution → Impact + architecture.
//
// PLACEHOLDERS to replace later (flagged with TODO):
//  - impact metrics (real numbers beat invented ones)
//  - live URLs (both deployments currently 404 — see `liveStatus`)
//  - github repo URLs (unknown)
//  - screenshots (using MockupFrame stubs until real images land in /public/projects)

export interface ArchNode {
  id: string;
  label: string;
  sub?: string;
}

export interface Project {
  index: string;
  name: string;
  tagline: string;
  role: string;
  year: string;
  /** Picks the bespoke wireframe stub until a real screenshot is provided. */
  mockupKind: "betting" | "transfer" | "ai";
  /** Real screenshot path once available, e.g. "/projects/cb-football.png". */
  image?: string;
  problem: string;
  solution: string;
  /** TODO: replace bracketed metrics with real numbers. */
  impact: string;
  tech: string[];
  links: { live?: string; github?: string };
  /** "down" → render the live link as disabled/with a note (currently 404). */
  liveStatus?: "live" | "down";
  architecture: { nodes: ArchNode[]; note?: string };
}

export const PROJECTS: Project[] = [
  {
    index: "01",
    name: "CB Football",
    tagline: "Live match score-prediction platform",
    role: "Full-stack · solo build",
    year: "Feb 2024",
    mockupKind: "betting",
    problem:
      "Casual football fans had no lightweight way to predict live match scores and compete with friends in real time. Existing sites were heavy, account-walled, and slow to reflect what was happening on the pitch.",
    solution:
      "A Next.js platform that syncs live match data on a schedule via Vercel Cron, runs prediction and leaderboard logic against MongoDB, and serves a responsive Tailwind UI that updates as matches progress.",
    impact:
      "Cut bet-settlement processing time by ~60% with parallel processing + server actions. Live scores and player stats sync from the api-sports.io API on a Vercel Cron schedule — no manual data entry.",
    tech: ["Next.js", "Tailwind", "Vercel Cron", "GSAP", "Server Actions"],
    links: { live: "https://norvell.vercel.app" },
    liveStatus: "down",
    architecture: {
      nodes: [
        { id: "client", label: "Next.js Client", sub: "SSR + React UI" },
        { id: "api", label: "Server Actions", sub: "parallel settlement" },
        { id: "db", label: "MongoDB", sub: "matches · users · scores" },
      ],
      note: "Vercel Cron polls the api-sports.io live-score API on a schedule and writes match state into MongoDB; parallel server actions settle bets ~60% faster than the naive sequential pass.",
    },
  },
  {
    index: "02",
    name: "File Transfer",
    tagline: "Cableless device-to-device file transfer",
    role: "Full-stack · solo build",
    year: "Feb 2024",
    mockupKind: "transfer",
    problem:
      "Moving files from a PC to a phone usually means a cable, a shared account, or uploading to a third-party cloud — slow, clunky, and not great for privacy.",
    solution:
      "A web app that pairs two devices into a room and streams files directly between them peer-to-peer via peer.js (WebRTC) — right in the browser. No installs, no cable, no cloud middleman holding your files.",
    impact:
      "Guaranteed transfers up to 2 GB across Windows, macOS, and Android — cross-platform, with nothing persisted server-side.",
    tech: ["Next.js", "Tailwind", "peer.js (WebRTC)", "Server Actions"],
    links: { live: "https://file-transfer-orpin.vercel.app" },
    liveStatus: "down",
    architecture: {
      nodes: [
        { id: "a", label: "Device A", sub: "sender" },
        { id: "p2p", label: "peer.js / WebRTC", sub: "P2P data channel" },
        { id: "b", label: "Device B", sub: "receiver" },
      ],
      note: "A signaling server only introduces the two peers — file chunks then stream directly device-to-device over WebRTC and are never stored.",
    },
  },
  {
    index: "03",
    name: "Prompty-Pics",
    tagline: "AI text-to-image generator SaaS",
    role: "Full-stack · solo build",
    year: "Aug 2025",
    mockupKind: "ai",
    problem:
      "Standing up an AI image generator usually means wiring auth, a model API, image storage, and a gallery from scratch — a lot of plumbing before you can type a prompt and see a picture.",
    solution:
      "A lightweight Next.js 15 SaaS that turns text prompts into images via the Clipdrop API, with JWT auth + middleware-guarded routes, prompt/history in MongoDB Atlas, generated images on ImageKit, and a smooth animated gallery.",
    impact:
      "A full end-to-end SaaS in one build — sign-in, generate, and a responsive gallery (style + timestamp) — architected to extend to credits, payments, and multi-user later.",
    tech: ["Next.js 15", "MongoDB Atlas", "JWT", "Clipdrop API", "ImageKit", "Framer Motion"],
    links: {},
    liveStatus: "down",
    architecture: {
      nodes: [
        { id: "client", label: "Next.js 15 Client", sub: "prompt UI + gallery" },
        { id: "api", label: "API + Middleware", sub: "JWT-guarded" },
        { id: "clipdrop", label: "Clipdrop API", sub: "image generation" },
        { id: "store", label: "MongoDB + ImageKit", sub: "history + image CDN" },
      ],
      note: "Prompts hit a JWT-guarded API route that calls Clipdrop, stores the image on ImageKit and its metadata in MongoDB Atlas, then streams the gallery back to the client.",
    },
  },
];
