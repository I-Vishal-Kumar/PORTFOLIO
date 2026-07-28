"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import { useRef } from "react";
import type { Group } from "three";
import { MathUtils } from "three";
import { useSeason, SEASON_META } from "@/components/providers/SeasonProvider";

/**
 * Hero Terrarium — DESIGN_SPEC §5.1.
 * NOTE: this is the foundation/smoke-test version that validates the
 * three + R3F + drei pipeline end-to-end. The full procedural seasonal
 * micro-world (glass transmission, soil island, season-swapping contents)
 * is built in the Hero phase.
 */
function TerrariumScene({ accent }: { accent: string }) {
  const group = useRef<Group>(null);

  useFrame((state, delta) => {
    if (!group.current) return;
    // Slow idle rotation.
    group.current.rotation.y += delta * 0.25;
    // Ease a gentle tilt toward the cursor (max ~10°, per spec).
    const targetX = MathUtils.clamp(-state.pointer.y, -1, 1) * 0.18;
    const targetZ = MathUtils.clamp(state.pointer.x, -1, 1) * 0.12;
    group.current.rotation.x = MathUtils.lerp(group.current.rotation.x, targetX, 0.05);
    group.current.rotation.z = MathUtils.lerp(group.current.rotation.z, targetZ, 0.05);
  });

  return (
    <group ref={group}>
      <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.6}>
        {/* Inner "plant" — accent-colored low-poly form. */}
        <mesh>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={0.35}
            roughness={0.35}
            metalness={0.1}
            flatShading
          />
        </mesh>
        {/* Glass terrarium shell. */}
        <mesh>
          <sphereGeometry args={[1.7, 48, 48]} />
          <meshPhysicalMaterial
            transmission={1}
            thickness={1.2}
            roughness={0.08}
            ior={1.4}
            clearcoat={1}
            transparent
            opacity={0.4}
            color="#ffffff"
          />
        </mesh>
      </Float>
    </group>
  );
}

export default function TerrariumCanvas() {
  const { season } = useSeason();
  const accent = SEASON_META[season].accent;

  return (
    <Canvas
      camera={{ position: [0, 0, 6], fov: 40 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 5]} intensity={2} />
      <pointLight position={[-4, -2, -3]} intensity={1.2} color={accent} />
      <TerrariumScene accent={accent} />
    </Canvas>
  );
}
