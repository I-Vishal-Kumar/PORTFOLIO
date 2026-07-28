# Story Pass — from "stuff in a field" to a playable story

*A critic's read of the current world vs Bruno's, and the restructuring plan. Companion to
`POLISH_PLAN.md` (surface polish — done); this pass is about STRUCTURE: sequence, hierarchy,
and restraint. Same workflow: slice → typecheck → drive-check.*

---

## 1. The critique — why ours reads as clutter and his reads as a game

**C1 — We have no sequence; Bruno has a script.** His world plays in an order: intro room →
one road → the name → areas as *chapters*, each a room with ONE idea. Ours spawns you at a
plaza with five spokes radiating at once, six story boards scattered on the ring in arbitrary
directions, five glowing beacons, and four secrets — all broadcast simultaneously. A story
told all-at-once is noise. **Storytelling = order + pacing, not more signs.**

**C2 — Two content systems compete for the same story.** The milestone trail (6 boards) and
the courts (5 stations) overlap: "The greenhouse year" board *and* an Experience court;
"Shipped solo" board *and* a Projects court — 11 stations for ~6 chapters. Bruno has ONE
place per idea. Redundancy reads as clutter even when each piece is clean.

**C3 — Everything glows, so nothing matters.** 5 beacon orbs + 6 milestone dots + lanterns +
season switcher + chips + toasts, all lit at once. He reveals ONE interactive point at a time
(the nearest); importance has a single visual language.

**C4 — Even density everywhere = no composition.** Our scatter spreads flowers/rocks/benches
uniformly across the whole map. His density is *clumped*: rich vignettes separated by
deliberate emptiness, so each set piece registers and the road breathes. Ours has no rests.

**C5 — The first minute is unscripted.** Nothing tells you where to go first or which way to
lap. His first minute is authored: reveal → drive hint → the name → the crossroads.

---

## 2. The prescription

### S1 — One story spine: the lap IS the résumé (the big move)
The ring road becomes the timeline, courts become the chapters, and the trail threads them
in driving order. Follow the road, get the story; no thinking required.

1. **Swap the Stats ↔ Contact court positions** (`zones.ts` only — paving/beacons/panels/
   keep-outs all follow automatically). Ring order becomes exactly chronological:
   `junction → Skills → Experience → Projects → Stats → Contact → junction`.
2. **Merge milestones INTO the courts** — each story board moves to its chapter's court
   entrance (plaza side, beside the spoke). No more free-floating boards on the ring
   shoulder. Mapping (copy retitled to match):
   | # | Where | Story |
   |---|---|---|
   | M1 | ring junction (0,43) — the "chapter 1 gate" after the ramp spur | 2020 · The seed (education) |
   | M2 | Skills court | 2021-23 · Building the toolkit |
   | M3 | Experience court | 2024-25 · The greenhouse year (Necxis → today's roles) |
   | M4 | Projects court | 2024-25 · Shipped solo |
   | M5 | Stats court | 2024-now · Growing in public (open source, 190 contributions) |
   | M6 | Contact court | Now · You are here — say hello (links) |
   The lap ends on the call-to-action, one step before you're back at the plaza.
3. **Wooden fingerposts** on each milestone plinth pointing at the *next* chapter (arrow +
   number, canvas texture) — direction without UI.
4. **Mailbox follows Contact** to its new court; bowling/log-pile/well stay (playground is
   mid-field, off the story path — correct).

### S2 — Reveal, don't broadcast (glow discipline)
1. Beacon orbs: only the NEAREST court's orb glows bright; others idle at ~25%.
2. Milestone dots: the next uncollected chapter glows; collected = calm; future = dim.
3. Remove the floating DOM court-name pills — bake the court name into the banner itself
   (canvas texture on the existing banner plane). Zero DOM in the field.
4. Welcome toast → one line: "Follow the road →".

### S3 — Composition: clump, don't sprinkle
1. **Flowers hug the paths**: patch count 100 → ~52 and only where `bareness` says
   path-edge/court — flower borders read "gardened", meadows go back to grass.
2. **Thin the middens**: rocks 12→8, props 8→6, bushes 18→14 — dropped by index AFTER the
   seeded scatter runs (RNG sequence preserved; no layout re-scramble).
3. **Lanterns become street lights**: retire the random scatter (call kept for RNG order,
   result unused); place ~10 at designed spots — spur entrance, court entrances, plaza ring.
4. **Benches face the boards** at courts (designed spots, not scatter).

### S4 — The first minute (small, later)
Spawn faces the letters → "Follow the road →" fingerpost at the spur → smash letters →
ramp/landing → junction gate M1 → lap. (Camera-drop intro stays a stretch goal.)

## 3. What does NOT change
Physics/driving feel, the courts' DOM deep-dive panels, secrets & achievements, seasons,
sea/shore, sound, all P1–P8 polish. This pass moves and mutes; it doesn't add systems.

## 4. Order
S1 (spine) → S2 (glow) → S3 (composition) → S4 (first minute). S1 first: it deletes the
redundant station layer everything else was competing with.
