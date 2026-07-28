# World Look Audit — why `/explore` still doesn't look right (and how to fix it)

*Written 2026-07-02 from a live screenshot review (summer season, spawn area) after the
foliage overhaul. Companion to `ASSET_GUIDE.md` (construction techniques). This is a
diagnosis + fix plan document — no code here.*

---

## Executive summary

The **individual assets are no longer the problem.** Trees (mypik GLBs), tuft-card grass,
leaf-card bushes/hedges, and the flower species all read well on their own. What fails now
is everything *between and beneath* the assets:

1. **The bare-earth ground is a giant flat color fill** with zero detail — and it covers
   roughly half the world.
2. **The grass:dirt ratio and shape are wrong** — the world reads as *a desert with grass
   islands* instead of *a lush garden with dirt paths*.
3. **Nothing is grounded** — no contact shadows/AO under any object, so every tree, lantern,
   bench, rock, and the kart itself looks pasted onto the surface.
4. **No art direction / composition** — props are uniformly random-scattered; nothing reads
   as *designed* (no paths, beds, groupings, focal points).
5. **Legacy leftovers** from earlier iterations (cone-grass spikes, the planter "crystal"
   blob, the flat ramp slab, teal-capped rocks) clash with the new foliage quality.
6. **The scene has no depth layers** — bald tan hills on the horizon, sparse sky, flat even
   lighting, unharmonized palette.

The pattern: **we did asset-level fixes; the remaining problems are surface-level and
scene-level.** A viewer's eye doesn't grade each asset separately — it grades the frame.
One giant flat tan plane drags everything down with it.

---

## Part 1 — Issue-by-issue diagnosis

### 1.1 The bare-earth ground is a flat, dead fill  ⟵ *biggest single issue*

**What we see:** Large continuous areas of nearly uniform tan (`#a07d4a`-ish). No pebbles,
no litter, no cracks, no value drift bigger than a faint speckle. In the screenshot the tan
regions occupy ~40–50 % of the frame.

**Why it happens (code):** `GROUND_FRAG` in `ExploreSandbox.tsx` mixes two flat colors
(grass-zone green vs dirt tan) by the coverage field, plus three low-frequency sines and a
tiny hash speckle. That was designed as a *base coat* — it never received the detail pass
that every other element got. There is **no scatter layer at all** on bare ground (no
stones, twigs, clods) and no meso-scale noise (fBM/domain-warp) in the shader.

**Why it reads bad (perception):** The eye tolerates flat color only in small areas.
A multi-meter uninterrupted fill reads as "unfinished 3D scene," and because the *grass*
right next to it is detailed, the contrast makes the dirt look worse than it would alone.
Anime backgrounds never leave big flat fills — even "plain" ground gets stroke texture,
value drift, and scattered detail dots.

**Fix (already researched, see Appendix A):**
- fBM + one domain-warp pass in the ground shader → large damp/dry regions, mid blotches,
  fine tooth; slight hue (not just value) variation; darker creases.
- Instanced **scatter layers** on bare ground: pebbles, dirt clods, twigs; leaf litter
  under trees; moss near rocks/wells. A few hundred instances each, one draw call per type,
  Poisson-placed, masked by the coverage field (pebbles only where dirt, litter only under
  trees).
- Worn-path decals (soft-edged darker quads) where the kart naturally drives.

### 1.2 Grass:dirt ratio and *shape* — the world reads as desert, not garden

**What we see:** Green blobby islands floating in tan. The reference anime scenery we're
chasing is the inverse: **~85 % continuous grass**, with earth appearing only as narrow
paths and small clearings.

**Why it happens:** `grassCoverage()` is centered noise with a threshold near 0.5 → an
~even 50/50 split, and noise blobs have no directionality, so bare regions read as random
dead zones rather than intentional paths.

**Why it reads bad:** Ratio and shape carry *meaning*. Paths = human intent = a garden.
Shapeless bare patches = neglect/desert. Also the biggest flat-fill problem (§1.1) is
directly proportional to how much dirt we show.

**Fix:**
- Rebalance the coverage field so grass dominates (target 75–85 % grass inside the fence).
- Make bare earth **authored paths**: a distance-to-path field (spawn plaza → each zone
  beacon, plus a loop) blended with the noise, so dirt forms connected walkable ribbons
  with organic edges, plus a few small clearings. The kart gains a natural "road" to
  follow; the zone beacons stop floating in nowhere.
- Keep small noise-driven clearings for variety, but small.

### 1.3 Nothing is grounded — the "pasted-on" problem

**What we see:** Every tree, lantern, bench, rock, bush, the ramp, and the kart meet the
ground with zero darkening. Objects look composited, like stickers.

**Why it happens:** Real shadow maps are OFF (they caused WebGL context loss — locked
decision). The researched substitutes (instanced blob-shadow decals, in-shader AO stamps,
`ContactShadows frames={1}`) were **never implemented** — this pass has been deferred every
time an asset fire came up.

**Why it reads bad:** Contact shadow is *the* depth cue that fuses an object to a surface.
Its absence is why even the good-looking trees still feel slightly wrong. This affects
every object simultaneously, so fixing it lifts the whole scene at once.

**Fix (fully specified in Appendix A):**
- One `InstancedMesh` of soft radial-gradient **blob shadows** (canvas texture, slightly
  oval, offset toward the sun's shadow side, tinted warm-dark not black) under every tree /
  bush / rock / lantern / bench / well / planter / arch — ~1 draw call total.
- A moving blob under the **kart**.
- In the ground shader: **AO stamps** (uniform array of prop positions) darkening the
  ground directly under trunks/rocks, and darkening under dense grass (partially done).
- Optionally one drei `ContactShadows frames={1}` on the spawn plaza only — must be tested
  in Brave first (shadow-pipeline context-loss risk).

### 1.4 No composition — procedural uniformity everywhere

**What we see:** Benches, wells, mushrooms, lanterns, rocks, flower patches, bushes are
each scattered by independent random rings. Mushrooms sit in open dirt; benches face
nothing; lanterns are far from paths; nothing groups.

**Why it reads bad:** Uniform randomness is instantly recognizable as procedural. Real
gardens (and good game worlds) are *vignetted*: a bench + lantern + flower bed together;
mushroom rings under trees; beds edging paths; landmarks framed. The eye seeks intent.

**Fix (placement logic, not new assets):**
- Attach scatter to *anchors*: mushrooms → under trees; flower beds → along path edges and
  around zone beacons; benches → beside paths facing something, with a lantern; moss/ferns →
  near wells/rocks; hedges → framing entrances or the plaza.
- Build 4–6 hand-authored "vignettes" (bench+lantern+bed, well+stones+moss, arch over a
  path) and place those, instead of scattering singles.
- Keep light random scatter only as background filler.

### 1.5 Legacy leftovers clashing with the new quality bar

Spotted in the screenshot / confirmed in code:

| Leftover | Where | Why it hurts |
|---|---|---|
| **Old cone-grass tufts** (tiny dark spikes, visible near the fence) | `GardenEnvironment.tsx` `L.grass` → `g.grass` cones | The exact "spiky cone" look we replaced; clashes with tuft-card grass |
| **Planter "crystal" blob** | planter render uses `g.blob` icosahedron | The old faceted-crystal foliage, sitting in a highly visible prop |
| **Jump ramp** | huge flat dark-brown box | Biggest flat slab in the scene; reads as a floating rectangle, not a wooden ramp |
| **Teal-capped rocks** | Kenney `rock_largeA/C` (mint/teal tops) | Reads as snow/candy, fights the summer palette |
| **Zone beacons** | floating post + banner in empty dirt | Not integrated — no base planting, no path leading to them |

**Fix:** Delete the cone tufts (the tuft-card grass replaced them). Replace the planter
blob with a small LeafBush or flowers. Restyle the ramp as wooden planks with side rails +
blob shadow. Retint rock caps to stone/moss. Give each beacon a flower bed + path.

### 1.6 Transition quality (grass ↔ dirt edges)

**What we see:** Fairly abrupt blob edges; a dark rim around grass zones (the seam/clump
darkening overshoots and reads as an outline); grass tufts stop exactly at the boundary.

**Fix:** Feather the edge three ways (researched): jitter the shader threshold with
high-frequency noise (ragged, not smooth, edge); scatter dirt speckle inside the boundary
band and grass flecks into the dirt; make tuft *density fade* across the band
(probability ≈ coverage², shorter tufts near the edge) so grass thins out into dirt the
way it does in life. Soften the seam-darkening strength so it stops reading as an outline.

### 1.7 Depth layers — horizon, sky, atmosphere

**What we see:** Beyond the fence: bald tan/olive dunes to the horizon. Sparse clouds. No
haze. The world ends visually at the fence.

**Why it reads bad:** Landscape depth comes from layered silhouettes + atmospheric
perspective (each farther layer lighter/bluer). Our reference images always have a
tree line / forest mass / distant hills stacked behind the playfield.

**Fix:** Ring of simple stylized trees (cheap instanced canopies — silhouette quality only)
on the hills; grass-tint the near hills so the world doesn't turn to desert at the fence;
subtle distance fog matched to the horizon color; a few more/larger clouds; optionally a
far mountain silhouette band.

### 1.8 Palette & lighting flatness

**What we see:** The field reads olive/military-green and slightly murky; the dirt is loud
saturated peanut-tan; light feels even everywhere (no sense of sun direction on the
ground); the vivid warm "anime meadow" target (bright yellow-greens, blue sky) isn't hit.

**Why it happens:** Colors were chosen per-asset across many iterations and never
harmonized in one pass. The dark grass-base ground (correct trick) + dark tuft bases +
seam darkening stack up to murk. No post-processing color shaping beyond bloom.

**Fix:** One deliberate palette pass against a reference image: brighten/warm the grass
tips, desaturate + lighten the dirt toward a muted earth, warm the key light slightly,
sky-blue harmonized; consider a gentle saturation/contrast lift (existing postprocessing
chain) and a subtle vignette. Verify per-season afterwards.

### 1.9 Ground micro-relief

Playable ground is perfectly planar (collider must stay flat — locked decision), so the
lawn reads as a billiard table under the grass. **Fix without touching physics:** fake
relief in the ground shader (normal perturbation from the same fBM), plus the scatter
(§1.1) and undulating grass heights already partially deliver this. Optional later: gentle
*visual* height undulation with props re-seated, collider still flat — big cascade, defer.

### 1.10 Scale audit (minor)

Daisies are ~half kart height (stylized-charming, but at the top of the acceptable range);
mushrooms large in open ground; leftover cone spikes are toy-scale. After the legacy
cleanup, do one pass normalizing prop scales against the kart.

---

## Part 2 — Root causes (why we keep landing here)

1. **We polished objects, never the surface.** Every fix cycle went to a *thing* (tree,
   bush, grass, flower). The ground — the single largest surface on screen — never got its
   own "asset-quality" pass (detail shader + scatter + paths).
2. **The grounding pass was always deferred.** Contact shadows were flagged as "next
   polish" at least three times and always pre-empted by an asset fire. With real shadows
   off, *nothing* anchors objects — this is a scene-wide multiplier we haven't cashed.
3. **Procedural ≠ designed.** Uniform random scatter and centered noise thresholds produce
   *statistical* landscapes. Gardens are *authored* landscapes: paths, beds, vignettes,
   focal framing. We have no authored layer at all yet.
4. **Iteration debris.** Six foliage approaches left survivors (cone tufts, crystal blob,
   slab ramp) that now sit beside much better assets and drag the frame down.
5. **No global palette/light pass.** Colors accreted per-fix; the frame was never graded
   as one image against the reference.

---

## Part 3 — Prioritized fix plan (impact-ordered)

### P0 — The ground itself *(highest impact)*
1. Rebalance coverage → **75–85 % grass**; bare earth becomes **paths** (distance-to-path
   field: plaza → zones → loop) + small clearings.
2. Ground shader detail: fBM + domain warp (macro damp/dry, meso blotches, fine tooth,
   hue drift, creases); soften the seam-outline.
3. Feathered grass↔dirt transitions (jittered edge, density fade, cross-speckle).

### P1 — Grounding pass
4. Instanced **blob shadows** under all props + kart; shader **AO stamps** under
   trees/rocks; ground darkening under bushes/hedges. (Recipe ready — Appendix A.)

### P2 — Ground life + legacy cleanup
5. Scatter layers: pebbles/clods/twigs on bare ground, leaf litter under trees, moss by
   rocks/wells; worn-path decals.
6. Delete cone tufts; fix planter blob; restyle ramp (planks + rails); retint rock caps;
   plant the zone beacons (bed + path spur).

### P3 — Scene & atmosphere
7. Composition vignettes + anchored scatter (mushrooms under trees, beds along paths,
   bench groupings).
8. Horizon: instanced tree line on the hills, grass-tinted near-hills, distance fog,
   fuller sky.
9. One palette/lighting grading pass vs the reference image (then re-check all seasons).
10. Scale normalization pass.

### Acceptance checklist (the "done" test)
- **Squint test:** the frame reads as *green garden, brown paths, focal landmarks* — not
  tan desert with green islands.
- No flat single-color area larger than a couple of meters anywhere on screen.
- Every object visibly darkens the ground it stands on; the kart has a moving shadow.
- Standing anywhere, you can see at least one *intentional* arrangement (path, bed,
  vignette), not just scatter.
- Horizon has at least two depth layers behind the fence.
- Palette feels like one illustration; dirt no longer shouts.

---

## Appendix A — Where the recipes already live (no new research needed)

| Fix | Recipe location |
|---|---|
| Blob shadows (canvas radial texture, instanced, oval + sun-offset), shader AO stamps | Ground-detail research report (this session, 2026-06-30) — parameters: center alpha 0.35–0.55, radius ≈ 2.2× footprint, tint `rgba(30,20,10)`, `frames={1}` ContactShadows caveat for Brave |
| fBM + domain warp + damp/dry ground shader | Same report — IQ fBM/warp references, ~20 ALU lines, frequencies 0.05–0.25 |
| Poisson-disk (Bridson) + jittered scatter + coverage masking | `ASSET_GUIDE.md` + stylized-foliage skill — full JS |
| Scatter layer densities (pebbles 120–250, litter 200–400 under trees, twigs 40–90, moss 30–60) | Ground-detail research report table |
| Grass↔dirt feathering (threshold jitter, density = coverage², speckle band) | Same report §3 |
| Leaf-card foliage system (bushes/hedge/climber) | `stylized-foliage` skill; `LeafHedge.tsx` / `LeafBush.tsx` / `Climber.tsx` |
| Grass color patches (low-freq lushness field) | Grass-color research report (this session) — implemented in `GrassField.tsx` |
| Path/decal technique (flat quads, depthWrite off, polygonOffset) | Ground-detail report §5 |

**Files that will be touched when we implement:** `ExploreSandbox.tsx` (ground shader,
palette), `lib/world/terrain.ts` (coverage/path field — keep GLSL/JS mirrors in sync),
`GardenEnvironment.tsx` (scatter anchors, legacy cleanup, blob shadows, vignettes),
`GrassField.tsx` (edge feathering), new small components (`BlobShadows`, `ScatterLayer`,
`Paths`).
