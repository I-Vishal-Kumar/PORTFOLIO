# Journey Plan — the resume story & easter eggs in `/explore`

*How the garden tells Vishal's story. Content source: `JOURNEY_CONTENT.md` (resume).
Design constraints: the locked "playful world tour" decision (light, fun, NOT a heavy
growth metaphor), Bruno's rules (diegetic — everything lives IN the world, no forced
tutorial), and "simple but beautiful."*

---

## 1. The storytelling model — two layers

**Layer A — the Milestone Trail (the résumé journey).** The ring road IS the timeline.
Six small milestone markers sit along the ring between the zone courts, in chronological
order — so simply lapping the garden drives you through the career story, 2020 → today.
Nothing is forced: they're discoveries on a road you already drive.

**Layer B — hidden easter eggs (the personality).** A handful of secret interactions that
reward curiosity — the ramp jump, a wishing well, a mailbox, smashables. These carry the
playful tone; the milestones carry the facts.

**The glue — a quiet collection system.** Nothing is shown until you find your FIRST
milestone or egg; then a small HUD chip appears: `🌱 Journey 1/6 · ⭐ Secrets 1/4`.
Progress persists in `localStorage`. Completing the trail triggers a small celebration
(petal-burst + toast) and offers the real links: **resume.pdf · GitHub · LinkedIn · email**.
The reward for 100%: the kart gets a **golden paint job** (one material tint — cheap, funny,
shareable).

Why this shape: free-roam stays clean for people who just want to drive; the story is
*there* for anyone who follows the road; secrets give a second lap purpose.

---

## 2. Milestone Trail — placement & copy

Markers sit ON the ring road's shoulder (r ≈ 43), spaced between courts, ordered
chronologically **counter-clockwise starting at the south spur junction** (where you first
meet the ring after passing the VISHAL sign). Each = a low stone plinth (paving-stone
family) + a small wooden plaque + a soft colored glow dot (visible at night/bloom) + blob
shadow + a mini flower ring. Drive within ~6u → a toast card (year · title · 2 lines) and
the milestone is collected.

| # | Ring position (approx) | Year | Copy (draft — playful, first-person) |
|---|---|---|---|
| M1 | south junction (≈ 0, 43) | 2020 | **The seed.** "Planted in Ghaziabad — B.Tech CSE at Bhagwati Institute. First crops: C++, operating systems, networks." |
| M2 | SE (≈ 30, 30 shoulder) | 2023 | **First sprout.** "A one-month internship at Veritech — small role, big eyes, first taste of production code." ⚠️ *pending confirmation — absent from current resume* |
| M3 | E (≈ 43, 0) | Feb 2024 | **First harvest.** "Built and shipped CB Football & File Transfer — live match scores, and cable-free file transfer up to 2 GB." |
| M4 | NE (≈ 30, -30) | May 2024 | **Cross-pollination.** "Went open source — 190 contributions, 20+ people helped, Hacktoberfest 2024 finisher." |
| M5 | NW (≈ -30, -30) | Jul–Dec 2024 | **The greenhouse job.** "Full-stack at Necxis — reward systems, push notifications, an admin panel. 50+ bugs pulled like weeds, 100+ commits planted." |
| M6 | W→SW (≈ -43, 0) | Now | **You are here.** "The latest project is under your wheels — this garden. Thanks for driving through my story." → buttons: Résumé · GitHub · LinkedIn · Email |

Notes:
- M3/M5 deliberately land near the Projects/Experience *sides* of the map where possible,
  but chronology wins over court-pairing — the courts already carry the deep content; the
  trail is the narrative thread between them.
- If Veritech is dropped (§5), M2 becomes **2022 — "Learning in public"** (coursework/first
  repos) so the trail keeps six beats.
- Copy stays ≤ 2 lines per card; details live in the zone panels, not the toasts.

---

## 3. The ramp — from useless slab to the signature easter egg

The ramp becomes **"The Leap"** — the garden's physics set-piece (Bruno's lesson: teach
playfulness through collision, not text):

1. **Restyle:** wooden plank ramp — 5–6 visible planks (wood family, slight per-plank tone
   variation), two side rails, support posts underneath, blob shadow. No more floating
   brown box. It stays on the south spur just past the VISHAL sign, aimed along the spur —
   the first thing you're funneled toward from spawn.
2. **A target:** a fallen-petal / hay landing circle painted on the ground a jump-length
   past it (paving-decal ring), so the invitation is legible with zero words.
3. **The egg — "Full Send!":** airtime detection in `Vehicle.tsx` (chassis y above
   threshold + downward velocity → landed): land at/past the circle → confetti petal-burst
   + toast *"Full Send! ⭐ Secret found — commitment looks good on you."* Counts toward
   Secrets. Repeatable for fun; counted once.
4. Physics collider updated to match the planks (same slope, so driving feel unchanged).

---

## 4. The other secrets (⭐ Secrets x/4)

| Secret | Where | Interaction | Payoff (toast) |
|---|---|---|---|
| **Full Send!** | the ramp (south spur) | jump & clear the landing ring | confetti + achievement (§3) |
| **The Wishing Well** | plaza well | bump the well | coin *plink* ripple + rotating dev-fortunes: "50+ bugs fixed at Necxis — statistically, some were mine." / "190 open-source contributions and counting." / "May your builds be green and your merges clean." |
| **The Mailbox** | Contact court | bump the mailbox (new small prop) | letter card unfolds: a short hire-me note + real email `vishal2983kumar@gmail.com` — the human version of the Contact panel |
| **The Log Pile** | near the woodland vignette (logs/stumps cluster) | smash a stacked log/crate pile (dynamic rigid bodies, Bruno's bowling-pins homage) | "Timber! ⭐ — some things are just fun to knock over." resets after 30s |

Rules: exactly four, all physical, all discoverable by driving into things — no UI hunting.
Each gets a blob shadow and sits inside an existing vignette so nothing feels bolted on.

---

## 5. Open content items (carried from JOURNEY_CONTENT.md)

- **Veritech in or out?** Decides M2's copy. (In `lib/experience.ts` but not on the resume.)
- **LinkedIn** still unfetchable — M6's LinkedIn button will link to the profile URL
  regardless; any richer copy needs you to paste/export it.
- While building M3/M5 I'll also apply the resume's **real copy fixes** to the site data
  (`lib/projects.ts`: 60%-faster settlement metric, api-sports.io, peer.js correction;
  `lib/experience.ts`: replace `[draft]` bullets) so panels and trail agree.

---

## 6. Build slices (checkpoint after each, per our workflow)

| Slice | Scope | Files (expected) |
|---|---|---|
| **J1** | Milestone markers + proximity toasts + HUD chip + localStorage + M6 links card | new `lib/world/journey.ts` (data), `components/world/Milestones.tsx`, `ExploreSandbox.tsx` (HUD), reuse Zones sensor pattern |
| **J2** | Ramp rework: planks + rails + landing ring + airtime detection + confetti burst | `GardenEnvironment.tsx` (ramp visuals), `Vehicle.tsx` (airtime), small `Confetti.tsx` |
| **J3** | Well wish, mailbox, log pile (dynamic bodies) | `GardenEnvironment.tsx`, `ZonePanel`/toast reuse |
| **J4** | Completion: celebration + golden kart + résumé/LinkedIn/email links; site-data copy fixes from the resume | `Vehicle.tsx` (tint), `lib/projects.ts`, `lib/experience.ts` |

Technical reuse: proximity sensing = the existing `Zones.tsx` pattern; toasts = the welcome-
toast pattern; confetti = a one-shot `FoliageFall`-style points burst; everything seeded,
instanced, blob-shadowed, palette-compliant per `WORLD_FIX_PLAN` standing rules.

**Tone check for all copy:** first-person, warm, one wink per card, zero corporate speak —
the story reads like the garden looks.
