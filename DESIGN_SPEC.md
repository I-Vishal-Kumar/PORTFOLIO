# The Living Garden — Desktop Redesign Spec (Source of Truth)

> **Status:** Approved · 2026-06-11
> **Scope:** Desktop UI only (`app/COMPONENT/HOME/` → replaced). Mobile (`app/COMPONENT/SMALLSCREEN/`) is **untouched**.
> **Figma file:** https://www.figma.com/design/ejVciwtzAZe6WiXzSowO5H
> **Guiding rule:** *The garden is the wallpaper, the engineering is the exhibit.* Every section leads with proof of skill; the theme only frames it. Any new idea must pass: **"does this improve hiring outcomes?"**

---

## 1. Concept

A portfolio that lives through seasons. One continuous, editorial, scroll-driven page — not a dashboard. The site's single memorable idea (seasonal theming) is committed to fully: color, light, particles, and the hero Terrarium all transform with the season. But content hierarchy is engineering-first: projects directly after the hero, real GitHub/LeetCode data, architecture diagrams.

**Only 3 interactions are "special" (full effort):**
1. Hero Terrarium (Three.js)
2. Season switching (shader dissolve)
3. Greenhouse growing skill tree (scroll-scrubbed)

Everything else is subtle, quiet, and uniform.

---

## 2. Art Direction

### Typography
| Role | Font | Notes |
|---|---|---|
| Display / headings | **Fraunces** (Google Fonts) | Hero name ~9–12rem, SemiBold; expressive editorial serif |
| UI / body | **Inter** | 13–16px body, Medium/SemiBold for UI labels |
| Hand-written annotations | **Caveat** (existing) | ONE use only: margin notes/arrows (e.g. "← my favorite one") |

Itim is removed entirely.

### Seasonal palettes (full worlds, not accent swaps)
| Season | Background | Ink (text) | Accent | Mood | Particles |
|---|---|---|---|---|---|
| Summer | `#0E1A12` deep botanical green | warm cream `#F3F1E8` | leaf green `#8FE388` | night garden | drifting leaves |
| Autumn | `#1A120C` dark coffee | parchment `#F4EBDD` | ember orange `#FF9B45` | golden hour | falling leaves/embers |
| Winter | `#0C1220` ink navy | frost white `#EDF3FA` | ice blue `#9BC9FF` | first snow | snowflakes |
| Spring | `#170D18` deep plum | blossom white `#F7EFF5` | pink `#FF8FC7` | bloom at dusk | petals |
| **Monsoon** (hidden) | darker slate-teal | misty white | rain cyan | storm | rain streaks |

- Dark, rich bases everywhere. Bright slate boxes and `box-shadow: 0 0 10px` borders are gone.
- Subtle film grain overlay + soft vignette, site-wide.
- Season auto-selected by current month (existing logic kept), manually switchable.

---

## 3. Page Structure (in order)

### 3.1 Hero
- Massive `VISHAL KUMAR` (Fraunces), role line "Full-Stack Developer · MERN", one-line value prop.
- "Open to work" status pill.
- **Terrarium** (Three.js, §5.1) beside/overlapping the name for depth.
- Season switcher top-right (radial menu).
- GitHub / LeetCode / Résumé links visible without scrolling.
- Scroll cue at bottom.

### 3.2 Featured Projects ⭐ (the star — directly after hero)
Each project is a full case-study card:
- **Screenshot first** — large, clean browser frame, visible immediately (no hover required).
- **Problem → Solution → Impact** three-beat narrative.
- **Architecture diagram** — small clean system diagram per project:
  - CB Football: Next.js ↔ MongoDB ↔ Vercel Cron (live match sync)
  - File Transfer: React ↔ Node/Socket.io rooms ↔ peer devices
- Tech tags, role, **LIVE ↗** + GitHub links.
- Giant index numbers (01 / 02). Layout scales to future projects.
- Content gap: real impact metrics preferred over placeholders (users, prediction volume, transfer speeds).

### 3.3 Experience Timeline
- Clean vertical line (subtle season-tinted stroke — the "vine", understated).
- Necxis (Full-stack developer) & Veritech (SE Intern), each with **2–3 concrete highlight bullets** (what was built/shipped, team size, stack) — not one vague sentence.
- Duration dates.

### 3.4 Greenhouse Skills (special interaction #3)
- Full-width SVG plant that **grows as you scroll** (scrubbed): stem draws upward → leaves unfurl one-by-one → each leaf's skill label fades in with thin connector line.
- Skills: Next.js, React, Node.js, MongoDB, Tailwind, Socket.io, Git/GitHub, REST API, Java core, C++, JavaScript.
- No extra effects around it — section is otherwise calm.

### 3.5 GitHub / LeetCode Garden (the data section)
- **Contribution garden:** real GitHub contribution graph rendered as garden beds — cell intensity = plant growth stage, tinted by season. Theme-relevant *and* hard data.
- Real GitHub stats via API for `I-Vishal-Kumar`: repos, stars, total contributions.
- LeetCode stats via public API: solved count, language breakdown. *(Username TBD — placeholder in Figma.)*
- Education/credentials compact row: B.Tech CGPA 7.73 (Bhagwati Institute, Ghaziabad), Sr. Secondary 82.3% & Secondary 76.8% (D.A.V., Jharkhand), LeetCode 44/100.

### 3.6 Contact
- "Let's build something."
- Email + GitHub + **résumé download** — one calm magnetic button (the only magnetic element on the page).

### 3.7 Footer
- Slim: name, season note, command-palette hint (`⌘K`).

### Persistent UI
- Slim left-edge progress rail: chapter dots + thin stem line that grows with scroll progress.
- Season switcher fixed top-right.

---

## 4. Animation Inventory (budgeted)

### Tier 1 — the 3 special interactions (full effort)
| # | Animation | Spec |
|---|---|---|
| A1 | **Hero Terrarium** | Glass sphere, seasonal micro-world, slow idle rotation, tilts toward cursor (eased, max ~10°), contents swap on season change |
| A2 | **Season switch** | Shader dissolve: old particles blow off-screen, new palette floods through organic noise mask (~1.2s), Terrarium contents morph mid-transition. Same engine powers the timelapse easter egg |
| A3 | **Greenhouse growth** | ScrollTrigger-scrubbed: stem `stroke-dashoffset` draw → per-leaf scale/unfurl from node → label + connector fade. Fully reversible on scroll-up |

### Tier 2 — quiet and uniform (everything else)
| # | Animation | Spec |
|---|---|---|
| B1 | Lenis smooth scroll | Default easing, no extreme inertia |
| B2 | Shared entrance pattern | Fade-up + 16px rise, ~60ms stagger, once per section. **No per-section custom choreography** |
| B3 | GPU particle atmosphere | ONE particle type per season, low density, slow drift only. No cursor-wind, no scroll-gusts |
| B4 | Count-ups | GitHub/LeetCode stats, CGPA/percentages, experience dates — count up once when in view |
| B5 | Link underline sweep | Left→right on hover, exits right. The ONLY link hover effect |
| B6 | Button hover | Gentle scale/brightness. Magnetic effect on résumé button ONLY |
| B7 | Progress rail | Stem line height = scroll %, active chapter dot gently blooms |
| B8 | Page load | Simple fade-in (no seed-loader theatrics) |

### Accessibility
- `prefers-reduced-motion`: all Tier 1/2 degrade to static layout with simple fades; Terrarium renders a static frame; particles off.

### Explicitly CUT (do not re-add)
Seed loader, screenshot distortion shaders, fog/light shafts, magnetic-everything, footer marquee, leaf-burst on résumé click, scroll-velocity effects, cursor VIEW/DRAG morphing, draggable skill chips, per-section custom entrances.

---

## 5. Three.js Layer

One shared `<canvas>`, used surgically. Lib: `three` + `@react-three/fiber` + `@react-three/drei`.

| Keep | Spec |
|---|---|
| **5.1 Terrarium** | Low-poly micro-world in glass sphere (transmission material): soil island + procedural plant. Seasonal variants: green sapling / amber falling leaves / snow-dusted twig / pink blossoms / rain + tiny umbrella (Monsoon) |
| **5.2 GPU particles** | Instanced, hundreds max, 3 depth layers (in front of and behind content), distance blur. Subtle |
| **5.3 Season transition** | Noise-mask shader dissolve synced with palette swap (§4 A2) |

**Removed:** screenshot distortion shaders, volumetric fog.

### Performance guardrails
- Single shared canvas; scenes paused via `IntersectionObserver` when off-screen.
- Instanced meshes; zero per-frame allocations; DPR capped at 2.
- Full 2D fallback for weak GPUs / `prefers-reduced-motion`.
- Target: 60fps on mid-range laptops; Lighthouse performance ≥ 85.

---

## 6. Easter Eggs

| Egg | Trigger | Behavior |
|---|---|---|
| **Monsoon — the 5th season** | Konami code `↑↑↓↓←→←→BA` | Unlocks hidden rain theme: rain shader, thunder ambience (muted by default), terrarium gets rain + tiny umbrella. Toast: *"You found the lost season."* Persisted in localStorage |
| **Console message** | Open DevTools | Styled ASCII garden + clean recruiter-friendly note: *"Inspecting the soil? 🌱 The source is on GitHub — or email me and let's grow something."* |
| **Command palette** | `⌘K` / `Ctrl+K` | Navigate sections, switch season, copy email, download résumé. Doubles as a real feature — engineer-coded |
| **Season timelapse** | Press-and-hold season switcher ~1.5s | Full site cycles all seasons in ~3s continuous morph, lands back on current |
| **Ladybug** | Once per visit, random section | Tiny ladybug walks across the screen. Catch with cursor → wings out, flies off, tiny *"+1 luck"*. Ignored → just leaves |
| **Snail** | Idle 60s | Snail slowly crosses bottom of screen. Click → speech bubble: *"Slow and steady ships features."* |

**Removed:** click-the-plant achievements (nothing game-like beyond the above).

---

## 7. Tech Stack

| Concern | Choice | Status |
|---|---|---|
| Framework | Next.js (existing) | keep |
| Smooth scroll | Lenis | add |
| Scroll choreography | GSAP + ScrollTrigger + MotionPath | already in deps |
| Micro-states | Motion (`motion/react`, formerly framer-motion) | added |
| Text reveals | SplitType | add |
| 3D | three + @react-three/fiber + @react-three/drei | add (~150kb gz, tree-shaken) |
| Data | GitHub REST/GraphQL API, LeetCode public API | add (ISR/cached) |
| Fonts | next/font: Fraunces, Inter, Caveat | swap Itim → Fraunces/Inter |

---

## 8. Deliverables & Order

1. **Figma file** (this spec, visualized): 7 section frames art-directed in Summer + style-guide frame (type scale, 5 palettes, components) + architecture-diagram pattern + motion-spec annotations on the 3 special interactions. → user sign-off
2. **Code implementation** of desktop `Page1` per this spec. Mobile untouched.

### Open content gaps (placeholders until provided)
- [ ] Real impact metrics for CB Football & File Transfer
- [ ] LeetCode username
- [ ] Experience highlight bullets (2–3 per role) — will draft from existing descriptions for review
