"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Instances, Instance } from "@react-three/drei";
import { useMemo, useRef } from "react";
import { Color, Group, MathUtils } from "three";
import { CONTRIB_GRID } from "@/lib/stats";
import { useSeason, SEASON_META } from "@/components/providers/SeasonProvider";

/**
 * 3D contribution garden (the literal "Garden of Work").
 * Each contribution day becomes a plant whose height/bloom = activity, laid out
 * as a 53×7 garden bed. Instanced meshes keep ~220 plants at 60fps. Grows in on
 * mount, sways gently, and recolors with the season. 2D heatmap stays the
 * default; this is the toggle view.
 */

const CELL = 0.82;

interface Cell {
  x: number;
  z: number;
  h: number;
  intensity: number;
}

function Scene({ accent }: { accent: string }) {
  const group = useRef<Group>(null);

  const cells = useMemo<Cell[]>(() => {
    const out: Cell[] = [];
    CONTRIB_GRID.forEach((week, w) => {
      week.forEach((intensity, d) => {
        if (intensity === 0) return; // bare soil
        out.push({
          x: (w - 26) * CELL,
          z: (d - 3) * CELL,
          h: 0.6 + intensity * 0.9,
          intensity,
        });
      });
    });
    return out;
  }, []);

  const blooms = useMemo(() => cells.filter((c) => c.intensity >= 3), [cells]);
  const bloomColor = useMemo(
    () => new Color(accent).lerp(new Color("#ffffff"), 0.4),
    [accent],
  );

  useFrame((state) => {
    if (!group.current) return;
    // Grow in on mount.
    group.current.scale.y = MathUtils.lerp(group.current.scale.y, 1, 0.06);
    // Gentle sway, around a diagonal resting angle so the long bed reads as iso.
    group.current.rotation.y = -0.5 + Math.sin(state.clock.elapsedTime * 0.25) * 0.04;
  });

  return (
    <group ref={group} scale={[1, 0.001, 1]} rotation={[0, -0.5, 0]}>
      {/* soil bed */}
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[54 * CELL, 0.5, 9 * CELL]} />
        <meshStandardMaterial color="#3b2a1c" roughness={1} />
      </mesh>

      {/* plants */}
      <Instances limit={cells.length} range={cells.length}>
        <coneGeometry args={[0.3, 1, 6]} />
        <meshStandardMaterial color={accent} roughness={0.6} flatShading />
        {cells.map((c, i) => (
          <Instance key={i} position={[c.x, c.h / 2, c.z]} scale={[1, c.h, 1]} />
        ))}
      </Instances>

      {/* blooms on the busiest days */}
      <Instances limit={Math.max(blooms.length, 1)} range={blooms.length}>
        <icosahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial
          color={bloomColor}
          emissive={bloomColor}
          emissiveIntensity={0.35}
          flatShading
        />
        {blooms.map((c, i) => (
          <Instance key={i} position={[c.x, c.h + 0.1, c.z]} />
        ))}
      </Instances>
    </group>
  );
}

export default function ContributionGarden3D() {
  const { season } = useSeason();
  const accent = SEASON_META[season].accent;

  return (
    <div className="h-[340px] w-full">
      <Canvas
        camera={{ position: [0, 8.5, 21], fov: 40 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[10, 20, 8]} intensity={2.2} />
        <Scene accent={accent} />
      </Canvas>
    </div>
  );
}
