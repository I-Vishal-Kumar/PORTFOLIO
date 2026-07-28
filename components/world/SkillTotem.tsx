"use client";

import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { SKILLS } from "@/lib/skills";
import { ZONES } from "@/lib/world/zones";

/**
 * THE TOOLKIT BOARD — the Skills court, done Bruno's way: ONE physical garden
 * notice board with the whole toolkit composed into ONE canvas texture (tidy
 * grid of icon/monogram + name), instead of the old floating billboard sprites.
 * PNG icons are drawn into the canvas as they load; skills without an icon get
 * a coloured monogram chip so the grid stays uniform. Zero DOM, zero clutter.
 */

const COLS = 4;
const CW = 1280;
const CELL_H = 112;
const PAD = 46;
const HEADER = 132;
const MONO_COLORS = ["#7cb24a", "#6aa8e2", "#f2b34a", "#b07cd0", "#ef8a4a", "#ff8fc7"];

function makeBoardTexture(): { tex: CanvasTexture; dispose: () => void } {
  const rows = Math.ceil(SKILLS.length / COLS);
  const ch = HEADER + rows * CELL_H + PAD;
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = ch;
  const ctx = c.getContext("2d")!;

  // warm parchment garden-sign (matches the milestone boards)
  ctx.fillStyle = "#efe7d2";
  ctx.fillRect(0, 0, CW, ch);
  ctx.strokeStyle = "rgba(90,70,50,0.35)";
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, CW - 36, ch - 36);

  // header
  ctx.fillStyle = "#7cb24a";
  ctx.fillRect(PAD, 100, 170, 9);
  ctx.fillStyle = "#3a3126";
  ctx.font = "800 72px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("The Toolkit", PAD, 86);
  ctx.font = "600 34px system-ui, sans-serif";
  ctx.fillStyle = "#8a7a5e";
  ctx.textAlign = "right";
  ctx.fillText("things I build with", CW - PAD, 86);

  const cellW = (CW - PAD * 2) / COLS;
  const drawCell = (i: number, icon?: HTMLImageElement) => {
    const col = i % COLS;
    const row = (i / COLS) | 0;
    const x = PAD + col * cellW;
    const y = HEADER + row * CELL_H;
    const s = SKILLS[i];
    // icon or monogram chip
    const IC = 76;
    if (icon) {
      ctx.drawImage(icon, x + 8, y + (CELL_H - IC) / 2 - 6, IC, IC);
    } else {
      const cx0 = x + 8;
      const cy0 = y + (CELL_H - IC) / 2 - 6;
      ctx.fillStyle = MONO_COLORS[i % MONO_COLORS.length];
      ctx.beginPath();
      ctx.roundRect(cx0, cy0, IC, IC, 18);
      ctx.fill();
      ctx.fillStyle = "#f4efe2";
      ctx.font = "800 44px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.name[0].toUpperCase(), cx0 + IC / 2, cy0 + IC / 2 + 2);
    }
    // name
    ctx.fillStyle = "#3a3126";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let fs = 34;
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    while (ctx.measureText(s.name).width > cellW - IC - 40 && fs > 20) {
      fs -= 2;
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
    }
    ctx.fillText(s.name, x + 8 + IC + 18, y + CELL_H / 2 - 6);
  };

  // first pass: everything as monogram/text (instantly visible)
  for (let i = 0; i < SKILLS.length; i++) drawCell(i);

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;

  // second pass: draw PNG icons as they load (SVGs stay as monograms)
  let disposed = false;
  SKILLS.forEach((s, i) => {
    if (!s.icon || !s.icon.endsWith(".png")) return;
    const img = new Image();
    img.onload = () => {
      if (disposed) return;
      // clear the monogram area then draw the real icon
      const col = i % COLS;
      const row = (i / COLS) | 0;
      const x = PAD + col * cellW + 8;
      const y = HEADER + row * CELL_H + (CELL_H - 76) / 2 - 6;
      ctx.fillStyle = "#efe7d2";
      ctx.fillRect(x - 2, y - 2, 80, 80);
      drawCell(i, img);
      tex.needsUpdate = true;
    };
    img.src = s.icon;
  });

  return { tex, dispose: () => { disposed = true; tex.dispose(); } };
}

const TILT = -0.12; // board leans back toward the high camera

export default function SkillTotem() {
  const zone = ZONES.find((z) => z.id === "skills")!;
  // Sit toward the plaza approach, CLEAR of the court's beacon post (same move
  // as the career monoliths) — never share coordinates with another prop.
  const len = Math.hypot(zone.pos[0], zone.pos[1]) || 1;
  const cx = zone.pos[0] - (zone.pos[0] / len) * 5;
  const cz = zone.pos[1] - (zone.pos[1] / len) * 5;
  const yaw = Math.atan2(-cx, -cz); // face the plaza approach
  const board = useMemo(() => makeBoardTexture(), []);
  useEffect(() => () => board.dispose(), [board]);

  // board proportions follow the canvas aspect
  const rows = Math.ceil(SKILLS.length / COLS);
  const aspect = (HEADER + rows * CELL_H + PAD) / CW;
  const W = 4.2;
  const H = W * aspect;
  const boardY = 1.55; // board centre height — posts show beneath, nothing crosses it

  return (
    <group position={[cx, 0, cz]} rotation={[0, yaw, 0]}>
      {/* ground blob */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[2.6, 24]} />
        <meshBasicMaterial color="#2b2416" transparent opacity={0.2} depthWrite={false} />
      </mesh>
      {/* stone plinth (milestone-board family) */}
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[W * 0.7, 0.28, 1.0]} />
        <meshStandardMaterial color="#8d867c" flatShading roughness={1} />
      </mesh>
      {/* twin posts behind the board */}
      {[-W / 2 + 0.35, W / 2 - 0.35].map((x) => (
        <mesh key={x} position={[x, 1.1, -0.16]}>
          <boxGeometry args={[0.14, 2.2, 0.14]} />
          <meshStandardMaterial color="#5a4632" flatShading roughness={1} />
        </mesh>
      ))}
      {/* wooden backing + the composed board */}
      <group position={[0, boardY, 0]} rotation={[TILT, 0, 0]}>
        <mesh position={[0, 0, -0.08]}>
          <boxGeometry args={[W + 0.24, H + 0.24, 0.08]} />
          <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
        </mesh>
        {/* clearly in front of the backing — coplanar faces z-fight (shimmer) */}
        <mesh position={[0, 0, 0.015]}>
          <planeGeometry args={[W, H]} />
          <meshStandardMaterial map={board.tex} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}
