// Résumé journey — the career story told as milestones along the ring road.
// Driving a lap of the garden walks you through Vishal's timeline, 2020 → now.
// Content reconciled from the resume + the LinkedIn profile (LinkedIn is the more
// current source): Necxis was a FULL YEAR, the numbers are bigger, Veritech is
// dropped (absent from both), and the "now" beat is the IntelliBooks role.
//
// Placement (STORY_PASS S1): the ring lap IS the timeline. M1 is a "chapter 1
// gate" beside the ring junction after the ramp spur; M2–M6 sit at their chapter
// court's ENTRANCE (just before the court in clockwise lap order, off the road).
// Court order was chosen so the clockwise lap reads chronologically and ends on
// Contact — the call to action.

import { ZONES } from "./zones";

export interface Milestone {
  id: string;
  n: number; // 1..6 (for the HUD chip + badge)
  year: string;
  title: string;
  copy: string;
  pos: [number, number];
  color: string;
}

/** Board spot just BEFORE a court in clockwise lap order, clear of road + court. */
function courtEntrance(id: string): [number, number] {
  const c = ZONES.find((z) => z.id === id)!.pos;
  const len = Math.hypot(c[0], c[1]) || 1;
  const ux = c[0] / len;
  const uz = c[1] / len;
  const tx = uz; // clockwise ring tangent (direction of lap travel)
  const tz = -ux;
  const f = len - 4.5; // slightly inside the ring
  return [ux * f - tx * 6.5, uz * f - tz * 6.5];
}

export const MILESTONES: Milestone[] = [
  {
    id: "m1",
    n: 1,
    year: "2020",
    title: "The seed",
    copy: "B.Tech CSE begins — Ghaziabad, class of 2024.",
    pos: [4.2, 38.5], // the chapter-1 gate: beside the ring junction, after the ramp spur
    color: "#f2b34a",
  },
  {
    id: "m2",
    n: 2,
    year: "2021–23",
    title: "Building the toolkit",
    copy: "JavaScript → React → Node. First apps in the wild.",
    pos: courtEntrance("skills"),
    color: "#7cb24a",
  },
  {
    id: "m3",
    n: 3,
    year: "2024–25",
    title: "The greenhouse year",
    copy: "A year of full-stack MERN at Necxis — 123 bugs squashed.",
    pos: courtEntrance("experience"),
    color: "#6aa8e2",
  },
  {
    id: "m4",
    n: 4,
    year: "2024–25",
    title: "Shipped solo",
    copy: "Prompty-Pics · CB-Football · File Transfer.",
    pos: courtEntrance("projects"),
    color: "#ff9b45",
  },
  {
    id: "m5",
    n: 5,
    year: "2024 → now",
    title: "Growing in public",
    copy: "Hacktoberfest finisher — 190 contributions, 20+ repos helped.",
    pos: courtEntrance("stats"),
    color: "#b07cd0",
  },
  {
    id: "m6",
    n: 6,
    year: "Now",
    title: "You are here",
    copy: "Software Engineer @ IntelliBooks & Jai Infoway. Say hello →",
    pos: courtEntrance("contact"),
    color: "#ff8fc7",
  },
];

/** How close the kart must get to a marker to collect it. */
export const MILESTONE_RADIUS = 7;

/** Real links revealed when the whole trail is collected (M6 / completion). */
export const JOURNEY_LINKS = {
  resume: "/resume.pdf",
  github: "https://github.com/I-Vishal-Kumar",
  linkedin: "https://www.linkedin.com/in/vishal-kumar-slfkfjd",
  email: "mailto:vishal2983kumar@gmail.com",
};

export const JOURNEY_STORAGE_KEY = "garden-journey-v1";

// Hidden secrets (⭐) — physical easter eggs discovered by driving into things.
// J2 adds the first (the ramp jump); J3 adds the rest.
export const SECRETS_STORAGE_KEY = "garden-secrets-v1";
export const SECRETS_TOTAL = 4;
