"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, CuboidCollider, type RapierRigidBody } from "@react-three/rapier";

/**
 * LOG PILE — the smashable easter egg (Bruno's bowling-pins homage). To stop the
 * logs rolling/settling at rest, the pile is STATIC (type "fixed") until the kart
 * drives up — then it flips to dynamic so you can plow through and scatter it.
 * It re-freezes pristine when you leave, and re-stacks 30s after a smash. Box
 * colliders (round visual, square physics) keep the scatter from rolling forever.
 */

const LOG_R = 0.27;
const LOG_LEN = 2.2;
// local stack layout (pyramid 3-2-1), logs lying along X; box rows step by the
// full cross-section so they rest flat and stable.
const LAYOUT: [number, number][] = [
  [0.28, -0.56],
  [0.28, 0.0],
  [0.28, 0.56],
  [0.82, -0.28],
  [0.82, 0.28],
  [1.36, 0.0],
];
const SMASH_DIST = 0.6;
const RESET_AFTER = 30; // seconds
const ACTIVATE_R = 6; // kart within this → pile goes live (dynamic)
const DEACTIVATE_R = 9; // kart beyond this (and un-smashed) → re-freeze pristine
const QZ = Math.SQRT1_2; // 90° roll about Z (logs lie along world X)

export default function LogPile({
  pos,
  posRef,
  onSmash,
}: {
  pos: [number, number];
  posRef: RefObject<[number, number]>;
  onSmash: () => void;
}) {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const state = useRef({ smashed: false, timer: 0, live: false });
  const [live, setLive] = useState(false); // drives the RigidBody `type`

  const init = useMemo(() => LAYOUT.map(([y, z]) => ({ x: pos[0], y, z: pos[1] + z })), [pos]);

  const restack = () => {
    for (let i = 0; i < bodies.current.length; i++) {
      const b = bodies.current[i];
      if (!b) continue;
      const p = init[i];
      b.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
      b.setRotation({ x: 0, y: 0, z: QZ, w: QZ }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  };

  useFrame((_, dt) => {
    const st = state.current;
    const [kx, kz] = posRef.current;
    const d2 = (kx - pos[0]) ** 2 + (kz - pos[1]) ** 2;

    if (st.smashed) {
      st.timer += dt;
      if (st.timer > RESET_AFTER) {
        restack();
        st.smashed = false;
        st.live = false;
        setLive(false);
      }
      return;
    }

    // not smashed: wake on approach, re-freeze (pristine) when the kart leaves
    if (!st.live && d2 < ACTIVATE_R * ACTIVATE_R) {
      st.live = true;
      setLive(true);
    } else if (st.live && d2 > DEACTIVATE_R * DEACTIVATE_R) {
      restack();
      st.live = false;
      setLive(false);
    }

    if (st.live) {
      for (let i = 0; i < bodies.current.length; i++) {
        const b = bodies.current[i];
        if (!b) continue;
        const t = b.translation();
        const p = init[i];
        if ((t.x - p.x) ** 2 + (t.y - p.y) ** 2 + (t.z - p.z) ** 2 > SMASH_DIST * SMASH_DIST) {
          st.smashed = true;
          st.timer = 0;
          onSmash();
          break;
        }
      }
    }
  });

  return (
    <group>
      {/* blob shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[pos[0], 0.02, pos[1]]}>
        <circleGeometry args={[1.9, 24]} />
        <meshBasicMaterial color="#2b2416" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {LAYOUT.map(([y, z], i) => (
        <RigidBody
          key={i}
          ref={(el) => { bodies.current[i] = el; }}
          type={live ? "dynamic" : "fixed"}
          colliders={false}
          position={[pos[0], y, pos[1] + z]}
          rotation={[0, 0, Math.PI / 2]}
          canSleep
          friction={0.9}
          linearDamping={0.4}
          angularDamping={2}
        >
          {/* Box collider (round visual, square physics) so a scattered log stops
              instead of rolling away. Half-extents: cross × half-length × cross. */}
          <CuboidCollider args={[LOG_R, LOG_LEN / 2, LOG_R]} />
          {/* open-ended bark tube — the cut-face discs below are the ONLY end
              faces, so nothing z-fights (was: coplanar caps shimmering). */}
          <mesh>
            <cylinderGeometry args={[LOG_R, LOG_R, LOG_LEN, 10, 1, true]} />
            <meshStandardMaterial color="#6a4f33" flatShading roughness={0.95} />
          </mesh>
          {[-LOG_LEN / 2 + 0.02, LOG_LEN / 2 - 0.02].map((ey) => (
            <mesh key={ey} position={[0, ey, 0]}>
              <cylinderGeometry args={[LOG_R, LOG_R, 0.04, 10]} />
              <meshStandardMaterial color="#b08d62" flatShading roughness={0.95} />
            </mesh>
          ))}
        </RigidBody>
      ))}
    </group>
  );
}
