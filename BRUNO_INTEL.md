# Bruno Intel — folio-2025 teardown & gap map

*Source: [github.com/brunosimon/folio-2025](https://github.com/brunosimon/folio-2025), cloned at
`reference/folio-2025/` (gitignored). **MIT licensed — code AND assets** (music explicitly CC0);
keep his copyright notice with anything copied. His stack: vanilla three.js WebGPU + TSL, raw
Rapier, GSAP, Howler. Ours: Next.js + R3F v9 + WebGL2/GLSL (CSM), @react-three/rapier.
TSL→GLSL ports are mostly mechanical; WebGPU-compute bits are flagged.*

---

## 1. The architecture of "flawless"

The masterpiece is not a pile of effects. It's **five load-bearing decisions**, each enforcing
consistency *by construction*:

1. **One palette** — a 362-byte PNG strip of ~30 swatches (`static/palette.png`). Every mesh's
   UVs point at a swatch (NearestFilter, no mipmaps). Off-palette colors are *impossible*.
2. **One lighting formula** — no real light contribution. `smoothstep(dot(N, sunDir))` makes a
   single soft terminator band, and shade mixes toward a **colored shadow tint** (day = purple
   `#6d3fff`), never black. Fake ground-bounce tints undersides with the terrain color below.
   NO tone mapping (`NoToneMapping`) — the flat saturated look is deliberate.
3. **One world state** — `Cycles.js` keyframe interpolator drives DayCycles (all mood colors
   live in ONE preset file), YearCycles (seasons), Weather. Every uniform in the world reads it.
   Sky and fog are literally the same radial gradient, so atmosphere can't disagree.
4. **Three shared world primitives** everything hangs off:
   - **Terrain RGBA texture** (R=slab mask, G=grass mask, B=elevation/water) sampled by floor,
     grass, snow, water, leaves — one ground truth.
   - **`windOffset(worldXZ)`** — two scrolled perlin samples; grass, foliage, leaves, water all
     import the same wind.
   - **Tracks render-target** — a 512² ortho top-down RT following the car; wheels draw ribbons
     into it. Grass multiplies blade size by `(grassMask − tracks)` → **the car mows the grass
     for free**; snow dents under tires the same way. No per-blade physics.
5. **One authoring pipeline** — the whole map is one Blender file exported as GLBs where
   **names are the DSL**: `physical*` → rigid body, child `trimesh*/hull*/cuboid*/tube*/ball*`
   → collider shape, `ref*` → a references map that areas read for placement. Zero coordinates
   in code. That's why nothing intersects: every object was *placed*, in one scene, by hand.

Everything else (camera, audio, juice) rides on top of those five.

---

## 2. Technique inventory → our gap → verdict

### The look (`Materials/MeshDefaultMaterial.js`, `Ligthing.js`, `Fog.js`, `Rendering.js`, `Passes/cheapDOF.js`)

| His technique | Mechanism | We have | Verdict |
|---|---|---|---|
| Palette texture | 362B swatch strip, Nearest, UVs pick colors | ad-hoc hexes in ~15 files | **Adopt the discipline, not the texture**: one `lib/world/palette.ts` all components import |
| Core-shadow terminator | `smoothstep(dot(N,sunDir))` band | real directional + ambient | **Adopt via CSM** on key materials — needs no shadow map (fits our ban) |
| **Colored shadows** | shade mixes toward purple `#6d3fff` (day-cycle-driven), never black | grey-ish shading from real lights | **Adopt** — per-season shadow tint uniform; the single biggest "graded" ingredient |
| Fake ground bounce | undersides sample terrain color below, fade by height (~1.5u) | nothing | **Adopt** in CSM for props/trees near ground |
| Sky = fog gradient | one radial 2-color gradient is both background and fog color | separate SeasonSky dome + fog | **Partial adopt**: derive fog color from the sky's horizon per season (we mostly do) — verify agreement |
| NoToneMapping | flat saturated, no ACES curve | R3F default ACESFilmic | **Experiment** — flip per-season and re-judge; palette was tuned under ACES so this is a re-tune, not a toggle |
| Bloom | threshold 1.0, strength 0.25, emissives normalized by luminance × intensity | threshold 0.95, similar | ✓ already aligned |
| cheapDOF (tilt-shift) | blur by screen-Y distance from center (`start .2 end .5`, hashBlur), NOT real depth | none | **Adopt** — custom Effect; the diorama-maker |
| Reveal wipe | world-space radial `discard` + emissive ring from spawn; drives intro | none | **Adopt later** (needs global shader patch) |
| Drop shadows | real shadow map, captured + colorized | banned; blobs | **Keep ours** (his core terminator ports without maps) |

### The living world (`Terrain.js`, `Wind.js`, `Tracks.js`, `World/{Grass,Foliage,Leaves,Snow,RainLines,Floor,WaterSurface}.js`)

| His technique | Mechanism | We have | Verdict |
|---|---|---|---|
| Terrain RGBA backbone | 128-subdiv baked texture, world→uv helper | `terrain.ts` math functions (JS) + GLSL mirror | **Adopt the texture form**: bake our masks to one RGBA once at runtime → both JS & GLSL sample the same truth (kills the dual-maintenance) |
| Global wind | `windOffset()` = 2 scrolled perlins, weather-scaled | grass has own wind; trees/foliage static | **Adopt**: one GLSL `windOffset()` shared by grass + leaf-cards + falling leaves |
| **Tracks RT** | ortho cam follows car, wheel ribbons additive into 512² RT; grass reads it | nothing reacts to kart | **Adopt** — highest-magic port: kart mows grass trails through our tuft field |
| Grass | 78,400 single-tri billboards, mod-wrap follow camera, tip-only wind | tuft-cards (3 quads), fixed field | Keep our tufts (approved look); **add tracks-reaction + windOffset** |
| Foliage see-through | screen-space alpha fade near vehicle's NDC position, radius scales w/ zoom | none | **Adopt cheap version** if trees ever block view (our camera is lower; test first) |
| Leaves swirl | GPU compute particles pushed by car velocity | falling leaves ignore kart | **Port as CPU/GPGPU-lite**: our counts are small (~200); add kart push force in the existing useFrame loop — cheap |
| Snow accumulation | elevation RT integrates over time, displaced tri-grid mesh, tire dents | static snow particles | **Later** (highest-effort; winter polish pass) |
| RainLines | vertex-shader looped quads, wind-inclined, rain↔snow morph | Points-based rain/snow | Optional upgrade |
| Floor | camera-following displaced plane + separate Rapier heightfield | flat ground + shader | N/A (our terrain is flat by design) |

### Game feel (`View.js`, `PhysicsVehicle.js`, `VisualVehicle.js`, `Audio.js`, `Player.js`, `Reveal.js`, `Title.js`)

| His technique | Mechanism | We have | Verdict |
|---|---|---|---|
| **Long-lens camera** | FOV **25°**, phi ≈ 48.6° down, theta 45°, radius 15–30 zoom | FOV 55, low chase cam | **Adopt (tuned)** — the single biggest framing difference; try FOV ~30 + higher angle, keep our chase yaw |
| Double-smoothed follow | car → magnet-pulled focus → lerped camera (`rate·dt` everywhere) | single lerp | **Adopt** the two-stage + `1-exp(-rate·dt)` form |
| Collision camera roll | damped oscillator kick on Z (`damping 4, pull 100`) | none | **Adopt** — 20 lines, huge crash feel |
| Speed zoom-out | radius +f(speed) | none | **Adopt** (subtle) |
| Visual/physics lag split | wheels chase suspension (rate 25), steer eases (16), antenna pseudo-spring, blinkers, brake/reverse lights | wheels bound directly | **Adopt**: brake lights + suspension visual lag + antenna |
| Soft speed cap | `engineForce / (1 + overflowSpeed)` | hard damping | **Adopt** — smoother top end |
| Stuck/flip/upside-down state machines | Δdistance windows, up-dot, air-angle accumulation | R reset only | **Adopt** stuck detection → auto-offer reset |
| **Audio system** | Howler; engine vol=f(throttle) pitch 0.6→1.1; collision vol=f(contact force); asymmetric attack/release; `playRandomNext`; ambient gated by day cycle; camera-space pan; blur→mute | **NOTHING** | **Adopt** — biggest absolute gap in the whole comparison. His sounds are MIT/CC0: reuse `static/sounds/` selectively |
| Intro reveal | loader ring → click → `back.out` reveal wipe → zoom-in | instant spawn | **Adopt simplified**: camera drop + staged UI; full shader wipe later |
| Tab title | `🚗🌳` strip scrolls at car speed | none | **Adopt** — trivial fun |
| Input layer | action/category filters, gamepad deadzone-rescale, touch nipple | keyboard only | **Later** (gamepad/touch = new audience) |

### Composition & content (`Areas/*.js`, `Zones.js`, `InteractivePoints.js`, `References.js`)

| His technique | Mechanism | We have | Verdict |
|---|---|---|---|
| Blender name-DSL | `physical*`/`trimesh*`/`ref*` + userData = the whole map | seeded scatter in code | **Partial**: keep procedural (our identity), but do a **hand-composition pass** — freeze the seed layout into an editable placement file and fix every accident |
| InteractivePoint | 3D SDF diamond + canvas label + per-device key icon; nearest-within-2.5 reveals; `interact` action fires callback | DOM "press E" button | **Adopt** — one reusable R3F component; unifies zones/milestones/secrets affordances |
| Hybrid UI doctrine | world-anchored short content = 3D; long-form/forms = DOM menus | all DOM | **Sanctioned hybrid** — he uses DOM too! Upgrade *affordances* to 3D, keep panels DOM |
| Projects diorama | KTX image plane + crossfade shader + TextCanvas titles + cinematic camera | DOM drawer | **Later, selectively**: image-plane project screens at the Projects court + cinematic camera |
| Career monoliths | stones rise as you drive by; 7-seg year counter | our milestone trail ✓ (same idea!) | Enhance milestones with rise-on-approach animation |
| Notifications | queue, id-dedup, hover-pause timer | basic toasts | Minor adopt |

---

## 3. Asset reuse shortlist (all MIT; keep license note)

| Asset | Path | Use for us |
|---|---|---|
| **Sounds** (engine, hits, springs, birds/owl/crickets, UI, CC0 music) | `static/sounds/**` | The audio slice — biggest shortcut; curate a subset |
| `foliageSDF` leaf-card alpha (3KB) | `static/foliage/` | Compare against our procedural alphas; adopt if nicer |
| Key-hint icons (Enter/A/Cross, ~800B each) | `static/interactivePoints/` | InteractivePoint component |
| Palette strip | `static/palette.png` | Reference for palette.ts values/discipline |
| Trees/bushes/props GLBs | `static/{birchTrees,oakTrees,…}` | **Skip** — we have our own foliage identity |
| Vehicle GLBs | `static/vehicle/` | **Skip** (kart is our mascot) — but copy its *juice* patterns |
| `folio-2025.blend` (16MB) | `resources/` | Reference only |

---

## 4. Adoption plan (ranked, checkpoint after each)

| Slice | Scope | Steals from | Why this order |
|---|---|---|---|
| **P1 — Sound** | Howler layer: engine vol+pitch, collision force→volume (Rapier contact), skid, secret/milestone chimes, per-season ambient (birds/crickets/wind/rain), mute + blur-mute, curated from his CC0/MIT files | Audio.js + static/sounds | Biggest absolute gap; zero visual risk |
| **P2 — Diorama camera + tilt-shift** | FOV ~28–30 long lens, higher ¾ angle, double-smoothed follow + magnet, collision roll kick, speed zoom-out; cheapDOF band-blur Effect (+ subtle vignette) | View.js, cheapDOF.js | The "miniature masterpiece" frame; judge everything after under this lens |
| **P3 — Kart juice** | Brake/reverse lights, suspension visual lag (rate 25), steer ease (16), antenna spring, stuck-detect → reset offer, tab-title car | VisualVehicle.js, Title.js | Makes driving *feel* alive |
| **P4 — Living ground** | Tracks RT (kart mows grass trails), shared `windOffset()` for grass+canopies+falling leaves, kart-push on falling leaves | Tracks.js, Wind.js, Grass.js | The world answers back |
| **P5 — The graded look** | `palette.ts` consolidation; CSM colored-shadow terminator + per-season shadow tint; fake ground bounce; NoToneMapping experiment | MeshDefaultMaterial.js, DayCycles.js | Color discipline; re-tune per season after P2 lens |
| **P6 — Diegetic affordances** | InteractivePoint (diamond+label+key icon) replacing DOM prompts; milestone rise-on-approach; intro camera drop + staged reveal | InteractivePoints.js, Reveal.js | Immersion layer |
| **P7 — Composition pass** | Freeze seed layout → editable placements; fix every intersection/accident; vignette-strengthen courts | (his Blender discipline, our way) | The final 10% that reads "hand-made" |

Out of scope (for now): snow accumulation mesh, water shader, gamepad/touch input layer,
multiplayer/whispers, full 3D project dioramas.

---

*Full agent teardowns (materials math, physics constants, sound file inventory, GLB name-DSL
grammar) are condensed above; the cloned source at `reference/folio-2025/` is the ground truth —
grep it for exact constants when implementing each slice.*
