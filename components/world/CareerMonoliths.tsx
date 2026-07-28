"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, CanvasTexture, SRGBColorSpace } from "three";
import { ZONES } from "@/lib/world/zones";

/**
 * CAREER MONOLITHS — the Experience court, in the world. Three engraved stones,
 * one per role, that RISE out of the ground as you drive up (Bruno's career-stone
 * trick) and sink when you leave. Reads chronologically left→right. Facts are the
 * LinkedIn-reconciled timeline (Necxis 1yr / Jai Infoway / IntelliBooks). The DOM
 * panel remains the optional deep-dive.
 */

interface Role {
  company: string;
  title: string;
  period: string;
  accent: string;
}
// chronological, left → right
const CAREER: Role[] = [
  { company: "Necxis", title: "Full-Stack Dev · MERN Intern", period: "Jul 2024 – Jul 2025", accent: "#f2b34a" },
  { company: "Jai Infoway", title: "Software Engineer", period: "Sep 2025 – Present", accent: "#7cb24a" },
  { company: "IntelliBooks LLC", title: "Software Engineer", period: "Jun 2026 – Present", accent: "#6aa8e2" },
];

function makeRoleTexture(r: Role): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  // warm parchment plaque (matches the milestone + toolkit boards)
  ctx.fillStyle = "#efe7d2";
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = "rgba(90,70,50,0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);
  // accent bar
  ctx.fillStyle = r.accent;
  ctx.fillRect(40, 70, 120, 8);
  ctx.textAlign = "center";
  ctx.fillStyle = "#3a3126";
  ctx.font = "800 60px system-ui, sans-serif";
  let size = 60;
  while (ctx.measureText(r.company).width > 430 && size > 30) {
    size -= 3;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
  }
  ctx.fillText(r.company, 256, 170);
  ctx.fillStyle = "#57493a";
  ctx.font = "600 34px system-ui, sans-serif";
  let ts = 34;
  while (ctx.measureText(r.title).width > 450 && ts > 20) {
    ts -= 2;
    ctx.font = `600 ${ts}px system-ui, sans-serif`;
  }
  ctx.fillText(r.title, 256, 232);
  ctx.fillStyle = "#8a7a5e";
  ctx.font = "700 30px system-ui, sans-serif";
  ctx.fillText(r.period, 256, 300);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SUNK = -2.6; // y offset when hidden underground
const ACTIVATE_R = 17; // kart within → monoliths rise

export default function CareerMonoliths({ posRef }: { posRef: RefObject<[number, number]> }) {
  const zone = ZONES.find((z) => z.id === "experience")!;
  // Sit a few units toward the plaza approach (forward of the court tree) so the
  // stones aren't hidden behind it.
  const len = Math.hypot(zone.pos[0], zone.pos[1]) || 1;
  const cx = zone.pos[0] - (zone.pos[0] / len) * 3.5;
  const cz = zone.pos[1] - (zone.pos[1] / len) * 3.5;
  const yaw = Math.atan2(-cx, -cz); // face the +Z engraved side toward the plaza approach
  const refs = useRef<(Group | null)[]>([]);
  const rise = useRef<number[]>(CAREER.map(() => 0)); // 0 sunk → 1 up

  const items = useMemo(
    () =>
      CAREER.map((r, i) => {
        const x = (i - (CAREER.length - 1) / 2) * 2.9;
        return { r, x, turn: -x * 0.07, tex: makeRoleTexture(r) }; // fresh per mount; gentle inward arc
      }),
    [],
  );
  useEffect(() => () => items.forEach((it) => it.tex.dispose()), [items]);

  useFrame((_, dt) => {
    const [kx, kz] = posRef.current;
    const near = (kx - cx) ** 2 + (kz - cz) ** 2 < ACTIVATE_R * ACTIVATE_R;
    const k = 1 - Math.exp(-3 * dt);
    for (let i = 0; i < items.length; i++) {
      // stagger: nearer stones (by index) lead slightly
      const target = near ? 1 : 0;
      rise.current[i] += (target - rise.current[i]) * k;
      const g = refs.current[i];
      if (g) g.position.y = SUNK * (1 - rise.current[i]);
    }
  });

  return (
    <group position={[cx, 0, cz]} rotation={[0, yaw, 0]}>
      {items.map(({ r, x, turn, tex }, i) => (
        <group key={i} position={[x, 0, 0]} rotation={[0, turn, 0]}>
          {/* only what's above ground shows (the group slides up from SUNK) */}
          <group ref={(el) => { refs.current[i] = el; }} position={[0, SUNK, 0]}>
            {/* stone slab */}
            <mesh position={[0, 1.35, 0]}>
              <boxGeometry args={[1.7, 2.7, 0.5]} />
              <meshStandardMaterial color="#8d867c" roughness={1} flatShading />
            </mesh>
            {/* engraved plaque — BOTH faces so it reads from either side.
                Kept 0.05u clear of the slab: near-coplanar faces z-fight (shimmer). */}
            <mesh position={[0, 1.55, 0.3]}>
              <planeGeometry args={[1.5, 1.15]} />
              <meshStandardMaterial map={tex} roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.55, -0.3]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.5, 1.15]} />
              <meshStandardMaterial map={tex} roughness={0.9} />
            </mesh>
            {/* accent glow dot on top */}
            <mesh position={[0, 2.85, 0]}>
              <icosahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color={r.accent} emissive={r.accent} emissiveIntensity={3} toneMapped={false} flatShading />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
