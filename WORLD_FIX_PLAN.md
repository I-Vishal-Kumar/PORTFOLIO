# World Fix Plan — how we make `/explore` look right

*Companion to `WORLD_LOOK_AUDIT.md` (the diagnosis). This is the build plan: the target
look, the art direction, the world layout, how every system will work, and the order we
build it in. No code here — this is the blueprint we implement against.*

---

## 1. North star — what the world should feel like

**A hand-tended storybook garden on a summer afternoon.** The frame reads, at a squint, as
three masses: a **continuous green meadow**, **warm earthen paths** winding through it, and
**friendly landmarks** (trees, arches, lanterns, the VISHAL sign) anchoring the eye. It
feels *authored* — someone planted these beds, laid these paths, hung these lanterns — and
*alive* — wind in the grass, petals drifting, flowers clustered where a gardener would put
them. Bruno-Simon playfulness, Ghibli warmth, our own content.

Guiding tests (from the audit):
- Squint → green garden with brown paths, never desert with green islands.
- Everything touches the ground with a soft shadow.
- Anywhere you stop, something *intentional* is in view (a bed, a vignette, a gateway).
- The horizon has layers; the palette feels like one illustration.

---

## 2. Art direction spec

### 2.1 Palette (summer = master; other seasons derive from it)

| Element | Colour | Note |
|---|---|---|
| Grass tips (lush) | `#9ecf5e` → brighter accents `#b4e06a` | warm yellow-green, the dominant field colour |
| Grass tips (dry patches) | `#c4bb6a` | coherent low-freq patches, already implemented |
| Grass base / under-grass ground | `#2e4a28` | dark cool green — gaps read as shadow |
| Path earth | `#b49b72` | **lighter + desaturated** vs today's `#a07d4a` (no more peanut-butter); value drift ±10 % |
| Path edge / damp earth | `#8d7a58` | darker rim where path meets grass |
| Wood (fence, bench, ramp, arch) | `#6a4f33` family, 3 values | unify all wood props to one family |
| Stone / rocks | `#8d867c` warm grey; caps retinted moss `#6d8a4e` | kill the teal caps |
| Foliage greens | keep current leaf-card seasonal tints | already harmonized |
| Accents | zone colours (`#ff9b45` `#6aa8e2` `#7cb24a` `#b07cd0` `#ff8fc7`) | used ONLY at their own zone (beds, beacon, lantern glow nearby) |

Rules: dirt must never be more saturated than the grass. Any new prop picks from this
table. After implementation, re-derive the other four seasons by shifting THIS set (autumn
= warm-shift, winter = desaturate+cool, spring = lighter/pinker, monsoon = darker+cool).

### 2.2 Light & atmosphere

- One warm key light (afternoon sun, direction locked ≈ from NW-high) + hemisphere fill.
  The sun direction is *expressed* through: blob-shadow offset direction, brighter
  sun-facing grass tint, warm rim on foliage.
- Distance fog tinted to the horizon colour, starting past the fence (~80 u) — hides the
  world edge, adds aerial perspective. Per-season fog colour.
- Post: existing bloom stays; add a *subtle* saturation/contrast lift and gentle vignette
  so the frame reads graded. No new heavy effects.
- Shadows stay OFF (locked). All grounding is faked (§5).

---

## 3. World layout — how things will be arranged

### 3.1 The map (r = 70 fence, zones from `lib/world/zones.ts`)

```
                              N (−z)
                        ◆ Projects (0,−42)
                              ┊
        Contact ◆┄┄┄┄┐        ┊        ┌┄┄┄┄◆ Experience
        (−42,−12)     ┄┄┄ ring path ┄┄┄      (42,−12)
                       ╲      ┊      ╱
                        ╲     ┊     ╱
                     ╭────────────────╮
                     │  CENTRAL PLAZA │  ← spawn (0,0), packed earth,
                     │   well ● ○○    │    lantern ring, bench pair
                     ╰────────────────╯
                              ┊
                        VISHAL sign (0,13)
                        ramp → (0,16)
                       ╱              ╲
              ◆ Stats (−30,32)   ◆ Skills (30,32)
                              S (+z)
```

- **Central plaza (r ≈ 8):** packed-earth circle at spawn. One well as centrepiece,
  4 lanterns on its rim, 2 benches facing the VISHAL sign. This is "home."
- **Five spoke paths** (width 2.5–3.5 u, gently meandering — never straight lines) from
  the plaza rim to each zone beacon.
- **Ring path** (r ≈ 38–42, loose/organic) linking the five zone areas so you can lap the
  garden. Spokes + ring = every drive has a road, and dirt now *means* path.
- **Zone courts:** each beacon gets a small earthen court (r ≈ 5) where its spoke arrives,
  ringed by a flower bed **in that zone's accent colour**, 1–2 lanterns, and a bench or
  prop vignette. Beacons stop floating in nowhere.
- **VISHAL sign + ramp** sit on the south spoke as the plaza's gateway feature; ramp
  restyled to wooden planks (same wood family), aligned so you jump *along* the path.
- **Arches (climbers):** relocate the 3 arches to straddle paths — one over the projects
  spoke, one over the ring path east, one over the ring path west. Gateways, not lawn
  ornaments.

### 3.2 Placement rules (replaces uniform random scatter)

| Element | Rule |
|---|---|
| Trees | Blue-noise in the meadow, **min 6 u from any path centreline**, denser toward the fence, 2–3 framing each zone court from behind |
| Hedges | Frame the plaza (2 runs) and line 2–3 stretches of ring path |
| Bushes | Clusters of 1–3 at path bends, court corners, tree feet — never lone in open meadow |
| Flower beds | Ribbons along path edges near plaza + full ring around each zone court (court = zone-colour species; elsewhere mixed) |
| Wild flower patches | Keep current coverage-driven patches in the open meadow (they're good) |
| Mushrooms | ONLY under trees (ring of 3–6 at trunk base, shaded side) |
| Rocks | Groups of 2–4 at path bends + near fence; singles near wells |
| Benches | Path-side only, facing something (plaza, sign, a bed), lantern within 3 u |
| Lanterns | Path-side at ~14 u intervals + plaza ring + zone courts (they finally light routes) |
| Wells | 1 = plaza centrepiece, 1 on ring path east as a waypoint vignette |
| Planters | Flank the plaza entrances; crystal-blob replaced with flowers/LeafBush |
| Logs/stumps/props | Under/near trees as woodland dressing, never open meadow |

### 3.3 Vignette recipes (hand-authored groupings, placed 4–6×)

1. **Rest stop:** bench + lantern + flower ribbon + 1 rock (path-side).
2. **Well corner:** well + moss + 2 rocks + pebbles (ring path).
3. **Woodland foot:** tree + mushroom ring + log + leaf litter.
4. **Gateway:** climber arch + planter pair + bed ribbons (spoke entrances).
5. **Zone court:** beacon + colour bed + lanterns + bench + 2 framing trees.

---

## 4. Ground system redesign (P0)

The ground becomes a **path-field ground**, built in layers (bottom → top):

1. **Field:** `groundField = max(pathField, smallClearings) − grassBias`. `pathField` =
   distance to the path polylines (plaza circle + 5 spokes + ring), smoothed, width 2.5–3.5
   with noise-wobbled edges. Coverage noise stays but only *modulates* (patchy lushness,
   small clearings) — it no longer decides the world's shape. Net grass share: **75–85 %**.
   JS + GLSL mirrors stay in sync (as today with `grassCoverage`).
2. **Detail shader on top of the two base colours:** fBM (macro damp/dry ≈ 12 u, meso
   blotches ≈ 3 u, fine tooth) + one domain-warp pass + slight hue drift; path centre
   slightly lightened (wear), path edges slightly darkened (damp rim). Seam-outline
   softened.
3. **Feathered transitions:** jittered edge threshold; grass-tuft density fades across the
   band (probability ≈ field², shorter tufts near the edge); dirt speckle inside the grass
   band and grass flecks on path shoulders.
4. **Decals:** worn twin wheel-lines on the busiest spokes; monsoon puddles; dirt patches
   at court centres.
5. **Grass:** tuft cards obey the new field (0 on paths, feathered at edges), lushness
   colour patches as implemented.

---

## 5. Grounding system (P1) — everything casts a fake shadow

- **BlobShadows component:** ONE instanced mesh of soft radial-gradient quads (canvas
  texture, warm-dark `rgba(30,20,10)`, centre alpha ~0.45) under **every** tree, bush,
  hedge clump, rock, lantern, bench, well, planter, arch, beacon post. Slightly **oval and
  offset along the sun direction** so they read as cast shadows. Radius ≈ 1.1× footprint.
- **Kart blob:** same texture on a small quad tracking the kart (`posRef` already exists).
- **Shader AO stamps:** uniform array (~24 positions) darkening the ground directly under
  the biggest objects (trees, wells) — contact darkening *in* the surface.
- Under-grass + seam darkening (already in) retuned so it doesn't outline.
- Optional test (Brave first, per context-loss history): one drei `ContactShadows
  frames={1}` on the plaza only. If it flickers/blanks → skip permanently; blobs suffice.

---

## 6. Ground life — scatter plan (P2)

One `InstancedMesh` per type, Poisson-placed, masked by the field (seeded RNG):

| Layer | Where | Count | Size |
|---|---|---|---|
| Pebbles | path shoulders + courts | ~200 | 0.06–0.2, flattened |
| Dirt clods / dark specks | on paths | ~100 | 0.05–0.12 |
| Twigs | under/near trees | ~60 | 0.2–0.4 |
| Leaf litter (tiny quads, season-tinted) | drifts under trees | ~300 | 0.1–0.2 |
| Moss discs | rock/well/tree bases | ~40 | 0.3–0.8 |
| Clover/broadleaf cards | lush grass patches | ~150 | 0.15–0.3 |

**Legacy cleanup in the same pass:** delete old cone-grass tufts; replace planter blob with
flowers; ramp → wooden planks + rails + blob shadow; retint rock caps to moss; audit prop
scales against the kart.

---

## 7. Horizon & sky (P3)

- **Tree line:** instanced simple canopy silhouettes (cheap merged puffs are fine at that
  distance — silhouette only) ringing the hills at r ≈ 85–115, denser in clumps, height
  varied. Two depth bands (nearer darker, farther lighter/bluer).
- **Hills retint:** near hills get a grass-green wash (the world stays green past the
  fence); far hills lighter and cooler.
- **Fog:** per-season, colour-matched to horizon, starts ~80 u.
- **Sky:** a few more/larger clouds; keep the seasonal sky gradients.

---

## 8. The art flow — how a visitor experiences it

1. **Spawn in the plaza** — enclosed, warm, legible: well ahead, lantern ring, benches,
   the VISHAL sign framing the south exit. Welcome toast overlays.
2. **Choose a road** — five spokes radiate visibly (paths are now *visible intent*), each
   with a gateway cue (arch / planters / bed ribbons) and a distant beacon.
3. **The drive** — meadow flows past: wind in the grass, flower ribbons breadcrumbing the
   path, vignettes at bends (rest stop, well corner), the ramp for a playful jump.
4. **Arrive at a zone court** — the accent colour concentrates (bed ring, beacon, glow),
   prompt appears, panel opens. Each court feels like a *place*, not a floating sign.
5. **The ring** — lapping the garden links all five courts; the horizon tree line and fog
   keep the world feeling bigger than the fence.

Every fix in this plan serves that loop: paths give direction, vignettes give rhythm,
courts give arrival, grounding+palette make it all one picture.

---

## 9. Build order & checkpoints (user reviews after every phase)

| Phase | Work | Files (expected) | Checkpoint |
|---|---|---|---|
| **P0a** | Path field (plaza+spokes+ring) into terrain lib + ground shader; ratio rebalance; feathered edges; grass obeys field | `lib/world/terrain.ts`, `ExploreSandbox.tsx`, `GrassField.tsx` | Squint test: garden-with-paths |
| **P0b** | Ground detail shader (fBM+warp, hue drift, path wear/rim); palette table applied (dirt, greens) | `ExploreSandbox.tsx` | Ground no longer flat fill |
| **P1** | BlobShadows (all props + kart) + AO stamps | new `BlobShadows.tsx`, `GardenEnvironment.tsx`, `ExploreSandbox.tsx`, `Vehicle.tsx` | Nothing floats |
| **P2a** | Legacy cleanup (cone tufts, planter blob, ramp, rock caps, scales) | `GardenEnvironment.tsx` | No debris clashes |
| **P2b** | Scatter layers + path decals | new `ScatterLayer.tsx`, `GardenEnvironment.tsx` | Ground feels alive up close |
| **P3a** | Re-arrangement: plaza, zone courts, anchored placement rules, vignettes, arch relocation, lantern routes | `GardenEnvironment.tsx`, `Zones.tsx` | World feels authored |
| **P3b** | Horizon tree line, hill retint, fog, sky, grading pass; re-check all 5 seasons | `ExploreSandbox.tsx`, `SeasonSky.tsx`, new `Treeline.tsx` | Full-frame checklist passes |

Rules while building: one phase per review round; typecheck each step; seeded RNG for all
placement; GLSL/JS field mirrors updated together; performance check while driving after
P2b (instancing budgets: every scatter type = 1 draw call).

---

## 10. Standing rules for anything added later

Every new prop/plant must ship with: **(1)** a blob shadow, **(2)** an anchored placement
rule (what it belongs to — path, tree, court…), **(3)** colours from the palette table,
**(4)** scale sanity vs the kart, **(5)** instancing if count > a few, **(6)** alphaTest
cutout (never transparent blending) for any foliage cards, **(7)** shadows/StrictMode
constraints respected. If it fails the squint test, it doesn't ship.
