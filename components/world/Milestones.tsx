"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace, Color } from "three";
import { MILESTONES, MILESTONE_RADIUS, type Milestone } from "@/lib/world/journey";

/**
 * MILESTONE TRAIL — the résumé journey, told IN the world (Bruno's way): each
 * marker is a stone plinth carrying a readable STORY BOARD (year · title · copy
 * composed into one canvas texture), tilted toward the high camera and facing
 * the ring road. No DOM popup — driving up and reading IS the experience; the
 * proximity sensor still collects (chime + HUD chip), and the board gains a ✓
 * stamp + brighter glow once found.
 */

const CW = 640;
const CH = 400;

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const probe = line ? `${line} ${w}` : w;
    if (ctx.measureText(probe).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = probe;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Warm parchment garden-sign style (shared across all boards) — dark ink on
// cream, accent used sparingly. Fewer words, bigger type = readable while driving.
function makeBoardTexture(m: Milestone, found: boolean): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#efe7d2"; // parchment
  ctx.fillRect(0, 0, CW, CH);
  ctx.strokeStyle = "rgba(90,70,50,0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, CW - 24, CH - 24);

  // number chip (✓ once found)
  const chip = 72;
  ctx.fillStyle = m.color;
  ctx.beginPath();
  ctx.roundRect(40, 40, chip, chip, 18);
  ctx.fill();
  ctx.fillStyle = "#2c2620";
  ctx.font = "800 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(found ? "✓" : String(m.n), 40 + chip / 2, 40 + chip / 2 + 2);

  // year + title (big, dark ink)
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#8a7a5e";
  ctx.font = "700 34px system-ui, sans-serif";
  ctx.fillText(m.year, 138, 74);
  ctx.fillStyle = "#3a3126";
  let ts = 52;
  ctx.font = `800 ${ts}px system-ui, sans-serif`;
  while (ctx.measureText(m.title).width > CW - 180 && ts > 32) {
    ts -= 2;
    ctx.font = `800 ${ts}px system-ui, sans-serif`;
  }
  ctx.fillText(m.title, 138, 78 + ts);

  // one-line story (wraps to 2 max)
  ctx.fillStyle = "#57493a";
  ctx.font = "600 33px system-ui, sans-serif";
  const lines = wrapText(ctx, m.copy, CW - 104).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, 52, 236 + i * 46));

  // accent baseline
  ctx.fillStyle = m.color;
  ctx.fillRect(52, CH - 52, 130, 8);

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const BOARD_W = 2.7;
const BOARD_H = BOARD_W * (CH / CW);
const TILT = -0.2; // lean back toward the high camera

export default function Milestones({
  posRef,
  onNear,
  found,
}: {
  posRef: RefObject<[number, number]>;
  onNear: (id: string | null) => void;
  found: Set<string>;
}) {
  const nearRef = useRef<string | null>(null);

  useFrame(() => {
    const [x, z] = posRef.current;
    let hit: string | null = null;
    for (const m of MILESTONES) {
      const dx = m.pos[0] - x;
      const dz = m.pos[1] - z;
      if (dx * dx + dz * dz < MILESTONE_RADIUS * MILESTONE_RADIUS) {
        hit = m.id;
        break;
      }
    }
    if (hit !== nearRef.current) {
      nearRef.current = hit;
      onNear(hit);
    }
  });

  // per-milestone board texture, re-rendered when its found-state flips
  const boards = useMemo(() => MILESTONES.map((m) => makeBoardTexture(m, found.has(m.id))), [found]);
  useEffect(() => () => boards.forEach((t) => t.dispose()), [boards]);

  // mini flower-ring offsets (computed once)
  const ring = useMemo(
    () => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * 0.95, Math.sin((i / 8) * Math.PI * 2) * 0.95] as [number, number]),
    [],
  );

  // the NEXT uncollected chapter gets the bright dot (guides the lap — S2 glow rule)
  const nextId = MILESTONES.find((m) => !found.has(m.id))?.id ?? null;

  return (
    <group>
      {MILESTONES.map((m, mi) => {
        const isFound = found.has(m.id);
        const isNext = m.id === nextId;
        const next = MILESTONES[(mi + 1) % MILESTONES.length];
        const yaw = Math.atan2(-m.pos[0], -m.pos[1]); // face the plaza/ring approach
        // fingerpost: world yaw toward the NEXT chapter, expressed inside this group
        const arrowYaw = Math.atan2(next.pos[0] - m.pos[0], next.pos[1] - m.pos[1]) - yaw;
        const dark = "#" + new Color(m.color).multiplyScalar(0.4).getHexString();
        return (
          <group key={m.id} position={[m.pos[0], 0, m.pos[1]]} rotation={[0, yaw, 0]}>
            {/* soft blob shadow */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} renderOrder={1}>
              <circleGeometry args={[1.5, 24]} />
              <meshBasicMaterial color="#2b2416" transparent opacity={0.22} depthWrite={false} />
            </mesh>
            {/* stone plinth */}
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.72, 0.82, 0.32, 8]} />
              <meshStandardMaterial color="#8d867c" flatShading roughness={1} />
            </mesh>
            {/* twin posts + the story board */}
            {[-BOARD_W / 2 + 0.22, BOARD_W / 2 - 0.22].map((x) => (
              <mesh key={x} position={[x, 0.85, -0.05]}>
                <boxGeometry args={[0.12, 1.4, 0.12]} />
                <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
              </mesh>
            ))}
            <group position={[0, 1.28, 0]} rotation={[TILT, 0, 0]}>
              <mesh position={[0, 0, -0.08]}>
                <boxGeometry args={[BOARD_W + 0.2, BOARD_H + 0.2, 0.08]} />
                <meshStandardMaterial color={dark} flatShading roughness={0.9} />
              </mesh>
              {/* clearly in front of the backing — coplanar faces z-fight (shimmer) */}
              <mesh position={[0, 0, 0.015]}>
                <planeGeometry args={[BOARD_W, BOARD_H]} />
                <meshStandardMaterial map={boards[mi]} roughness={0.9} />
              </mesh>
            </group>
            {/* colour dot: NEXT chapter burns bright, collected are calm, rest dim */}
            <mesh position={[0, 2.35, -0.28]}>
              <icosahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color={m.color} emissive={m.color} emissiveIntensity={isNext ? 4.5 : isFound ? 2 : 0.5} toneMapped={false} flatShading />
            </mesh>
            {/* fingerpost → next chapter (arrow plank + tip, tinted in next's colour) */}
            <group position={[0, 2.02, -0.28]} rotation={[0, arrowYaw, 0]}>
              <mesh position={[0, 0, 0.28]}>
                <boxGeometry args={[0.09, 0.16, 0.72]} />
                <meshStandardMaterial color={next.color} flatShading roughness={0.8} />
              </mesh>
              <mesh position={[0, 0, 0.74]} rotation={[Math.PI / 2, Math.PI / 4, 0]}>
                <coneGeometry args={[0.17, 0.28, 4]} />
                <meshStandardMaterial color={next.color} flatShading roughness={0.8} />
              </mesh>
            </group>
            {/* mini flower ring around the plinth */}
            {ring.map(([rx, rz], i) => (
              <mesh key={i} position={[rx, 0.12, rz]}>
                <icosahedronGeometry args={[0.07, 0]} />
                <meshStandardMaterial color={m.color} emissive={m.color} emissiveIntensity={isFound ? 1.2 : 0.4} flatShading roughness={0.7} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}
