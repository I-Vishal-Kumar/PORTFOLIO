// Achievements — the meta-layer that turns the garden into a game (Bruno's
// folio-2025 has 37; ours starts with the ones our existing systems already
// signal, funny copy included). Progress is derived in ExploreSandbox from the
// journey/secret/zone/season state; a couple of counters persist here.

export interface Achievement {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  goal: number; // progress needed to unlock
  hidden?: boolean; // shown as ??? until unlocked
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "firstStep", emoji: "🌱", title: "I'm going on an adventure!", desc: "Leave the plaza and find your first milestone.", goal: 1 },
  { id: "journey", emoji: "📖", title: "The whole story", desc: "Collect all 6 milestones on the ring.", goal: 6 },
  { id: "explorer", emoji: "🧭", title: "Tourist", desc: "Visit every district court.", goal: 5 },
  { id: "curious", emoji: "⭐", title: "Curiosity rewarded", desc: "Find all 4 hidden secrets.", goal: 4 },
  { id: "seasons", emoji: "🍂", title: "Four seasons (and a monsoon)", desc: "Experience all 5 seasons.", goal: 5 },
  { id: "fullSend", emoji: "🚀", title: "Full Send!", desc: "Catch real air off the ramp.", goal: 1 },
  { id: "flip", emoji: "🤸", title: "Show off", desc: "Land a flip off the ramp.", goal: 1 },
  { id: "turtle", emoji: "🐢", title: "Turtle", desc: "Flip the kart onto its roof.", goal: 1 },
  { id: "honk", emoji: "📯", title: "Honk if you love gardens", desc: "Honk 10 times (press H).", goal: 10 },
  { id: "strike", emoji: "🎳", title: "Let's go bowling", desc: "Bowl a strike in the flower-pot lane.", goal: 1 },
  { id: "hundred", emoji: "🏆", title: "Completionist", desc: "100% the garden — every milestone and secret.", goal: 1 },
  { id: "konami", emoji: "🎮", title: "You know the rest…", desc: "↑ ↑ ↓ ↓ ← → ← → B A", goal: 1, hidden: true },
  { id: "hacker", emoji: "💻", title: "Hacker", desc: "This one can't be earned.", goal: 1, hidden: true },
];

export const ACH_STORAGE_KEY = "garden-ach-v1";

/** The Konami code as KeyboardEvent.code values. */
export const KONAMI: string[] = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "KeyB",
  "KeyA",
];

export interface AchContext {
  journey: number; // milestones found
  secrets: number; // secrets found
  zones: number; // courts visited
  seasons: number; // seasons experienced
  hundred: boolean;
  fullSend: boolean;
  konami: boolean;
  flip: boolean; // landed a ramp flip
  turtle: boolean; // ended up on the roof
  honks: number; // horn presses
  strike: boolean; // flower-pot bowling strike
}

/** Current progress (0..goal) for an achievement given the live context. */
export function achievementProgress(id: string, c: AchContext): number {
  switch (id) {
    case "firstStep":
      return c.journey >= 1 ? 1 : 0;
    case "journey":
      return c.journey;
    case "explorer":
      return c.zones;
    case "curious":
      return c.secrets;
    case "seasons":
      return c.seasons;
    case "fullSend":
      return c.fullSend ? 1 : 0;
    case "flip":
      return c.flip ? 1 : 0;
    case "turtle":
      return c.turtle ? 1 : 0;
    case "honk":
      return c.honks;
    case "strike":
      return c.strike ? 1 : 0;
    case "hundred":
      return c.hundred ? 1 : 0;
    case "konami":
      return c.konami ? 1 : 0;
    case "hacker":
      return 0; // the joke — never earnable
    default:
      return 0;
  }
}
