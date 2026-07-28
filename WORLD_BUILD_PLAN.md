# The Living Garden — Drivable 3D World Build Plan

> **Companion to** [DESIGN_SPEC.md](DESIGN_SPEC.md). That doc defines the scroll
> portfolio (content, sections, palettes). **This** doc defines the **hybrid 3D
> world** layered on top: an optional, immersive, drivable garden you enter from
> the hero — Bruno-Simon-inspired, but original and on-theme.
>
> **Status:** Planning · approved direction, phased build (one phase at a time).
> **Rule:** we build phase by phase. Each phase has a clear deliverable +
> acceptance criteria, and we stop for review before the next.
>
> **Decisions locked 2026-06-13:** full vehicle physics (arcade fallback kept) ·
> hybrid, procedural-leaning art · P0↔P1 swapped (prove the feel before any art) ·
> world hidden on mobile (scroll site only).

---

## 1. Vision

The site has two layers that coexist:

1. **The scroll portfolio** (already built) — the primary, fast, SEO-friendly,
   recruiter-friendly experience. Works with no WebGL. This is the fallback and
   the content home: Projects, Experience, Greenhouse, Garden, Contact.
2. **The drivable garden world** (this plan) — an **optional immersive mode**.
   The hero shows the floating overview island; its glass **centerpiece is a
   portal**. Click it → the camera dives in and you're on the ground in a
   navigable garden you **drive a little vehicle** around, visiting your work.

The world *supports* the story; it never traps the visitor. There's always a
visible **Exit** back to the scroll site, and every piece of content remains
reachable without driving.

### Why hybrid (the guardrail)
Per DESIGN_SPEC's core rule — *"don't let the garden overpower the developer"* —
the world is opt-in. Recruiters who want to skim just scroll. Those who want to
play, enter the world. Best of both; content is never buried or gated.

---

## 2. Locked decisions

| Decision | Choice |
|---|---|
| Navigation in-world | **Drive a small vehicle** (cart/kart) |
| Movement model | **Full vehicle physics** (Rapier raycast-vehicle / tuned dynamic body). Arcade kinematic kept as an escape hatch if dynamics tuning over-runs. |
| Assets | **Hybrid, procedural-leaning** — procedural low-poly ground + foliage in the existing hero style ([GardenWorld.tsx](components/three/GardenWorld.tsx)); a small set of **CC0** (no-attribution) GLB hero props (vehicle first, then 1–2 critters). Bundle stays tiny; look stays original + cohesive with the hero. |
| Physics | **@react-three/rapier** (Rapier — modern, fast, R3F-native) |
| Renderer | React Three Fiber + drei (WebGL), single shared canvas where possible |
| World relationship | Optional "enter" mode from hero; scroll site is primary + fallback |
| Mobile | **World hidden on mobile** — phones get the scroll site only; portal shown on pointer + WebGL desktop. |
| Theme | World transforms with the 4 seasons (foliage/sky/light) |

---

## 3. Art sources — hybrid, procedural-leaning (decided 2026-06-13)

Most of the world is **built in code**, matching the seeded low-poly style already
in [GardenWorld.tsx](components/three/GardenWorld.tsx), so the world is cohesive
with the hero, original, season-tintable in-shader, and near-zero bundle weight.
We pull in **CC0 GLB props only where modeling-from-scratch isn't worth it.**

| Need | Approach | Source / License |
|---|---|---|
| Ground, terrain, trees, bushes, flowers, rocks, grass | **Procedural in-code** (extend hero style; instanced) | original = CC0, no download |
| Vehicle (cart/kart) | **CC0 GLB prop** — a good kart isn't worth hand-modeling | Kenney Car Kit / Quaternius vehicles (CC0, glTF/GLB) |
| Critters (ladybug, butterfly, etc.) | Self-model simple low-poly OR 1–2 CC0 GLB | original = CC0 / Quaternius Ultimate Animated Animals (CC0) |
| (Fallback nature pool, only if procedural under-delivers) | **One** cohesive CC0 source, not a mix | Quaternius Stylized Nature MegaKit (CC0) |

> Earlier plan mixed Kenney + Quaternius nature packs. Dropped: two art styles
> read as an asset-store grab-bag, and those are the most recognizable CC0 assets
> on the web — weak signal for an engineering portfolio. Procedural-first instead.

**Acquisition rule:** keep GLB props to a **handful** (vehicle + 1–2 critters).
Verify each pack is genuinely **CC0** (not CC-BY) before committing — "no
attribution" is a hard constraint. Optimize every GLB (Draco/meshopt) before commit.

---

## 4. Tech additions (installed per-phase, not upfront)

- `@react-three/rapier` — physics (vehicle, colliders)
- `three-stdlib` / drei `useGLTF`, `<Gltf>`, `useAnimations` — model loading/anims
- drei `<KeyboardControls>` — input mapping
- `meshoptimizer` / `gltf-transform` (dev) — compress/optimize models
- (already have) three, R3F, drei, gsap, lenis, motion

---

## 5. Architecture

- **Mode state**: `"site" | "entering" | "world"` in a context/store. Site =
  scroll page. World = the drivable scene (full-screen overlay or `/explore`).
- **Canvas strategy**: the world mounts **on demand** (dynamic import, `ssr:false`)
  so the initial page stays light. Overview-island canvas in the hero is separate
  and cheap; the heavy world canvas only loads when the user clicks "enter".
- **Single source of content**: project/section data already in `lib/*` is reused
  to place in-world markers — no duplication.
- **Fallbacks**: no-WebGL / low-power / `prefers-reduced-motion` / mobile →
  the "enter" portal is hidden or routes to the scroll section instead.

---

## 6. Phases

> Each phase: **Goal → Build → Acceptance → Risks.** We stop after each for review.

> **Note:** P0 and P1 swapped on 2026-06-13 — prove the driving feel with
> primitives **before** investing any time in art. If the feel doesn't land, the
> world is moot, and we want to have spent nothing on assets when we learn that.

### Phase 0 — Drivable sandbox (no art) ← *make-or-break, now first*
- **Goal:** prove the driving feel before investing in art.
- **Build:** install Rapier; physics world; flat ground; a **box-chassis vehicle**
  (full Rapier raycast-vehicle / tuned dynamic body) with accelerate/brake/steer
  (WASD + arrows); chase camera; reset/respawn. Throwaway `/explore` sandbox.
- **Acceptance:** drive smoothly around a plane, 60fps, camera follows nicely,
  controls feel good. **Sign-off here gates everything after.**
- **Risks:** vehicle physics tuning is finicky and time-consuming → arcade
  kinematic controller is the kept escape hatch if dynamics over-run.

### Phase 1 — Foundations & props
- **Goal:** the procedural world style + the few GLB props the world needs.
- **Build:** procedural low-poly ground/foliage modules in the hero style
  (instanced, seeded, season-tintable); fetch + optimize the **handful** of CC0
  GLB props (vehicle first, then 1–2 critters) into `/public/models/`; asset
  manifest + a `<Model>` loader/preloader.
- **Acceptance:** the real vehicle GLB drives in the sandbox; procedural foliage
  renders at 60fps.
- **Risks:** gated downloads (itch/Drive) — may need manual fetch; asset weight.

### Phase 2 — The garden world (art + collisions)
- **Goal:** a real place to drive in.
- **Build:** bounded garden terrain (island/walled plot); place CC0 nature assets
  (instanced where repeated); colliders on big objects (trees, rocks, fences);
  lighting + sky + season tint; ambient props (benches, lanterns, signposts).
- **Acceptance:** drive a populated garden, collide believably, holds 60fps.
- **Risks:** draw calls / perf with many assets → instancing + culling needed.

### Phase 3 — "Enter the world" transition
- **Goal:** the Bruno-style dive-in moment.
- **Build:** hero centerpiece = clickable portal (hover affordance); cinematic
  camera transition overview → ground (GSAP timeline / camera tween + fade);
  loading state ("planting the garden…"); persistent **Exit** back to the site.
- **Acceptance:** click portal → smooth entry; exit returns to scroll site cleanly;
  no jarring reloads.
- **Risks:** managing two canvases/scenes + camera handoff smoothly.

### Phase 4 — Content integration (project markers)
- **Goal:** the world *is* the portfolio, not a toy.
- **Build:** in-world markers/zones per project & section (signposts/plots/groves);
  drive near → prompt → open an info panel (or route to the scroll section);
  light HUD (objective hints / minimap optional).
- **Acceptance:** every project/section reachable by driving; info displays;
  content parity with the scroll site.
- **Risks:** readability of 3D-world info vs. clean panels — keep text in HTML overlays.

### Phase 5 — Life & seasons
- **Goal:** make it feel alive and on-theme.
- **Build:** wandering critters (self-modeled CC0 ladybugs, butterflies; Quaternius
  animals roaming); season transformation of the world (foliage/sky/light/weather);
  optional ambient sound (muted by default).
- **Acceptance:** critters wander believably; switching season transforms the world.

### Phase 6 — Polish, performance, mobile, a11y
- **Goal:** ship-quality.
- **Build:** perf pass (instancing, LOD, frustum culling, Draco/meshopt, DPR ≤ 2,
  pause offscreen, `frameloop` management); **mobile** (touch joystick or graceful
  fallback to scroll site / click-to-move); no-WebGL + reduced-motion fallbacks;
  polished loading screen.
- **Acceptance:** 60fps mid-range desktop; mobile usable or gracefully degraded;
  Lighthouse perf reasonable; reduced-motion respected.

### Phase 7 — World easter eggs (folds in DESIGN_SPEC §6)
- **Build:** catch-the-ladybug, Konami → Monsoon weather in-world, console msg,
  ⌘K command palette (also works on the scroll site), season timelapse, snail.

---

## 7. Risks & honest caveats

- **Effort:** this is a large, multi-phase build; vehicle physics + tuning + asset
  optimization are each real work. We go phase by phase and review between.
- **Not guaranteed Bruno-level:** his site is a specialist's months of work. Ours
  will be a genuine, original drivable world — built iteratively, not a 1:1 match.
- **Performance & mobile** are first-class concerns, not afterthoughts (Phase 6).
- **Scope creep:** the scroll site already stands on its own. If any phase stalls,
  we still have a complete, shippable portfolio. The world is additive.

---

## 8. Open questions / to confirm before relevant phases

1. **Entry point:** overlay mode over the hero, or a dedicated `/explore` route?
   (Affects Phase 3 — and where the Phase 0 sandbox lives.)
2. **Vehicle style:** go-kart, lawn-mower, little truck, or a fantasy "seed-pod"
   cart? (Needed for the Phase 1 GLB pick, not for the Phase 0 box-chassis spike.)
3. ~~**Mobile:** touch-driving vs hide on phones.~~ **Decided:** world hidden on
   mobile; scroll site only. (Phase 6 enforces.)
4. **Content gaps still open** (from DESIGN_SPEC): real project metrics, experience
   bullets, LeetCode handle, contact email.
