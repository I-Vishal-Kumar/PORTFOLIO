# Stylized / Low-Poly Asset Construction — Knowledge Guide

How trees, bushes, hedges, flowers, grass and small props are **actually** built for
stylized/low-poly games, distilled from professional sources (Polycount, 80.lv,
Habrador "Witness trees", Imphenzia, Synty/Quaternius/Kenney, Yarsa, NVIDIA GPU Gems,
aVersionOfReality). Written because naive procedural foliage (merging spheres, rows of
icosahedrons) kept coming out as "gumballs" and "green crystals". The hand-modeled GLBs
look flawless for reasons documented below.

---

## 0. The three things that decide whether foliage reads as foliage

Geometry is the *cheap* part. A good stylized plant is **silhouette + normals + color
gradient**. Get these three and even blocky geometry reads as a soft plant; miss them and
even nice geometry reads as candy/crystal.

1. **Silhouette** — a few large, deliberate, *asymmetric* lobes with **controlled
   low-frequency** variation. NOT a uniform high-frequency pile of bumps, NOT a regular
   solid (a regular icosahedron reads as a crystal precisely because it's regular).
2. **Normals → spherical/radial** — override vertex normals to point **outward (and up)
   from the canopy/blob centre**, so the whole mass shades like one smooth ball. This is
   THE single highest-impact technique; it's what makes Witness/Firewatch/Synty/Ghibli
   foliage look soft instead of faceted. Without it, every flat face lights as a hard
   distinct plane = "crystal".
3. **Color gradient** — **dark at base/interior → light at top/tips** (fakes ambient
   occlusion + sun from above), via vertex colors or a palette/gradient texture. A flat
   single green is the second-biggest "candy" tell.

### Why "merge a bunch of UV-spheres / icosahedrons" looks terrible
- Default normals show every facet + dark intersection seams → faceted/blotchy.
- Boolean/merged solids self-intersect → internal faces, pinched seams that catch light badly.
- Uniform high-frequency bumpiness everywhere → the eye reads "balls", not "tree".
- Flat green, no light logic → gumball.

The fix is the trio above, in this order of impact: **spherical normals → clean lobed
silhouette → vertical color gradient.**

---

## 1. Trees

### Anatomy (as built for games)
- **Trunk**: tapered cylinder, **base at origin**, low sides (5–8 for stylized). A slight
  lean/bend reads better than a perfectly straight CG trunk.
- **Main branches**: only the few largest, *silhouette-defining* limbs are modeled. Twigs
  are implied by foliage, never modeled.
- **Foliage masses**: a *small number* of distinct, interlocking clustered lobes — placed
  deliberately, not a uniform fuzzy ball. Canopy is usually the dominant visual mass.
- **Where branch meets canopy**: position foliage so branch tips poke slightly *into* the
  blob and disappear — never a visible bare-branch→foliage gap or hard intersection line.

### Two foliage approaches
**(a) Solid stylized canopy meshes — best for a stylized/anime web game.**
Closed mesh volume, no alpha. Synty/Quaternius/Kenney/Witness look. Modeled from a few
rounded forms, *cut/dented/recombined* into one readable canopy, **Solidify** for
thickness, light controlled notches for leafiness. The magic is **NOT the geometry** — it's
spherical normals + the gradient. Cheap, no alpha sorting/overdraw, instances perfectly.

**(b) Alpha leaf-card / billboard clusters — realistic/AAA, heavier.**
Foliage = flat planes carrying a leaf-cluster texture with an alpha cutout ("a leaf is
texture, not geometry"). Build a leaf atlas → cut planes **tight to the leaf silhouette**
(kills transparent overdraw) → cluster a few leaves per twig, twig along branches → **cross
/ curve / fan** the cards so you never see a flat edge → **two-sided** material + edited
normals. Use only if you want photoreal foliage. In three.js prefer **`alphaTest` cutout
(opaque)**, NOT `transparent: true` (sorting/overdraw pain).

### Shading & color (the part that actually sells it)
- **Spherical normals** (Blender Data Transfer / Normal Edit from an enclosing dome; or in
  three.js compute per-vertex `normal = normalize(position - canopyCenter)`). Biggest fix.
- **Trunk usually flat-shaded** (crisp facets) while **canopy is smooth-shaded with the
  overridden spherical normals** — this contrast is intentional.
- **Vertical gradient** dark→light via vertex colors (cheap, also carries AO + wind mask +
  per-leaf tint). Read in three.js with `material.vertexColors = true`.
- Palette/gradient texture (Synty style): no detail textures, all richness from lighting +
  shader. Optional extras: fake Lambert/sun-angle, seasonal recolor of up-facing faces,
  vertex-shader wind sway, baked AO.

---

## 2. Bushes / Shrubs
Same families as trees. For stylized low-poly, **solid blob + edited normals + vertex
gradient** is the right call (this is literally what Kenney/Quaternius bushes are: meshes,
materials only, no textures).
- Start from a low-poly sphere, **deform irregularly** into overlapping rounded lobes
  (break the regularity — a regular solid = crystal).
- **Transfer normals from an enclosing sphere** → fluffy, faceting gone, poly count
  unchanged. *This one step turns "green crystal" into "bush".*
- **Vertex gradient** dark base/interior → light top/tips.
- Strong hybrid: solid blob body **+ a few small alpha leaf cards** poking out of the
  silhouette to break the smooth outline.

## 3. Hedges (the asset most prone to "green box" / "crystal row")
- **Box body, but bevel/round the top edges + a subtle domed top** (hard cube = wall;
  rounded top = clipped boxwood).
- **Break the dead-flat faces** with light lumpiness (a few displaced verts / subtle noise).
- **Edit normals outward/up** (from a rounded proxy) so the whole run lights as one soft
  green mass instead of independent hard facets — fixes the crystal-row look.
- **Leaf read**, pick by style: (1) solid + vertex-color grade (+ tiny extruded nub clumps
  along the top edge); (2) scatter small **alpha leaf cards** on top + silhouette edge for a
  fuzzy outline; (3) tiling hedge texture with an alpha-ragged silhouette.
- **Silhouette is everything** — a ragged/fuzzy top+side outline is the difference between
  "hedge" and "green box". Build modular segments (straight / corner / end), shared pivot.

## 4. Flowers / small plants
- **Cross-plane / star billboard** (X or ✳ of 2–3 planes) with an alpha flower texture —
  cheapest, good for scatter fields. (2 planes show a seam from above → use 3.)
- **Tiny modeled petals** for hero plants: one plane per petal with a center loop so it can
  **bend** (avoids paper-cutout look), arranged radially around a center disc; stem =
  few-sided cylinder or bent plane.
- Bold saturated color blocks (vertex/palette) > fine texture at small size. Model one,
  **instance** with random rotation/scale/tint.

## 5. Grass tufts
- **Crossed/star alpha planes** (NVIDIA GPU Gems) OR **modeled blade geometry** (3–5
  segments tapering to a point — the "fluffy/Ghibli grass" look, no alpha needed).
- **Vertex gradient along the blade** (root dark → tip light) = fake AO + sun. Mandatory.
- **Cluster** with random rotation/lean/height (uniform spacing = artificial turf).
- **Wind in the vertex shader**: sine + scrolling noise offsets the **tip** most, root not
  at all; drive sway amount by a **vertex-color mass mask** (root=black/0, tip=white/1 — the
  Unreal "Simple Grass Wind" convention).
- Fields: `InstancedMesh`, **chunk into a grid** (per-chunk instanced mesh → frustum
  culling), LOD (fewer segments far away).

---

## 6. Texturing strategy (when flat color wins vs when texture is essential)
- **Palette / atlas (Imphenzia "PixPal", Kenney, Synty)** — one tiny palette PNG; every
  face's UV island is parked on a single color swatch; whole kit shares **one texture + one
  material** → cohesive + batchable + trivially recolorable. **Critical settings:**
  **NearestFilter** (not bilinear — smears swatches), **no mipmaps**, **no compression**.
  PixPal extends this to encode emissive + metal/roughness in extra palette textures.
- **Vertex colors** — the cheap dark→light gradient + AO + tint; **linear in glTF** (do NOT
  sRGB-convert; needs `material.vertexColors = true`).
- **Alpha-cutout atlases** — essential **only when the *outline* must be leafy/ragged**
  (realistic bush, hedge that isn't a box, flower petals, blade-cut grass). "A leaf is
  texture, not geometry." Use `alphaTest`, not blended transparency.

For a stylized garden: lean on **palette + vertex colors** for bushes/hedges/flowers (one
material, batched); reserve alpha cards for grass tufts + flower heads.

---

## 7. Conventions (scale, pivot, GLB export)
- **Units: 1 unit = 1 m**; keep character ~1.7–1.9 m, kart ~1.5–2 m, trees a few m. Mixed
  sources "just work" if scale is consistent.
- **Pivot/origin at the base, centred on X/Z** → drops onto ground at y=0, scales/rotates
  from the ground up. Standard for all Kenney/Synty/Quaternius vegetation.
- **Apply all transforms before export** (scale 1, rot 0) — #1 cause of wrong size/normals.
- **+Y up** (glTF = three.js); Blender glTF exporter converts Z-up automatically — don't
  double-correct.
- **GLB gotchas for three.js:**
  - glTF default `metalness=1` + no env map → **renders black**. Set **`metalness≈0,
    roughness≈1`** for matte stylized (we already force this on load).
  - **Vertex colors are linear**; need `vertexColors:true`; **Draco + vertex colors has a
    known corruption bug** → test or use Meshopt.
  - baseColor/emissive = sRGB; metalRough/normal/AO = linear. Let GLTFLoader tag them.
  - **Verify custom (spherical) normals survive export** — that's the asset's whole value.

## 8. Performance
- **Draw calls are the bottleneck** (~<100–1000 for 60fps). Identical material → three.js
  batches → the palette method pays off here.
- **`InstancedMesh`** (drei `<Instances>/<Instance>`) renders thousands in one call; shares
  one geometry+material; **no native LOD** (use separate InstancedMesh per LOD level by
  distance) — or `BatchedMesh` (r156+) for different geos sharing a material.
- Define materials/geometries **once, outside the render loop**; reuse.
- Optimize every GLB: **glTF-Transform** (`optimize`: dedup/prune/weld/instance/draco|
  meshopt/KTX2) or **gltfpack**, or **gltfjsx `--transform`** (70–90% smaller + reusable JSX).
- Bake **AO into vertex colors** for cheap groundedness with **shadows off** (our setup).

---

## 9. Where to get good CC0 stylized nature assets

| Source | Offers | License | Format | Best for |
|---|---|---|---|---|
| **Quaternius — Stylized Nature MegaKit / Ultimate Stylized Nature** | 110+ trees/rocks/plants/grass, some normal maps | **CC0** | **glTF**/FBX/Blend | **Best-looking free stylized ("Ghibli-ish") — top pick for an anime world** |
| **Quaternius — Ultimate Nature** | 60+ clean low-poly nature | CC0 | glTF/FBX/Blend | Clean palette low-poly companion |
| **Kenney — Nature Kit + Foliage** | ~330 modular trees/bushes/rocks/plants + foliage sprites | CC0 | GLB/FBX (+ GLB pack) | **Most cohesive + modular**, trivial drop-in (we already use this) |
| **Poly Pizza** | thousands of one-off low-poly (incl. Google Poly) | mostly CC0 (filter) | **GLB**/glTF | Fill gaps; mixed style → retexture |
| **Poly Haven** | HDRIs + PBR textures (not stylized props) | CC0 | HDR/EXR, tex | IBL lighting + ground textures |
| **Sketchfab (CC0 filter)** | individual models, variable quality | CC0/CC-BY | glTF/GLB | Per-model; inconsistent → retexture |
| **Synty — POLYGON** | huge cohesive nature libraries | **Paid** | FBX (+Unity/UE) | Gold-standard cohesion if budget allows |

**Keep mixed sources consistent:** retexture everything to **one shared palette PNG**
(re-UV faces onto swatches, one material) + normalize scale/pivot/naming + uniform
shading policy + bake AO to vertex colors + run `gltfjsx --transform`. Then `<Instances>`.

---

## 10. Prescription for THIS project (`/explore`)
- **Trees**: the user's hand-modeled `mypik-greeny` GLBs already look flawless — **keep
  them as the tree source.** If we want more variety, add **Quaternius Stylized Nature**
  (CC0 glTF, Ghibli-ish) and retint to our palette, instanced.
- **Bushes**: prefer real GLB bushes (Kenney/Quaternius) retinted to our green; if
  procedural, the blob MUST get **spherical normals + vertex gradient** (not bare
  icosahedrons).
- **Hedges**: rounded-top box body + **outward/up normals** + vertex gradient + (optional)
  ragged silhouette via small leaf cards — never a faceted icosahedron row.
- **Grass**: already correct in `GrassField.tsx` (blade geometry, root→tip gradient, wind).
- **Conventions**: trees/props pivot at base, metalness forced to 0 on load, shadows OFF
  (bake AO into vertex colors / use fake contact shadows), instance scattered foliage.

**The recurring lesson:** for anything procedural, do spherical normals + a controlled
lobed silhouette + a dark→light vertex gradient — or just use a properly modeled GLB.

---

## 11. Volumetric foliage STRUCTURE — why a textured box reads as "cement" (round 2 intel)

A solid mesh with a leaf texture reads as **painted concrete** because **the eye classifies an
object by its SILHOUETTE before its texture** — and a box's outline is straight lines + hard
corners = manufactured. No texture overrides that. There are exactly **two construction
families** that fix it:

**Family 1 — Geometry-only lumpy blobs (Synty / Quaternius / Kenney).** The form is built from
**3–7 overlapping rounded blobs** (bigger low/centre, smaller pushed outward/up — asymmetric),
merged, then **low-amplitude noise-displaced** so no face is flat. Flat/toon shaded, NO alpha
textures. The silhouette is carried entirely by the lumpy geometry. Cheapest, most robust,
web-friendly. A **hedge = a ROW of these clumps sharing a clipped top height** (boxy proportion,
but every face bulged/wavy + a lumpy top + ragged edges).

**Family 2 — Leaf-cards (BotW / Genshin / douges "fluffy trees" / leoawen).** A **dark-green
core mesh** (hides gaps) wrapped in **many small alpha-mapped quads** ("cards"), each card's
alpha holding a *clump of ~10 leaf shapes* with a ragged edge. Cards scattered over the
surface, concentrated on the **rim** (the silhouette is where the budget goes), oriented
outward or view-billboarded, instanced (`InstancedMesh`, `alphaTest` cutout NOT blending → one
draw call, no sorting). 2–3 concentric **shells** (dark/large inner → bright/small outer) give
parallax depth.

**THE load-bearing trick for BOTH families (shadows off): override the normals to a sphere.**
Set every vertex/card normal to `normalize(worldPos − formCenter)` (or leoawen's even cheaper
`normal = viewUp`). This makes the whole disjoint cloud shade as ONE smooth rounded volume
instead of flat panels — *this single step is what separates "soft bush" from "cement."* Add:
center-darkening **AO baked into vertex colours** (interior dark → skin light) for depth, a
**fresnel rim** for the leafy edge, and **two-sided + backface-normal-flip** so undersides
aren't black. This is the same family as our anime-tree recipe ([[anime-tree-recipe]]).

**QA step the pros all use:** render the foliage **flat black-on-white (unlit)** and judge ONLY
the outline. If the silhouette reads as a bush in pure B&W, the shaded result will too. A box
silhouette never passes this — which is exactly our problem.

**Verdict:** the user's hand-modeled `mypik` trees look flawless because they're Family-1/2 done
properly by an artist. Reliable paths, in order: (a) **drop in CC0 modeled bushes/hedges**
(Quaternius Stylized Nature MegaKit / Ultimate Stylized Nature — CC0 GLB, has Bush, Bush w/
Flowers, Fern, etc.; or Kenney) and re-tint/instance — fastest to good; (b) Family-2 leaf-cards
in-engine (douges billboard + leoawen `normal=viewUp` gradient + our `leafTexture` alpha +
`MeshSurfaceSampler` scatter) — no downloads but a real build. Pure solid-mesh-with-texture
(what we tried) is the one thing that CANNOT escape the cement read. Refs: douges.dev/blog/
threejs-trees-1, github.com/leoawen/fluffytree-threejs (MIT), github.com/thebenezer/FluffyGrass
(MIT), polycount BotW/Europa (Helder Pinto), exp-points.com/sven-mren-foliage-study.

---

## References
Trees/foliage construction & normals: Polycount Foliage wiki & threads
(polycount.com/discussion/217928, /125920, /144594); Habrador "Witness trees"
(blog.habrador.com/2018/05/how-to-make-stylized-witness-trees-in.html); Yarsa
(blog.yarsalabs.com/stylized-game-art-trees/, /normal-transfer-in-blender/);
aVersionOfReality (aversionofreality.com/blog/2022/8/7/stylized-tree-shader); UE forums
"Spherical Normals for Trees" (forums.unrealengine.com/t/.../98732); 3AM Tree Normal Thief
(github.com/DominikCGI/3AM-Tree-Normal-Thief). Alpha cards: 80.lv
(/articles/human-emotions-creating-vegetation-with-alpha-cards,
/setting-up-trees-bushes-and-flowers-for-a-stylized-3d-environment). Grass: NVIDIA GPU Gems
Ch.7; Codrops "Fluffiest Grass with Three.js" (2025). Palette/pipeline: Imphenzia PixPal
(imphenzia.com), BlenderNation palette tutorial. Assets: kenney.nl/assets/nature-kit,
quaternius.com, poly.pizza, polyhaven.com, syntystore.com. Optimization: gltf-transform.dev,
meshoptimizer.org/gltf, github.com/pmndrs/gltfjsx.
