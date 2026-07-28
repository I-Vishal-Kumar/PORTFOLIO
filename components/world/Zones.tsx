"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Color, SRGBColorSpace, type MeshStandardMaterial } from "three";
import { ZONES, ENTER_RADIUS } from "@/lib/world/zones";

/**
 * The discoverable district beacons. Each court gets a colour-coded beacon
 * (post + hanging banner + orb). STORY_PASS S2 glow discipline: the court name
 * is BAKED INTO the banner (canvas texture — no floating DOM pill), and only
 * the beacon NEAREST the kart burns bright; the rest idle dim so one thing at a
 * time asks for attention. A per-frame proximity sensor still reports the
 * nearest in-range zone for the HUD prompt/panel. Non-colliding.
 */

function bannerTexture(label: string, color: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 368;
  const ctx = c.getContext("2d")!;
  // banner cloth in the zone colour + darker frame
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 368);
  const darker = "#" + new Color(color).multiplyScalar(0.55).getHexString();
  ctx.strokeStyle = darker;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 354);
  // court name — dark ink, shrink to fit
  ctx.fillStyle = "#241f18";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fs = 44;
  ctx.font = `800 ${fs}px system-ui, sans-serif`;
  while (ctx.measureText(label).width > 218 && fs > 22) {
    fs -= 2;
    ctx.font = `800 ${fs}px system-ui, sans-serif`;
  }
  ctx.fillText(label, 128, 184);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default function Zones({
  posRef,
  onNear,
}: {
  posRef: RefObject<[number, number]>;
  onNear: (id: string | null) => void;
}) {
  const nearRef = useRef<string | null>(null);
  const orbMats = useRef<(MeshStandardMaterial | null)[]>([]);

  const banners = useMemo(() => ZONES.map((z) => bannerTexture(z.label, z.color)), []);
  useEffect(() => () => banners.forEach((t) => t.dispose()), [banners]);

  useFrame(() => {
    const [x, z] = posRef.current;
    let found: string | null = null;
    let nearestIdx = -1;
    let nearestD2 = Infinity;
    ZONES.forEach((zn, i) => {
      const dx = zn.pos[0] - x;
      const dz = zn.pos[1] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestD2) {
        nearestD2 = d2;
        nearestIdx = i;
      }
      if (!found && d2 < ENTER_RADIUS * ENTER_RADIUS) found = zn.id;
    });
    // glow discipline: nearest orb bright, everything else idles dim
    orbMats.current.forEach((m, i) => {
      if (!m) return;
      const target = i === nearestIdx ? 3 : 0.55;
      m.emissiveIntensity += (target - m.emissiveIntensity) * 0.08;
    });
    if (found !== nearRef.current) {
      nearRef.current = found;
      onNear(found);
    }
  });

  return (
    <group>
      {ZONES.map((zn, i) => {
        const border = "#" + new Color(zn.color).multiplyScalar(0.45).getHexString();
        return (
          <group key={zn.id} position={[zn.pos[0], 0, zn.pos[1]]}>
            {/* stone base slab (grounds the post on the court) */}
            <mesh position={[0, 0.07, 0]}>
              <cylinderGeometry args={[0.95, 1.05, 0.14, 8]} />
              <meshStandardMaterial color="#8d867c" flatShading roughness={1} />
            </mesh>
            {/* post + crossbar arm + brace (one wood family) */}
            <mesh position={[0, 2.5, 0]}>
              <cylinderGeometry args={[0.13, 0.2, 5, 6]} />
              <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
            </mesh>
            <mesh position={[0.62, 4.78, 0]}>
              <boxGeometry args={[1.5, 0.13, 0.13]} />
              <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
            </mesh>
            <mesh position={[0.38, 4.42, 0]} rotation={[0, 0, 0.8]}>
              <boxGeometry args={[0.75, 0.1, 0.1]} />
              <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
            </mesh>
            {/* hanging banner: darker frame + the NAMED cloth (both faces) */}
            <mesh position={[0.85, 3.7, -0.035]}>
              <boxGeometry args={[1.44, 2.0, 0.05]} />
              <meshStandardMaterial color={border} flatShading roughness={0.8} />
            </mesh>
            <mesh position={[0.85, 3.7, 0.02]}>
              <planeGeometry args={[1.28, 1.84]} />
              <meshStandardMaterial map={banners[i]} roughness={0.75} />
            </mesh>
            <mesh position={[0.85, 3.7, -0.09]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.28, 1.84]} />
              <meshStandardMaterial map={banners[i]} roughness={0.75} />
            </mesh>
            {/* Beacon orb — nearest-only bright (see useFrame) */}
            <mesh position={[0, 5.45, 0]}>
              <icosahedronGeometry args={[0.4, 0]} />
              <meshStandardMaterial
                ref={(m) => { orbMats.current[i] = m; }}
                color={zn.color}
                emissive={zn.color}
                emissiveIntensity={0.55}
                toneMapped={false}
                flatShading
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
