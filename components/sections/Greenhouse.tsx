"use client";

import { useMemo, useRef } from "react";
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { SKILLS, type Skill } from "@/lib/skills";
import { generateTree, type TreeCluster } from "@/lib/treeGen";

interface FruitSpot {
  x: number;
  y: number;
  /** Outward direction (radians) — labels splay along this. */
  angle: number;
  /** Stalk root on the canopy edge (the fruit hangs from here). */
  sx: number;
  sy: number;
  outer: boolean;
}

/**
 * The Greenhouse — the skills tree, rebuilt as an ILLUSTRATION (v2).
 * Curved, tapered limb SHAPES are revealed along their own centrelines (stroke
 * pathLength inside a mask → scrub-reversible "growing"), then the canopy puffs
 * in as layered bubble clusters (shadow → mid → highlight, Ghibli-style), and
 * finally each outer tip bears a skill fruit. All colours ride the season accent
 * via color-mix, so the tree re-blooms with the theme.
 */

const BARK = ["#6a4a31", "#7a573b", "#8a6746", "#96714e"]; // per tier
const SOIL_Y = 1330;

// canopy layer colours — tinted by the live season accent
const C_SHADOW = "color-mix(in srgb, var(--accent) 30%, #17301a)";
const C_MID = "color-mix(in srgb, var(--accent) 52%, #2c5426)";
const C_LIGHT = "color-mix(in srgb, var(--accent) 68%, #eef6da)";

export default function Greenhouse() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  const tree = useMemo(() => generateTree(), []);

  // One sprout window per tier (trunk → twigs) across the first ~42% of scroll.
  const span = 0.42 / (tree.maxLevel + 1);
  const tier0 = useTransform(scrollYProgress, [0 * span, 1 * span], [0, 1]);
  const tier1 = useTransform(scrollYProgress, [1 * span, 2 * span], [0, 1]);
  const tier2 = useTransform(scrollYProgress, [2 * span, 3 * span], [0, 1]);
  const tier3 = useTransform(scrollYProgress, [3 * span, 4 * span], [0, 1]);
  const tierDraw = [tier0, tier1, tier2, tier3];

  // Fruit placement: a TWO-RING staggered necklace along the canopy silhouette.
  // Alternating fruits sit on the silhouette / ~60px further out on a visible
  // stalk — adjacent labels never share a ring, so nothing can collide even
  // across the crowded crown. Sweep is wide (215° → −35°) so the sides carry
  // their share.
  const fruitSpots = useMemo(() => {
    const cls = tree.clusters;
    let cx = 0;
    let cy = 0;
    for (const c of cls) {
      cx += c.x;
      cy += c.y;
    }
    cx /= cls.length;
    cy /= cls.length;
    const n = SKILLS.length;
    const spots: FruitSpot[] = [];
    for (let i = 0; i < n; i++) {
      const a = ((215 - (250 / (n - 1)) * i) * Math.PI) / 180;
      const ux = Math.cos(a);
      const uy = -Math.sin(a); // svg y-down
      // silhouette reach in this direction = farthest cluster edge
      let reach = 0;
      for (const c of cls) {
        const proj = (c.x - cx) * ux + (c.y - cy) * uy;
        reach = Math.max(reach, proj + c.r * 1.08);
      }
      const outer = i % 2 === 1;
      const off = outer ? 62 : 4;
      spots.push({
        x: cx + ux * (reach + off),
        y: cy + uy * (reach + off),
        angle: Math.atan2(uy, ux),
        sx: cx + ux * (reach - 14), // stalk root, tucked into the foliage
        sy: cy + uy * (reach - 14),
        outer,
      });
    }
    return spots;
  }, [tree]);

  return (
    <section
      id="skills"
      ref={sectionRef}
      className="relative h-[440vh]"
      aria-label="Skills — the greenhouse"
    >
      <div className="sticky top-0 flex h-screen flex-col items-center justify-start overflow-hidden">
        <div className="pointer-events-none absolute top-6 left-1/2 z-10 -translate-x-1/2 text-center">
          <p className="font-hand text-xl text-accent">what I grow with</p>
          <h2 className="mt-0.5 font-display text-4xl font-semibold tracking-tight md:text-5xl">
            The Greenhouse
          </h2>
        </div>

        <svg
          viewBox="-100 320 1200 1110"
          className="mt-[9vh] h-auto max-h-[84vh] w-auto max-w-[94vw]"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
        >
          {/* Ground: soft mound + accent moss + grass tufts */}
          <ellipse cx={500} cy={SOIL_Y} rx={230} ry={26} className="fill-surface" />
          <ellipse cx={500} cy={SOIL_Y - 5} rx={158} ry={14} className="fill-accent" fillOpacity={0.1} />
          {[-170, -120, -60, 70, 125, 175].map((dx, i) => (
            <path
              key={i}
              d={`M ${500 + dx} ${SOIL_Y - 2} q ${i % 2 ? 5 : -5} -20 ${i % 2 ? 12 : -10} -26 M ${500 + dx} ${SOIL_Y - 2} q ${i % 2 ? -4 : 4} -16 ${i % 2 ? -9 : 9} -20`}
              stroke={C_MID}
              strokeWidth={4}
              strokeLinecap="round"
            />
          ))}

          {/* Limbs — tapered filled shapes SPROUTING from their base per tier
              (scale-from-base: robust + scrub-reversible, no mask tricks) */}
          {tree.branches.map((b, i) => (
            <g key={i} transform={`translate(${b.bx} ${b.by})`}>
              <motion.g style={{ scale: tierDraw[b.level] }}>
                <path d={b.d} transform={`translate(${-b.bx} ${-b.by})`} fill={BARK[b.level] ?? BARK[3]} />
              </motion.g>
            </g>
          ))}

          {/* Canopy — bubble clusters, staggered in after the limbs */}
          {tree.clusters.map((cl, i) => (
            <Cluster
              key={i}
              cl={cl}
              progress={scrollYProgress}
              range={[0.4 + i * 0.016, 0.4 + i * 0.016 + 0.09]}
            />
          ))}

          {/* Skill fruit — evenly strung along the canopy silhouette */}
          {fruitSpots.map((tip, i) => {
            const skill = SKILLS[i];
            if (!skill) return null;
            const start = 0.58 + (i / SKILLS.length) * 0.34;
            return (
              <Fruit
                key={skill.name}
                tip={tip}
                skill={skill}
                progress={scrollYProgress}
                range={[start, start + 0.05]}
              />
            );
          })}
        </svg>

        <p className="absolute bottom-10 text-xs uppercase tracking-[0.25em] text-ink-muted">
          {SKILLS.length} technologies · keep scrolling
        </p>
      </div>
    </section>
  );
}

/** One canopy cluster: shadow blob → mid blob → highlight bubbles. */
function Cluster({
  cl,
  progress,
  range,
}: {
  cl: TreeCluster;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const scale = useTransform(progress, range, [0, 1]);
  const opacity = useTransform(progress, [range[0], range[0] + 0.03], [0, 1]);
  const { r, j } = cl;
  return (
    <g transform={`translate(${cl.x} ${cl.y})`}>
      <motion.g style={{ scale, opacity }}>
        {/* shadow layer (sits low) */}
        <circle cx={0} cy={r * 0.16} r={r * 0.98} fill={C_SHADOW} />
        <circle cx={-r * (0.5 + j[0] * 0.14)} cy={r * 0.22} r={r * 0.7} fill={C_SHADOW} />
        <circle cx={r * 0.56} cy={r * 0.2} r={r * 0.72} fill={C_SHADOW} />
        {/* mid layer */}
        <circle cx={0} cy={0} r={r * 0.9} fill={C_MID} />
        <circle cx={-r * 0.54} cy={r * 0.06} r={r * 0.64} fill={C_MID} />
        <circle cx={r * 0.52} cy={r * 0.04} r={r * 0.66} fill={C_MID} />
        <circle cx={(j[1] - 0.5) * r * 0.3} cy={-r * 0.4} r={r * 0.62} fill={C_MID} />
        {/* highlight bubbles (top-left sun) */}
        <circle cx={-r * 0.3} cy={-r * 0.46} r={r * 0.4} fill={C_LIGHT} fillOpacity={0.9} />
        <circle cx={r * (0.16 + j[2] * 0.1)} cy={-r * 0.54} r={r * 0.32} fill={C_LIGHT} fillOpacity={0.8} />
        <circle cx={r * 0.52} cy={-r * 0.22} r={r * 0.22} fill={C_LIGHT} fillOpacity={0.7} />
      </motion.g>
    </g>
  );
}

function Fruit({
  tip,
  skill,
  progress,
  range,
}: {
  tip: FruitSpot;
  skill: Skill;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const [s, e] = range;
  const opacity = useTransform(progress, [s, e], [0, 1]);
  const scale = useTransform(progress, [s, e], [0.1, 1]);

  const ux = Math.cos(tip.angle);
  const uy = Math.sin(tip.angle);
  const dist = 42;
  const labelX = tip.x + ux * dist;
  const labelY = tip.y + uy * dist + 7;
  const anchor = ux > 0.18 ? "start" : ux < -0.18 ? "end" : "middle";

  // Curved stalk from the canopy edge to the fruit (long for the outer ring —
  // the fruit visibly hangs on its stem).
  const mx = (tip.sx + tip.x) / 2 - uy * 9;
  const my = (tip.sy + tip.y) / 2 + ux * 9;

  return (
    <g>
      <motion.path
        d={`M ${tip.sx} ${tip.sy} Q ${mx} ${my} ${tip.x - ux * 20} ${tip.y - uy * 20}`}
        stroke="#6a4a31"
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
        style={{ opacity }}
      />
      <g transform={`translate(${tip.x} ${tip.y})`}>
        <motion.g style={{ scale, opacity }}>
          <circle r={23} className="fill-canvas" />
          <circle r={23} className="fill-accent" fillOpacity={0.14} />
          <circle r={23} className="stroke-accent" strokeWidth={2.5} fill="none" />
          {skill.icon ? (
            <image href={skill.icon} x={-12} y={-12} width={24} height={24} />
          ) : (
            <text
              textAnchor="middle"
              y={5.5}
              className="fill-ink font-sans"
              style={{ fontSize: 15, fontWeight: 600 }}
            >
              {skill.name.slice(0, 2)}
            </text>
          )}
        </motion.g>
      </g>
      <motion.text
        style={{ opacity, fontSize: 22, fontWeight: 500 }}
        x={labelX}
        y={labelY}
        textAnchor={anchor}
        className="fill-ink font-sans"
      >
        {skill.name}
      </motion.text>
    </g>
  );
}
