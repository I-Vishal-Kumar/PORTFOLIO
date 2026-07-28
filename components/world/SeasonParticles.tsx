"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Points, BufferGeometry, BufferAttribute, AdditiveBlending, NormalBlending, type Texture } from "three";
import { useSeason, SEASON_META } from "@/components/providers/SeasonProvider";
import { getSnowSprite, getRainSprite } from "./leafTexture";

/**
 * GLOBAL weather only — snow (winter) and rain (monsoon). These genuinely fall
 * from the sky everywhere, so a player-following field is correct.
 *
 * Petals (spring) and leaves (autumn) are NOT here — they shed from trees, so
 * they're emitted locally around the trees in GardenEnvironment. Summer has no
 * falling particles. This component renders nothing outside winter/monsoon.
 */

const AREA = 120;
const H = 45;

type Cfg = { count: number; color: string; size: number; speed: number; sway: number; opacity: number; additive: boolean; sprite: () => Texture };

const CFG: Record<string, Cfg> = {
  // soft round flakes / thin streaks — sprite textures, not square points
  snow: { count: 800, color: "#eaf2ff", size: 0.5, speed: 4, sway: 0.5, opacity: 0.9, additive: false, sprite: getSnowSprite },
  rain: { count: 1100, color: "#9fdde2", size: 0.5, speed: 22, sway: 0.1, opacity: 0.5, additive: true, sprite: getRainSprite },
};

export default function SeasonParticles() {
  const { season } = useSeason();
  const cfg = CFG[SEASON_META[season].particle] ?? null; // only snow/rain match
  const count = cfg?.count ?? 0;

  const ref = useRef<Points>(null);
  const phase = useRef(0);

  const { geom, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * AREA;
      positions[i * 3 + 1] = Math.random() * H;
      positions[i * 3 + 2] = (Math.random() - 0.5) * AREA;
      speeds[i] = 0.7 + Math.random() * 0.7;
    }
    const geom = new BufferGeometry();
    geom.setAttribute("position", new BufferAttribute(positions, 3));
    return { geom, speeds };
  }, [count]);
  useEffect(() => () => geom.dispose(), [geom]);

  useFrame((state, dt) => {
    const pts = ref.current;
    if (!pts || !cfg) return;
    const cam = state.camera.position;
    pts.position.set(cam.x, 0, cam.z);
    phase.current += dt;
    const attr = geom.getAttribute("position") as BufferAttribute;
    const arr = attr.array as Float32Array;
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < count; i++) {
      let y = arr[i * 3 + 1] - cfg.speed * speeds[i] * d;
      if (y < 0) {
        y += H;
        arr[i * 3] = (Math.random() - 0.5) * AREA;
        arr[i * 3 + 2] = (Math.random() - 0.5) * AREA;
      }
      arr[i * 3 + 1] = y;
      if (cfg.sway > 0) arr[i * 3] += Math.sin(phase.current * 1.5 + i) * cfg.sway * d;
    }
    attr.needsUpdate = true;
  });

  if (!cfg) return null;

  return (
    <points ref={ref} geometry={geom} frustumCulled={false}>
      <pointsMaterial
        map={cfg.sprite()}
        color={cfg.color}
        size={cfg.size}
        sizeAttenuation
        transparent
        opacity={cfg.opacity}
        depthWrite={false}
        blending={cfg.additive ? AdditiveBlending : NormalBlending}
      />
    </points>
  );
}
