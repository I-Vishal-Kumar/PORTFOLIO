"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, CylinderCollider, type RapierRigidBody } from "@react-three/rapier";
import { Vector3, Quaternion } from "three";

/**
 * FLOWER-POT BOWLING — the garden's bowling lane (Bruno's bowling homage, our
 * dress). Six terracotta pots stand in a 1-2-3 triangle at the end of a dirt
 * lane; drive through them and knock ALL six over since the last re-stack for a
 * STRIKE. Physics rules learned from the log pile: pots stay `fixed` until the
 * kart comes close (no idle jitter/rolling), and the set re-stacks 30s after the
 * first knock. Pin-down = its up-vector tips past ~63° (upY < 0.45).
 */

const LANE_LEN = 10; // pots sit at the far end; lane strip invites the run-up
const PIN_H = 0.62;
const PIN_R = 0.26;
// 1-2-3 triangle (x across, z along lane; z=0 is the head pin, +z further away)
const PINS: [number, number][] = [
  [0, 0],
  [-0.45, 0.78],
  [0.45, 0.78],
  [-0.9, 1.56],
  [0, 1.56],
  [0.9, 1.56],
];
const ACTIVATE_R = 9;
const RESET_AFTER = 30;
const UP = new Vector3(0, 1, 0);
const Q = new Quaternion();
const V = new Vector3();

export default function FlowerPotBowling({
  pos,
  rot = 0,
  posRef,
  onStrike,
}: {
  pos: [number, number];
  rot?: number;
  posRef: RefObject<[number, number]>;
  onStrike: () => void;
}) {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const state = useRef({ live: false, struck: false, anyDown: false, timer: 0 });
  const [live, setLive] = useState(false);

  // world-space rest position per pin (lane rotated by `rot` around its origin)
  const rest = useMemo(() => {
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    return PINS.map(([px, pz]) => {
      const z = pz + LANE_LEN * 0.5; // pins at the far half of the lane
      return { x: pos[0] + px * cos - z * sin, z: pos[1] + px * sin + z * cos };
    });
  }, [pos, rot]);

  const restack = () => {
    for (let i = 0; i < bodies.current.length; i++) {
      const b = bodies.current[i];
      if (!b) continue;
      b.setTranslation({ x: rest[i].x, y: PIN_H / 2 + 0.02, z: rest[i].z }, true);
      b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  };

  useFrame((_, dt) => {
    const st = state.current;
    const [kx, kz] = posRef.current;
    // activation is centred on the pin cluster, not the lane origin
    const cx = (rest[0].x + rest[5].x) / 2;
    const cz = (rest[0].z + rest[5].z) / 2;
    const d2 = (kx - cx) ** 2 + (kz - cz) ** 2;

    if (!st.live && d2 < ACTIVATE_R * ACTIVATE_R) {
      st.live = true;
      setLive(true);
    } else if (st.live && !st.anyDown && d2 > (ACTIVATE_R + 4) ** 2) {
      restack(); // left without touching → freeze pristine
      st.live = false;
      setLive(false);
    }
    if (!st.live) return;

    // count fallen pins (up-vector tipped past ~63°)
    let down = 0;
    for (const b of bodies.current) {
      if (!b) continue;
      const r = b.rotation();
      Q.set(r.x, r.y, r.z, r.w);
      V.copy(UP).applyQuaternion(Q);
      if (V.y < 0.45) down++;
    }
    st.anyDown = down > 0;

    if (down > 0) {
      st.timer += dt;
      if (!st.struck && down >= PINS.length) {
        st.struck = true;
        onStrike();
      }
      if (st.timer > RESET_AFTER) {
        restack();
        st.timer = 0;
        st.struck = false;
        st.anyDown = false;
        st.live = false;
        setLive(false);
      }
    } else {
      st.timer = 0;
    }
  });

  return (
    <group>
      {/* dirt lane strip (decal; invites the run-up) */}
      <group position={[pos[0], 0, pos[1]]} rotation={[0, rot, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, LANE_LEN * 0.18]} renderOrder={1}>
          <planeGeometry args={[2.6, LANE_LEN]} />
          <meshStandardMaterial color="#b39a6d" transparent opacity={0.55} roughness={1} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
        </mesh>
      </group>
      {/* soft blob shadow under the pin cluster */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(rest[0].x + rest[5].x) / 2, 0.02, (rest[0].z + rest[5].z) / 2]}>
        <circleGeometry args={[2.1, 24]} />
        <meshBasicMaterial color="#2b2416" transparent opacity={0.2} depthWrite={false} />
      </mesh>
      {/* pins: terracotta pots (tapered body + rim), fixed until approach */}
      {rest.map((rp, i) => (
        <RigidBody
          key={i}
          ref={(el) => { bodies.current[i] = el; }}
          type={live ? "dynamic" : "fixed"}
          colliders={false}
          position={[rp.x, PIN_H / 2 + 0.02, rp.z]}
          canSleep
          friction={0.8}
          linearDamping={0.3}
          angularDamping={0.8}
        >
          <CylinderCollider args={[PIN_H / 2, PIN_R * 0.92]} />
          <mesh position={[0, -PIN_H * 0.08, 0]}>
            <cylinderGeometry args={[PIN_R * 0.92, PIN_R * 0.62, PIN_H * 0.84, 10]} />
            <meshStandardMaterial color="#b46239" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[0, PIN_H * 0.42, 0]}>
            <cylinderGeometry args={[PIN_R, PIN_R, PIN_H * 0.16, 10]} />
            <meshStandardMaterial color="#c1734a" roughness={0.95} flatShading />
          </mesh>
          {/* soil + a sprout so they read as flower pots, not cups */}
          <mesh position={[0, PIN_H * 0.36, 0]}>
            <cylinderGeometry args={[PIN_R * 0.85, PIN_R * 0.85, 0.04, 10]} />
            <meshStandardMaterial color="#4a3826" roughness={1} flatShading />
          </mesh>
          <mesh position={[0, PIN_H * 0.5, 0]}>
            <icosahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#5aa83e" roughness={0.9} flatShading />
          </mesh>
        </RigidBody>
      ))}
    </group>
  );
}
