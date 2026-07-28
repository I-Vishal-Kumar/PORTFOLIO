# Autumn Plan — from "brown hue filter" to a real fall

*Design doc only (no code yet). Companion to `WORLD_FIX_PLAN.md` / `JOURNEY_PLAN.md`.
Goal: give autumn the same treatment spring got with the sakura — the season lives in
the TREES, not in a screen tint.*

---

## 1. Why autumn currently looks fake (diagnosis from the screenshot)

1. **The inversion problem (root cause).** In real autumn, the *foliage* turns and the
   grass stays greenish long after. Our world does the opposite: the mypik trees stay
   fully summer-green while the grass, meadow, and light all shift brown. Green canopies
   over chocolate grass = obviously a filter, not a season.
2. **Monochrome warmth.** One amber family covers everything — warm key light (`#ffb868`),
   brown grass (`#43401f→#c9aa46`), khaki ground, tan dirt. Real autumn is a HIGH-CONTRAST
   season: fiery red/orange/gold canopies against a crisp pale-blue sky and tired-green
   grass. We have zero contrast, so the eye reads "sepia photo."
3. **Golden-hour all day.** The autumn LIGHTING is permanent low warm sun + hazy sky, which
   multiplies amber over every surface and flattens it into mud. (The user already asked
   once for autumn to be "super clear" — the crispness got lost.)
4. **No autumn signifiers.** Falling leaves now have proper sprites ✓, but they fall from
   *green* trees in one uniform orange; there's no leaf litter on the ground, no bare
   branches, no species variety. The signals that scream "autumn" are absent, so the tint
   has to do all the work — and fails.

**Design principle for the fix:** *autumn is the trees' show.* Color moves INTO the
canopies (varied, saturated), and OUT of the light and ground (which get calmer and
crisper). Same philosophy that made spring work: sakura carried it.

---

## 2. Autumn tree species (the sakura treatment)

Build `AutumnTrees.tsx` on the proven sakura architecture — leaf-card canopies (dense
shell + shadowed inner cards, top porosity), two-segment branches with thin tips, round
irregular textured trunks, variant clump layouts (classic/broad/grand/young). The existing
`getLeafAlpha()` ragged leaf-cluster texture is already the right card alpha for foliage.

Species set (from the user's reference — each gets a signature colour story):

| Species | Colour story (base → tip of canopy) | Form (variant layout) | Notes |
|---|---|---|---|
| **Sugar Maple** | deep amber `#c96a22` → vivid orange `#f6a83c` | classic/grand — big rounded crown | the archetypal blazing autumn tree; most common in the mix |
| **Red Maple** | crimson `#a82f24` → fiery red-orange `#e8583a` | classic/broad | the "fire" accent |
| **Ginkgo Biloba** | old-gold `#c9992a` → glowing yellow `#f2d75a` | young/columnar — narrower, more upright clump stack | reads as pure gold; ginkgos famously turn uniformly |
| **Liquidambar (Sweet Gum)** | **mixed per-clump**: crimson `#a8353f`, plum `#7a3a5e`, orange `#d8662f` on ONE tree | grand/broad | its signature is multi-colour star foliage — assign colours per CLUMP, not per tree |
| **Forest Pansy (redbud)** | deep wine `#7e3345` → dusty rose `#a85560` | young — small understory tree | the small-space accent, near paths/courts |
| **Bare tree** | no cards — trunk + full branch structure only | any variant, cards omitted | ~10–15% of autumn trees already dropped; sells late-season truth and shows off the branch system |

Construction notes:
- **Shared canopy/branch builder:** extract the pure-math parts of `Sakura.tsx` (clump
  card generation, two-segment branch solver, trunk displacement) into a small shared
  module (`lib/world/cardTree.ts` or similar) consumed by both Sakura and AutumnTrees —
  same visuals, zero duplication drift. Sakura's behaviour must not change.
- **Bark:** reuse the procedural bark pipeline with a **greyer maple bark** tint variant
  (cherry's red-brown + lenticels is distinctly cherry; maples/ginkgo read grey-brown,
  ridged, no lenticel bands).
- **Per-canopy gradient:** darker/duller at the base and interior → most saturated at the
  sunlit top (same shade math as sakura) so canopies glow instead of being flat colour.

**Conversion (mirrors spring):** in autumn, ~**⅔ of the green trees convert** to autumn
species (deterministic by index, species mixed by weight: maple-heavy, gingko/liquidambar
as accents, a few bare) + keep ~⅓ still-green for realism and contrast — real woods turn
unevenly. Standalone "hero" specimens (like the 5 standalone sakura): 1 grand Sugar Maple
near the plaza, 1 Liquidambar on the ring, 1 golden Ginkgo at a court.

---

## 3. Ground story — litter, not mud

1. **Leaf litter drifts under every autumn tree** — reuse the sakura ground-petal system
   with the **leaf sprite**, tinted to EACH tree's own species colour (a red maple drops
   red leaves, the ginkgo drops gold). Denser near the trunk, thinning outward; a soft
   warm carpet disc underneath (like sakura's, in the species hue, low opacity).
2. **Falling leaves per species:** FoliageFall emits from autumn trees only, coloured per
   tree species (not one global orange). Slightly higher counts + a touch more sway than
   spring petals — leaves tumble.
3. **The meadow stops being brown.** Autumn grass = *tired green with straw patches*, not
   chocolate: base stays a muted green (`#3d4a26`-family), lush-patch tips a calm green
   `#7a9440`, and the existing dry-patch field gets a HIGHER dry ratio with straw tips
   `#c2b25e`. The lushness-patch system already supports this — it's a palette + ratio
   change, not new tech.
4. Paths/stone/dirt: unchanged (stone is season-constant by design). Mushroom rings
   already read autumnal ✓.

---

## 4. Light & sky — crisp, not sepia

- **Sky:** clear, pale, crisp blue (`#8fc3e8` top → `#d8e8f2` horizon) — the cold-clean
  autumn air the user asked for previously. No haze.
- **Sun:** near-white with only a hint of gold (`#ffe9c4`), intensity back up to summer
  levels (~2.8) — the warmth must come from the canopies, not the lamp.
- **Ambient/ground bounce:** neutral; kill the global amber multiplication (the current
  `GROUND_TINT`-era warm push).
- Optional flavour kept for later: a *sunset variant* of autumn (the golden-hour look) as
  a moment, not the permanent state. Out of scope for this pass.

## 5. Garnish (small, optional, last)

- **Autumn flowers:** shift the flower palette toward asters/chrysanthemums (purple,
  white, deep gold) and thin the patch count slightly — spring owns the flower show.
- **A few pumpkins** (procedural gourds — flattened ridged spheres + stem, 2 sizes) at
  2–3 vignettes: planter corner, well, one court. 5–8 total, palette orange `#d8752f`.
  Tasteful garnish, not decoration spam.
- **Wind:** nudge gust strength up slightly in autumn (leaves + grass move a bit more).

---

## 6. What does NOT change

Layout, paths, paving, blob shadows, zone courts, hedges/bushes (they keep their existing
autumn tints), the journey/easter-egg plan, physics. This is a foliage + light + particles
pass only — same scope discipline as spring.

---

## 7. Build slices (checkpoint after each)

| Slice | Scope | Impact |
|---|---|---|
| **A1** | Kill the sepia: autumn LIGHTING (crisp sky, whiter sun), meadow palette (tired-green + straw ratio), remove global warm push | Instant "filter" fix — biggest single win |
| **A2** | `AutumnTrees.tsx`: shared card-tree builder extraction, 5 species + bare variant, ⅔ conversion + 3 hero specimens, grey maple bark | The season's identity |
| **A3** | Ground litter + per-species falling leaves + species carpets | The ground tells the same story |
| **A4** | Garnish: autumn flower palette, pumpkins, wind nudge | Polish |

Order matters: A1 first so A2's canopy colours are judged under the correct light.

**Acceptance test (squint):** fiery/gold canopies + a third still green, crisp blue sky,
tired-green straw-patched meadow, colour-matched litter under each tree — and NOTHING
reads as a global tint. If you screenshot autumn and it looks like a *place in October*
rather than summer-through-a-filter, it passes.
