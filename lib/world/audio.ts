import { Howl, Howler } from "howler";

/**
 * AUDIO — the garden's parametric sound layer (Bruno-style, Howler-based). All
 * sounds are lazy-loaded after the first user gesture (autoplay policy). The
 * vehicle drives the engine/roll/skid loops every frame; collisions and journey
 * events fire one-shots; the season sets the ambient bed. Assets are MIT/CC0
 * from folio-2025 (see THIRD_PARTY.md).
 *
 * Design notes lifted from folio-2025 Audio.js:
 *  - engine: volume follows |throttle|, PITCH (rate) remapped 0.6→1.1, asymmetric
 *    ease (fast attack, slow release);
 *  - collision: volume mapped from contact force, random pitch, anti-spam;
 *  - one-shot variation via play-random-never-repeat-last.
 */

const S = "/sounds/";
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Loop {
  howl: Howl;
  id: number | null;
  vol: number; // current (smoothed) volume
  target: number;
  rate: number;
  rateTarget: number;
}

let ready = false;
let muted = false;

const loops: Record<"engine" | "roll" | "skid" | "wind" | "rain" | "crickets", Loop | null> = {
  engine: null,
  roll: null,
  skid: null,
  wind: null,
  rain: null,
  crickets: null,
};

let hits: Howl[] = [];
let lastHit = -1;
let lastHitTime = 0;
const oneShots: Record<string, Howl> = {};

function mkLoop(file: string): Loop {
  return {
    howl: new Howl({ src: [`${S}${file}`], loop: true, volume: 0, html5: false }),
    id: null,
    vol: 0,
    target: 0,
    rate: 1,
    rateTarget: 1,
  };
}

/** Call once after a user gesture. Idempotent. */
export function initAudio() {
  if (ready) return;
  ready = true;

  loops.engine = mkLoop("engine-loop.mp3");
  loops.roll = mkLoop("roll.mp3");
  loops.skid = mkLoop("skid.mp3");
  loops.wind = mkLoop("wind.mp3");
  loops.rain = mkLoop("rain.mp3");
  loops.crickets = mkLoop("crickets.mp3");

  hits = [new Howl({ src: [`${S}hit-1.mp3`] }), new Howl({ src: [`${S}hit-2.mp3`] }), new Howl({ src: [`${S}hit-3.mp3`] })];
  for (const [k, f] of Object.entries({ spring: "spring.mp3", honk: "honk.mp3", chime: "chime.mp3", achievement: "achievement.mp3", click: "click.mp3", reveal: "reveal.mp3" })) {
    oneShots[k] = new Howl({ src: [`${S}${f}`] });
  }

  Howler.mute(muted);
}

export function isReady() {
  return ready;
}

function startLoop(l: Loop | null) {
  if (!l) return;
  if (l.id === null || !l.howl.playing(l.id)) {
    l.id = l.howl.play();
    l.howl.volume(l.vol, l.id);
  }
}

/**
 * Per-frame vehicle sound update. `throttle` -1..1, `speed` in world units/s,
 * `braking` 0/1, `grounded` bool. Eases loop volumes/pitch toward targets.
 */
export function updateVehicleSound(throttle: number, speed: number, braking: number, grounded: number, dt: number) {
  if (!ready) return;
  const eng = loops.engine!;
  const roll = loops.roll!;
  const skid = loops.skid!;
  const at = Math.abs(throttle);
  const gs = grounded ? 1 : 0;

  // engine: idle floor + throttle, pitch rises with throttle
  eng.target = 0.06 + at * 0.34;
  eng.rateTarget = 0.62 + at * 0.5;
  // asymmetric ease: fast up, slow down (attack 10 / release 3)
  eng.vol = lerp(eng.vol, eng.target, 1 - Math.exp(-(eng.target > eng.vol ? 10 : 3) * dt));
  eng.rate = lerp(eng.rate, eng.rateTarget, 1 - Math.exp(-6 * dt));

  // rolling tires: with ground contact + speed
  roll.target = gs * clamp01(speed * 0.12) * 0.22;
  roll.vol = lerp(roll.vol, roll.target, 1 - Math.exp(-8 * dt));
  roll.rateTarget = 0.9 + clamp01(speed * 0.05) * 0.5;
  roll.rate = lerp(roll.rate, roll.rateTarget, 1 - Math.exp(-6 * dt));

  // skid: braking (or later, side-slip) at speed — fast attack, slow release
  skid.target = braking * gs * clamp01(speed * 0.12) * 0.3;
  skid.vol = lerp(skid.vol, skid.target, 1 - Math.exp(-(skid.target > skid.vol ? 20 : 5) * dt));

  for (const l of [eng, roll, skid]) {
    if (l.vol > 0.005) {
      startLoop(l);
      if (l.id !== null) {
        l.howl.volume(l.vol, l.id);
        l.howl.rate(Math.max(0.5, l.rate), l.id);
      }
    } else if (l.id !== null && l.howl.playing(l.id)) {
      l.howl.volume(0, l.id);
    }
  }
}

/** Collision → a random hit sound, volume from contact force, anti-spam. */
export function playHit(force: number) {
  if (!ready || hits.length === 0) return;
  const now = Howler.ctx?.currentTime ?? 0;
  if (now - lastHitTime < 0.1) return; // anti-spam
  lastHitTime = now;
  const vol = clamp01(force / 600) * 0.7;
  if (vol < 0.04) return;
  let i = (Math.random() * hits.length) | 0;
  if (i === lastHit) i = (i + 1) % hits.length; // never repeat last
  lastHit = i;
  const id = hits[i].play();
  hits[i].volume(vol, id);
  hits[i].rate(0.9 + Math.random() * 0.2, id);
}

export function playOne(name: "spring" | "honk" | "chime" | "achievement" | "click" | "reveal", volume = 1) {
  if (!ready) return;
  const h = oneShots[name];
  if (!h) return;
  const id = h.play();
  h.volume(volume, id);
}

/** Crossfade the ambient bed to the season's mood. */
export function setSeasonAmbience(season: string) {
  if (!ready) return;
  // target volumes per season for each bed
  const beds: Record<string, { wind: number; rain: number; crickets: number }> = {
    spring: { wind: 0.12, rain: 0, crickets: 0 },
    summer: { wind: 0.1, rain: 0, crickets: 0.14 },
    autumn: { wind: 0.24, rain: 0, crickets: 0 },
    winter: { wind: 0.16, rain: 0, crickets: 0 },
    monsoon: { wind: 0.08, rain: 0.34, crickets: 0 },
  };
  const t = beds[season] ?? beds.summer;
  fadeLoop(loops.wind, t.wind);
  fadeLoop(loops.rain, t.rain);
  fadeLoop(loops.crickets, t.crickets);
}

function fadeLoop(l: Loop | null, target: number) {
  if (!l) return;
  if (target > 0.005) startLoop(l);
  if (l.id !== null) l.howl.fade(l.howl.volume(l.id) as number, target, 900, l.id);
  l.target = target;
}

export function setMuted(next: boolean) {
  muted = next;
  if (ready) Howler.mute(muted);
}
export function getMuted() {
  return muted;
}
/** Mute while the tab is blurred without changing the user's mute choice. */
export function setBlurMute(blurred: boolean) {
  if (ready) Howler.mute(blurred ? true : muted);
}
