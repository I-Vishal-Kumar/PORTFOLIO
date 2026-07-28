# Journey Content — intel for the resume-style easter egg

*Gathered 2026-07-02 for the planned `/explore` easter egg: a hidden "career journey"
experience through the 3D garden. This is a content/intel doc only — no build plan yet.*

---

## 0. Source status

| Source | Status |
|---|---|
| `public/resume.pdf` (repo) | ✅ Read directly — full content below |
| `https://vishal2002.vercel.app/resume.pdf` | ✅ Fetched — **identical** to the repo copy |
| `https://www.linkedin.com/in/vishal-kumar-slfkfjd/` | ❌ **Could not fetch** — LinkedIn returned HTTP 999 (its standard bot-block response to unauthenticated fetches); no MCP LinkedIn connector is available in this session. **None of the content below comes from LinkedIn** — if your LinkedIn has anything beyond the resume (headline/about copy, recommendations, endorsements, additional projects, certifications, a profile photo), I don't have it. Options: paste the relevant sections as text, export your LinkedIn profile as PDF and drop it next to `resume.pdf`, or authorize a LinkedIn-capable connector. |

---

## 1. Resume — verbatim content

**Vishal Kumar**
`vishal2983kumar@gmail.com` · `+91 9162871357` · Portfolio.com · `github.com/I-Vishal-Kumar`

### Education
**B.Tech C.S.E**, Bhagwati Institute of Technology and Science — Ghaziabad, Uttar Pradesh
Jun 2020 – Jul 2024
- CGPA 7.73
- Coursework: Operating Systems, Computer Networks, Software Engineering, Computer Architecture

### Experience
**Full Stack Developer (Intern), Necxis** — New Delhi, India · Jul 2024 – Dec 2024
- Developed web applications using the MERN stack, focused on Next.js, sockets, and gRPC.
- Implemented numerous features: Reward distribution, Push notification, User management system.
- Created an admin panel to manage users and their activities.
- Fixed more than 50 bugs and contributed over 100 commits.

**Open Source** — May 2024 – Present
- Successfully completed Hacktoberfest 2024.
- Helped over 20 people and made 190 contributions in 2024.
- Collaborated with maintainers to ensure high-quality contributions adhering to project guidelines.

### Technical Skills (as listed on resume)
React.js · Next.js · Material UI · Tailwind CSS · Redux-toolkit
Node.js · Socket.io · gRPC · SQL · MongoDB
TypeScript · Docker · Kubernetes · Git/GitHub · Jira

### Projects
**CB-football** — Feb 2024 · GitHub · Live
Stack: Next.js, Tailwind CSS, Vercel Cron, GSAP, Server Actions
> Created a football betting website with real-time updates and variable score percentages.
- Live updates on match scores and player performances (API: api-sports.io).
- Utilized parallel processing and server actions for bet settlement, decreasing processing time by 60%.

**File Transfer** — Feb 2024 · GitHub · Live
Stack: Next.js, Tailwind CSS, Cron Job, GSAP, Server Actions
> Built a seamless, secure solution for transferring files between two or more devices.
- Abolished the need for physical cables/complex setup by utilizing peer.js.
- Guaranteed file transfers up to 2 GB across Windows, macOS, and Android with cross-platform compatibility.

---

## 2. Cross-reference against the existing site content (`lib/*.ts`)

The scroll portfolio already has draft content in `lib/experience.ts`, `lib/projects.ts`,
`lib/skills.ts`, `lib/stats.ts`. Comparing against the resume:

### Matches (resume confirms/upgrades what's already there)
- **Necxis** role, dates (Jul–Dec 2024), and stack all match `lib/experience.ts`.
  The resume's bullets are **more specific and better** than the current `[draft]`
  placeholders — replace them:
  - "Developed web applications using the MERN stack, focused on Next.js, sockets, and gRPC."
  - "Implemented Reward distribution, Push notification, User management system features."
  - "Created an admin panel to manage users and their activities."
  - "Fixed 50+ bugs and contributed 100+ commits."
  - Tech should gain **Socket.io, gRPC** (currently just Next.js/Node.js/MongoDB/Tailwind).
- **GitHub username** `I-Vishal-Kumar` matches `lib/stats.ts` exactly.
- **CB Football** and **File Transfer** projects match `lib/projects.ts` in name/stack/concept,
  but the resume has real, usable copy the site is currently missing:
  - CB Football impact: **"decreased bet-settlement processing time by 60% via parallel
    processing and server actions"** — this directly replaces the `[TODO: real metrics]`
    placeholder in `lib/projects.ts`.
  - CB Football uses the **api-sports.io** API for live scores — not currently mentioned on
    the site.
  - File Transfer: uses **peer.js** (not Socket.io as currently stated in `lib/projects.ts`
    tech list — **discrepancy, resume is likely more accurate/recent**), and has a concrete
    capability claim: **guaranteed transfers up to 2 GB, cross-platform (Windows/macOS/Android)**.
  - Both projects are dated **Feb 2024** — the site currently just says "2024".

### Gaps — on the resume but NOT yet on the site
- **Open Source / Hacktoberfest 2024** section is completely new — nothing like it exists
  anywhere in `lib/*.ts`. This is good "journey" material (breadth/community angle):
  "Helped 20+ people, 190 contributions in 2024, collaborated with maintainers."
- **Education coursework** (OS, Computer Networks, Software Engineering, Computer Architecture)
  isn't in `lib/stats.ts` `EDUCATION` (which only has CGPA/percentages, no coursework).
- Resume skill list adds **Material UI, Redux-toolkit, gRPC, SQL, Jira** — none of which are
  in `lib/skills.ts` currently.
- Resume **email** (`vishal2983kumar@gmail.com`) and **phone** aren't referenced anywhere I've
  seen in the codebase yet (worth checking the Contact zone content / `ZonePanel.tsx`).

### Discrepancies / things the site currently has that the resume DOESN'T mention
- **Veritech / Software Engineer Intern (Jan–Feb 2023)** is in `lib/experience.ts` but does
  **not** appear on this resume at all. Either it was cut from the resume deliberately (short
  1-month stint, maybe superseded by Necxis) or the resume is out of date. **Flag for you to
  confirm** — should Veritech stay in the journey, or was it dropped intentionally?
- `lib/skills.ts` has **AWS, S3, GCP, LangChain, Vibe Coding, C++** — none confirmed by the
  resume. These may be true but unverified by this source (possibly from an earlier resume
  version, or personal knowledge not on the CV). Not necessarily wrong — just unconfirmed here.
- `lib/stats.ts` LeetCode/GitHub numbers are explicitly marked `STATS_ARE_MOCK = true` — the
  resume has no LeetCode data at all, so this still needs a real source (a LeetCode handle from
  you, or from LinkedIn if it's listed there).

---

## 3. The story shape (raw material for a "journey")

Read as a timeline, the resume already has a natural three-beat arc that a chronological
easter-egg path could follow:

1. **Education (2020–2024)** — B.Tech CSE at Bhagwati Institute, Ghaziabad. Foundations: OS,
   Networks, Software Engineering, Architecture.
2. **First real-world work (Necxis, Jul–Dec 2024)** — MERN/Next.js/sockets/gRPC, shipped
   features (rewards, push notifications, user management, an admin panel), 50+ bugs fixed,
   100+ commits. *(Veritech Jan–Feb 2023 sits chronologically earlier if kept — see the
   discrepancy flag above.)*
3. **Parallel/ongoing: building + giving back** — the two solo projects (CB Football,
   File Transfer, both Feb 2024) and open-source contribution (Hacktoberfest 2024, helping 20+
   people, 190 contributions, May 2024–present). This is the "still growing" thread — good for
   an ongoing/present-tense beat rather than an ending.

That gives a clean sequence: **learn → first job → build & give back** — which maps naturally
onto a driving path through the garden (e.g., a beacon or hidden trail per beat) if that's the
direction the easter egg takes.

---

## 4. Open items before building anything

- **LinkedIn content is still missing.** If it has different/better copy (a headline, an
  "About" paragraph, recommendations, extra projects, certifications), I need it pasted in,
  exported, or connector-authorized — I won't fabricate it.
- **Veritech**: keep in the journey or drop, given it's absent from the current resume?
- **LeetCode handle**: still unconfirmed, needed to de-mock `lib/stats.ts`.
- Real GitHub stats (repos/stars/followers/contributions) are still mock — could be pulled
  live from the public GitHub API for `I-Vishal-Kumar` once you're ready.
- No confirmation yet on what shape the "easter egg" should take (hidden path, secret beacon,
  a driving sequence that unlocks a timeline, etc.) — that's a design decision for the next
  conversation, once you've reviewed this content and filled the gaps above.
