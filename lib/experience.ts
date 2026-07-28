// Experience timeline — DESIGN_SPEC §3.3.
// The original portfolio had one vague, duplicated sentence per role. Per spec,
// each role now needs 2–3 concrete highlight bullets.
//
// PLACEHOLDER: the `highlights` below are DRAFTS inferred from role + stack.
// Replace the [draft] lines with real specifics (what you built, scale, impact).

export interface Experience {
  company: string;
  link: string;
  logo: string;
  title: string;
  period: string;
  /** Raw duration string kept for reference. */
  duration: string;
  highlights: string[];
  tech?: string[];
}

export const EXPERIENCE: Experience[] = [
  {
    company: "Necxis",
    link: "https://necxis.com",
    logo: "/logos/necxis.png",
    title: "Full-Stack Developer (MERN Intern)",
    period: "Jul 2024 – Jul 2025",
    duration: "01/07/2024 - 31/07/2025",
    highlights: [
      "Built web applications on the MERN stack focused on Next.js, real-time sockets, and gRPC services.",
      "Shipped reward distribution, push notifications, and a user-management system, plus an admin panel to manage users and their activity.",
      "Fixed 123+ bugs and contributed 150+ commits across the year.",
    ],
    tech: ["Next.js", "Node.js", "MongoDB", "Socket.io", "gRPC", "Tailwind"],
  },
];
