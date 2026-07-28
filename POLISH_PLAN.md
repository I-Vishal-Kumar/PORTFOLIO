# Polish Plan — from "good" to Bruno-grade

*The actionable build plan derived from `BRUNO_INTEL.md` (the folio-2025 teardown). Source of
truth for techniques: the cloned MIT repo at `reference/folio-2025/`. Companion docs:
`WORLD_FIX_PLAN.md` (done), `AUTUMN_PLAN.md` (done), `JOURNEY_PLAN.md` (done).
Workflow: build slice → typecheck → user drives it → tune → next slice.*

---

## 0. Doctrine — what we adopt vs. what stays ours

**Adopt from Bruno:** the five load-bearing systems (one palette · one lighting formula ·
one world state · shared world primitives · placed-not-scattered), the diorama camera, the
parametric sound layer, visual/physics lag springs, and the hybrid UI rule (world-anchored
short content = 3D, long-form = DOM).

**Stays ours (identity — do not copy):** the garden theme, **five seasonal moods** (he has
one day-cycle world; we have five worlds), our kart mascot, our hand-made mypik trees +
sakura/autumn card-tree species, the résumé journey/secrets. And our hard constraints hold:
**no shadow maps**, no dev-server restarts, procedural-leaning.

**License:** folio-2025 is MIT (code AND assets; music explicitly CC0). Anything copied into
`public/` gets an entry in `THIRD_PARTY.md` (repo root) with Bruno's copyright notice. Never
claim his assets as ours; in the site's "behind the scene" copy, credit the inspiration.

---

## 1. Asset adoption — what we take, evaluate, skip

His props were exported with the palette texture **muted** — imported GLBs arrive colorless.
Integration rule: attach `reference/folio-2025/static/palette.png` (NearestFilter, no mipmaps,
sRGB) as `map` on a shared `MeshStandardMaterial`; UVs already point at the right swatches.
The **uncompressed** `.glb` variants load directly with `useGLTF` (no KTX2/Draco setup).

| Asset | Verdict | Notes |
|---|---|---|
| **Sounds** (`static/sounds/**`, 88 files) | **TAKE (P1)** | Curate ~25: engine/spin/floor loops, hits (default/brick/metal), springs+suspensions, birds/crickets/wind/rain/fire, UI clicks, achievement chime, horn. Copy to `public/sounds/`, keep filenames, credit in THIRD_PARTY.md |
| **Key-hint icons** (`static/interactivePoints/`) | **TAKE (P6)** | Enter/gamepad glyphs for the InteractivePoint affordance (~800B each; use PNG originals from the blend export or re-render) |
| `palette.png` (362B) | **TAKE (P5 + prop material)** | Doubles as the material for adopted props AND the reference for our `palette.ts` discipline |
| **explosiveCrates.glb** (27KB) | **TAKE (P3/J-extra)** | Stunning + instantly fun: replace or accompany the log pile as a smashable (we already have the smash/reset pattern) |
| **benches / fences / lanterns / poleLights / bricks GLBs** | **EVALUATE (P5)** | Drop into ONE court next to our procedural versions → side-by-side drive test → swap per-prop only where his clearly wins. Risk: two form languages mixing — if we swap, swap the whole family |
| `foliageSDF.png` (11KB) | **EVALUATE (P4)** | A/B against our procedural leaf-cluster alphas on one bush; adopt if it reads better under wind-rotated UVs |
| **vehicle/default.glb + antenna** | **SKIP body, STEAL patterns** | The kart is our mascot. But copy its juice: brake lights, antenna spring, suspension lag. (Keep `oldSchool.glb` in mind as a 100%-completion *second unlockable* someday) |
| **trees (birch/oak/cherry)** | **SKIP for now** | Our trees are approved + seasonal (sakura/autumn conversions hang off them). Revisit only if P4's wind work makes his foliage system tempting — then as an experiment on pines only |
| `areas.glb`, career/projects dioramas | **SKIP** | His content, his story. We take the *techniques* (P6/P7), not the meshes |
| `folio-2025.blend` | Reference only | Ground truth when a GLB confuses us |

---

## 2. Build slices

Order: **P2 → P1 → P3 → P4 → P5 → P6 → P8 → P7.** Camera first — every later visual call gets
judged under the diorama lens; sound second (zero visual risk, biggest absolute gap). P6/P8
(diegetic content + eggs) build on P1's chimes and P3's vehicle state machines; P7 composition
runs last so it audits the final world.

### P2 — The diorama lens (camera + tilt-shift) ← START HERE
*Files: `ExploreSandbox.tsx` (Canvas camera + post), `Vehicle.tsx` (follow logic), new
`components/world/TiltShift.tsx`.*

1. **Long lens:** camera `fov: 55 → ~30` (test 26–34 live; his is 25). Near/far adjust.
2. **Higher ¾ framing:** raise `CAM_OFFSET` toward a ~45–50° down-angle (his φ≈0.27π) while
   keeping our yaw-follow chase. Expose 2–3 candidate offsets for the drive test.
3. **Double-smoothed follow + magnet:** kart → `focus` (magnet pre-pull `+= dist*0.25*dt`,
   then `lerp(1-exp(-10dt))`) → camera position `lerp(1-exp(-CAM_SMOOTH·dt))`. Kills the
   rigid-follow feel; frame-rate correct.
4. **Speed zoom-out:** camera radius +`smoothstep(speed, 5, 40) * k` (subtle, k≈2–3).
5. **Collision roll-kick:** damped oscillator on camera Z (`damping 4, pull 100`), kicked by
   chassis contact force (wire Rapier `onContactForce`; also feeds P1 collision audio later).
6. **Tilt-shift:** custom postprocessing Effect — blur strength = `smoothstep(.2,.5,|uv.y-.5|)`,
   hash-blur ~25 taps, mix over scene (port of his `cheapDOF.js`). Add a whisper of vignette.
   Quality guard: skip the pass below a dpr/fps threshold.

**Accept when:** the world reads as a hand-held miniature; horizon mostly out of frame while
driving; crashes *feel* like crashes; all five seasons re-checked under the new lens.

### P1 — Sound (the silent-world fix)
*Files: new `components/world/AudioManager.tsx` + `lib/world/audio.ts`; `Vehicle.tsx` (state
taps); HUD mute button. Dep: `howler`. Assets → `public/sounds/` + `THIRD_PARTY.md`.*

1. **Engine:** his muscle-car idle loop. `volume = max(0.05, |throttle| * 0.5)`,
   `rate = remapClamp(throttle, 0→1, 0.6→1.1)`, asymmetric ease (attack 10, release 2.5).
2. **Rolling + skid:** pebbles loop, volume = f(ground contact × xz-speed); skid variant on
   brake+speed with fast-attack/slow-release.
3. **Collisions:** `onContactForce` → `volume = remapClamp(force)`, random pitch 0.9–1.1,
   `playRandomNext` over 2–3 hit samples, 0.1s anti-spam, distance fade.
4. **Suspension/landing springs** on the ramp jump (`justTouched` after airtime → spring clank).
5. **Season ambience** (one bed + one spot layer each): spring/summer birds + light wind;
   autumn stronger wind gusts; winter quiet wind (+ distant jingle at low volume); monsoon rain
   bed. Gated by `useSeason`, crossfade on switch.
6. **Event chimes:** milestone collect, secret found (achievement sample), 100% fanfare, UI
   click on panels, horn on H (kart bounce à la Bruno optional).
7. **Mute:** HUD speaker toggle, `localStorage`, auto-mute on tab blur / restore on focus.
   Audio only initializes after first user input (autoplay policy).

**Accept when:** driving with eyes closed still tells you speed, surface, and crashes; each
season *sounds* different; nothing machine-guns or clips.

### P3 — Kart juice + micro-delights
*Files: `Vehicle.tsx`, new tiny `TabTitle` hook.*

1. **Brake / reverse lights:** two rear emissive quads — red on brake, white on reverse.
2. **Suspension visual lag:** wheels chase `wheelSuspensionLength` with `rate 25` spring
   (visible squat/rebound) instead of hard-binding.
3. **Steering ease:** visual wheel yaw eases at rate ~16 (physics steering stays as-is).
4. **Antenna:** 2-segment pseudo-spring on the kart (lookAt-lag toward a fixed point) — wobbles
   on acceleration/landing.
5. **Tab title:** `🚗🌳` strip scrolling at kart speed (port of `Title.js`, ~40 lines).
6. **Stuck/upside-down detect:** distance-window + up-dot state machines → auto-toast "Press R
   to reset" (we have R already).
7. **Explosive crates** (his GLB + palette mat): a small stack near the playground/log pile —
   smashable, big hit sound, resets like the logs. Counts toward nothing; pure fun.

**Accept when:** the kart feels alive at standstill and crashes are theatrical.

### P4 — The living ground (world reacts to you)
*Files: new `components/world/Tracks.tsx`, `GrassField.tsx`, `lib/world/windGlsl.ts`,
leaf-card components (`LeafBush/LeafHedge/Sakura/AutumnTrees`), `GardenEnvironment.tsx`
(FoliageFall).*

1. **Tracks render-target:** 512² RT + top-down ortho cam following the kart (40u window).
   Wheel ribbons (128-texel DataTexture ring buffer per wheel) drawn additively. Rendered in
   `useFrame` via `gl.setRenderTarget` (his `Tracks.js`, ports 1:1).
2. **Grass mows:** GrassField vertex shader samples the RT → tuft width/height ×= (1 − track).
   Kart leaves visible trails through meadows that regrow as the window scrolls off.
3. **Dirt tinting (optional):** ground shader darkens slightly on fresh tracks.
4. **One wind:** shared `windOffset()` GLSL chunk (2 scrolled perlins + `uWindDir/uWindStr/
   uWindTime`) — GrassField swaps to it; leaf-card canopies get subtle vertex sway from it;
   FoliageFall drift reads the same direction. Autumn keeps its higher strength.
5. **Leaf push:** falling leaves within ~2u of the kart get pushed sideways + along kart
   velocity (CPU, our counts are small) — drive through a leaf drift and it swirls.
6. **foliageSDF A/B** on one bush (asset table above).

**Accept when:** doughnuts in a meadow leave visible mowed circles; one gust moves grass,
canopies, and falling leaves together; leaves scatter when you plow through them.

### P5 — The graded look (color discipline + shading)
*Files: new `lib/world/palette.ts`, CSM patch helper `lib/world/toonShading.ts`, touch most
world components (mechanical import swap), `ExploreSandbox.tsx`.*

1. **`palette.ts`:** harvest every world hex into one exported palette (per-season tables +
   shared prop colors). Mechanical sweep; zero visual change, then tune from one file.
2. **Colored-shadow terminator (CSM helper):** for procedural props + card-trees:
   `shade = smoothstep(hi, lo, dot(N, uSunDir)); color = mix(color, color * uShadowColor, shade)`
   with **per-season shadow tints** (e.g. spring lilac, autumn deep-violet, winter steel-blue —
   never grey/black; extends the existing Bruno shadow rule). No shadow maps needed.
3. **Fake ground bounce:** same CSM pass — undersides mix toward the season ground color by
   `dot(N, down) × height-falloff (~1.5u)`.
4. **Prop family evaluation:** his benches/fences/lanterns/poleLights + palette material in one
   court vs ours — swap per-family or keep (asset table).
5. **NoToneMapping experiment:** debug toggle to A/B flat vs ACES per season. Adopt only if a
   season clearly wins after palette re-tune (approved looks must not regress).
6. Verify sky-horizon ↔ fog color agreement per season (mostly true already).

**Accept when:** screenshot any season → colors feel *graded*, shadows are colored, undersides
sit in the ground's light; no approved look regressed (user drive-check per season).

### P6 — Diegetic content (kill the popups)
*The big conceptual upgrade: content lives IN the world, like his. His rule (proven shippable):
world-anchored + short = 3D; long-form / forms = DOM. Our DOM panels become the deep-dive
fallback, not the first impression.
Files: new `components/world/InteractivePoint.tsx` + per-court components, `Zones.tsx`,
`Milestones.tsx`, `Secrets.tsx`, `ExploreSandbox.tsx`.*

1. **InteractivePoint** (the shared affordance): billboarded SDF diamond (animated outline) +
   drei `<Text>` label + key-hint icon (his textures). Nearest-within-radius reveals with an
   elastic pop; `E` fires the callback. Replaces the DOM "press E" pill everywhere.
2. **Per-court in-world displays** (his ProjectsArea/CareerArea patterns, our garden dress):
   - **Projects court → garden gallery:** 2–3 big framed "notice board" planes on wooden posts
     showing project screens with a cross-fade shader + 3D title text + prev/next arrows
     (mesh buttons). Interact → cinematic camera dolly to the board (his `view.cinematic`),
     drive-style left/right to flip projects, Esc backs out. *Dependency: real screenshots —
     until provided, rasterize our existing wireframe mockups to canvas textures.*
   - **Experience court → rising monoliths:** one stone per role (Necxis · Jai Infoway ·
     IntelliBooks); each **rises from the ground as you drive near** (his career stones,
     `activeElevation`), face textured with company + role + dates (canvas texture).
   - **Skills court → skill totem:** floating glyph column (his achievements-pillar pattern)
     cycling our existing `public/skillIcons/` sprites, instanced, gentle orbit.
   - **Stats court → scoreboard:** physical wooden scoreboard with **seven-segment counters**
     (his career year-counter technique) for GitHub/LeetCode numbers. Reads `lib/stats.ts`
     (mock-flagged until real API).
   - **Contact court → the mailbox IS the contact:** letter unfolds as a 3D plane (email as
     in-world text + interact-to-mailto); social links as mini signposts on a semicircle.
   - **Milestones:** plaque copy rendered ONTO the plaque board (canvas texture) so the story
     reads in-world; the DOM toast shrinks to a one-line caption. Plinths rise on approach.
   - **Well fortunes:** 3D speech bubble above the well (his whisper-Bubble pattern), not a toast.
3. **Composed intro:** loading → camera high over the plaza → eased drop behind the kart →
   in-world "drive" hint plane at spawn (device-aware). Welcome DOM toast dies.
   (Full shader reveal-wipe = stretch goal.)

**Accept when:** a full lap + reading every court's content requires ZERO DOM panels; DOM only
opens when you explicitly ask for the deep-dive; the first 5 seconds feel directed.

### P8 — Easter eggs & the achievements meta-layer (his real magic)
*What makes his eggs land: every gag is PHYSICAL (bodies + simple detectors), TRACKED (37
achievements), and written FUNNY. The achievement copy is half the joke. Detector kit from his
code: knock-down = `bodyUp.y < 0.4`; strike = "all pins down since reset, checked once bodies
sleep"; sacrifice = drive-into-zone; flips = air-angle accumulation (P3's state machines).
Files: new `lib/world/achievements.ts` + `components/world/Playground/*`, extends
`Secrets.tsx`/HUD.*

1. **Achievements system:** localStorage registry + progress (counts + unique-sets), chime
   (P1), toast on unlock, and a DOM achievements list panel (sanctioned long-form). Our
   existing 6 milestones + 4 secrets fold in as entries; **golden kart becomes reward #1**,
   further paint jobs (flame/abyss-style shaders) at higher completion.
2. **Garden-flavored gag set** (each = body + detector + funny copy, one vignette each):
   - **Gnome bowling** — flower-pot/gnome pins on a lane by the playground; strike detection +
     ComedyCrash sound → *"F*** it, dude. Let's go bowling"* energy, our copy.
   - **Knockable VISHAL letters** — his landing letters are physical; ours become dynamic
     bodies (heavy, satisfying) → *"Revolution!"* analog.
   - **Garden shed/outhouse tip-over** → up-dot detector → *"Do not disturb."*
   - **Front/back flip + Turtle** — ramp air-angle detection → *"Teeth first"* / *"Flip of
     faith"* / upside-down *"Turtle"*.
   - **Honk ×10** (needs P1/P3 horn) → *"Honk me like one of your french driver."*
   - **Mow the lawn** — P4 tracks: mow N m² of grass → *"Sunday chores."*
   - **Leaf storm** — scatter N leaves in autumn by driving through drifts.
   - **Season tourist** — visit all 5 seasons; **Weather watcher** — see monsoon rain + winter
     snow. (Our season switcher = his day/weather cycle, achievement-wise.)
   - **Distance driven** 1/10/100 km (persisted odometer).
   - **Konami code** → confetti + instant golden kart preview for 30s.
   - **"Hacker"** — one achievement that can't be earned (his joke, worth stealing verbatim).
3. **Explosive crates** (from P3) wire in here: blow up all N → achievement.
4. HUD chip grows: `🌱 6 · ⭐ n/N` → tap opens the achievements panel.

**Accept when:** a curious visitor keeps finding tracked surprises for 15+ minutes, each with
copy that makes them smirk; completion % feels like a game, not a checklist.

### P7 — Composition pass (kill the accidents)
*Files: new `lib/world/placements.ts` + one-time dump script; `GardenEnvironment.tsx` reads
placements instead of live-scattering.*

1. **Freeze the layout:** run the current seeded scatter once, dump all positions to
   `placements.ts` (same data shape). World renders identically — but now editable.
2. **Accident hunt (drive-audit):** fix every intersection (bush-in-path, prop-in-prop,
   tree-on-court), re-space clumps, clear sightlines from spawn to the first milestone/ramp.
3. **Vignette strengthening:** each court + landmark gets one deliberate composition tweak
   (framing tree, bench angle, lantern pair) — hand-placed, not random.
4. Blob-shadow + collider audit after every move (Bruno rule: everything grounded).

**Accept when:** a slow lap at walking speed finds zero visual accidents; every court
screenshot looks *arranged*.

---

## 3. Out of scope (parked)

Snow accumulation mesh · water shader · gamepad/touch input layer · multiplayer/whispers ·
day/night cycle (seasons ARE our time axis) · his car body · circuit/leaderboard racing
(fun but needs a server; revisit if P8 lands well).

---

## 4. Standing rules for every slice

- Typecheck (`pnpm exec tsc --noEmit`) before handoff; user drives + approves; no dev-server
  restarts; no Playwright.
- Every new mesh: blob shadow, palette-compliant color, collider decision.
- Every copied asset: line in `THIRD_PARTY.md` (Bruno Simon, MIT/CC0, source URL).
- Perf guard: new passes/RTs get a quality fallback (dpr clamp already exists).
