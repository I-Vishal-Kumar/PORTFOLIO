// Free-roam world zones — districts radiating from the central plaza, each a
// portfolio section you discover by driving up to its beacon. See
// world-flow-story memory: free-roam hub + playful "drive around & discover".

export interface Zone {
  id: "projects" | "experience" | "skills" | "stats" | "contact";
  label: string;
  blurb: string;
  color: string;
  /** [x, z] world position of the beacon. */
  pos: [number, number];
}

// Positions chosen so a CLOCKWISE lap from the ring junction (0,43) reads in
// résumé order: junction → Skills → Experience → Projects → Stats → Contact —
// the story ends on the call-to-action (STORY_PASS S1). The 5 positions
// themselves are fixed (mirrored in the paving shader + terrain.ts).
export const ZONES: Zone[] = [
  { id: "projects", label: "Projects", blurb: "Things I've built", color: "#ff9b45", pos: [0, -42] },
  { id: "experience", label: "Experience", blurb: "Where I've worked", color: "#6aa8e2", pos: [42, -12] },
  { id: "skills", label: "Skills", blurb: "My toolkit", color: "#7cb24a", pos: [30, 32] },
  { id: "stats", label: "The Garden", blurb: "GitHub & LeetCode", color: "#b07cd0", pos: [-42, -12] },
  { id: "contact", label: "Contact", blurb: "Say hello", color: "#ff8fc7", pos: [-30, 32] },
];

/** How close the kart must get to a beacon to trigger its prompt. */
export const ENTER_RADIUS = 9;
