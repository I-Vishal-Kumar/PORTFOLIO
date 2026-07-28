/**
 * TAB TITLE — a tiny kart drives through the browser tab. A stationary 🚗 with
 * 🌳 trees streaming past at the kart's speed (port of folio-2025 Title.js idea).
 * Throttled so we don't thrash document.title every frame.
 */
const WIDTH = 22; // visible cells
const CAR_AT = 4; // fixed car position
const TREE_GAP = 5; // one tree every N cells
let offset = 0;
let acc = 0;

export function updateTabTitle(speed: number, dt: number) {
  offset += Math.max(0, speed) * dt * 0.9;
  acc += dt;
  if (acc < 0.12) return; // ~8 Hz is plenty for a tab title
  acc = 0;

  const base = Math.floor(offset);
  let strip = "";
  for (let i = 0; i < WIDTH; i++) {
    if (i === CAR_AT) strip += "🚗";
    else if ((i + base) % TREE_GAP === 0) strip += "🌳";
    else strip += " ";
  }
  document.title = `Vishal ·${strip}`;
}
