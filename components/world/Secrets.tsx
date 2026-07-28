"use client";

import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, CylinderCollider, CuboidCollider } from "@react-three/rapier";
import { Mesh, MeshBasicMaterial, DoubleSide } from "three";
import { Html } from "@react-three/drei";
import { WELL_POS, MAILBOX_POS, SECRET_RADIUS, WELL_FORTUNES, MAILBOX_LETTER } from "@/lib/world/secrets";

/**
 * SECRETS — the bump-to-discover easter eggs (wishing well + mailbox). Each is a
 * small solid prop (blob shadow + collider so you actually bump it) with a
 * proximity sensor that fires `onSecret` on approach. The well plays a coin-ripple
 * on the water and hands back a rotating dev-fortune; the mailbox hands back its
 * letter (with a real email). The smashable log pile lives in LogPile.tsx.
 */

export interface SecretToast {
  title: string;
  sub: string;
  email?: string;
}

const STONE = "#8d867c";
const STONE_LIGHT = "#9d968a";
const WOOD = "#5a4632";
const WOOD_DARK = "#463525";

const rippleMat = new MeshBasicMaterial({ color: "#bfe0f0", transparent: true, opacity: 0, depthWrite: false, side: DoubleSide });

export default function Secrets({
  posRef,
  onSecret,
}: {
  posRef: RefObject<[number, number]>;
  onSecret: (id: string, toast: SecretToast) => void;
}) {
  const wasWell = useRef(false);
  const wasMail = useRef(false);
  const ripple = useRef<Mesh>(null);
  const rippleT = useRef(-1); // <0 = idle

  useFrame((_, dt) => {
    const [x, z] = posRef.current;
    const r2 = SECRET_RADIUS * SECRET_RADIUS;

    const dw = (WELL_POS[0] - x) ** 2 + (WELL_POS[1] - z) ** 2 < r2;
    if (dw && !wasWell.current) {
      const fortune = WELL_FORTUNES[(Math.random() * WELL_FORTUNES.length) | 0];
      onSecret("wish", { title: "The Wishing Well ⭐", sub: fortune });
      rippleT.current = 0; // start a coin ripple
    }
    wasWell.current = dw;

    const dm = (MAILBOX_POS[0] - x) ** 2 + (MAILBOX_POS[1] - z) ** 2 < r2;
    if (dm && !wasMail.current) {
      onSecret("mailbox", { title: "You've got mail ⭐", sub: MAILBOX_LETTER.note, email: MAILBOX_LETTER.email });
    }
    wasMail.current = dm;

    // animate the coin ripple on the well's water
    if (rippleT.current >= 0 && ripple.current) {
      rippleT.current += dt;
      const t = rippleT.current / 1.3;
      if (t >= 1) {
        rippleT.current = -1;
        rippleMat.opacity = 0;
      } else {
        const s = 0.3 + t * 1.7;
        ripple.current.scale.set(s, s, s);
        rippleMat.opacity = 0.7 * (1 - t);
      }
    }
  });

  return (
    <group>
      {/* ---------------- Wishing well ---------------- */}
      <group position={[WELL_POS[0], 0, WELL_POS[1]]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[1.7, 24]} />
          <meshBasicMaterial color="#2b2416" transparent opacity={0.22} depthWrite={false} />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[1.32, 1.42, 0.2, 12]} />
            <meshStandardMaterial color={STONE} flatShading roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[1.15, 1.22, 1.0, 12]} />
            <meshStandardMaterial color={STONE} flatShading roughness={0.95} />
          </mesh>
          <mesh position={[0, 1.16, 0]}>
            <cylinderGeometry args={[1.26, 1.26, 0.16, 12]} />
            <meshStandardMaterial color={STONE_LIGHT} flatShading roughness={0.95} />
          </mesh>
          {/* water + coin ripple */}
          <mesh position={[0, 1.05, 0]}>
            <cylinderGeometry args={[0.92, 0.92, 0.12, 12]} />
            <meshStandardMaterial color="#3f6f86" roughness={0.4} metalness={0.1} />
          </mesh>
          <mesh ref={ripple} position={[0, 1.13, 0]} rotation={[-Math.PI / 2, 0, 0]} material={rippleMat}>
            <ringGeometry args={[0.42, 0.55, 24]} />
          </mesh>
          {/* posts + beam + roof */}
          {[-0.98, 0.98].map((px) => (
            <mesh key={px} position={[px, 1.95, 0]}>
              <boxGeometry args={[0.15, 1.6, 0.15]} />
              <meshStandardMaterial color={WOOD} flatShading roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 2.7, 0]}>
            <boxGeometry args={[2.15, 0.15, 0.15]} />
            <meshStandardMaterial color={WOOD} flatShading roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.15, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[1.55, 0.95, 4]} />
            <meshStandardMaterial color="#6a4f33" flatShading roughness={0.9} />
          </mesh>
          <CylinderCollider args={[0.6, 1.3]} position={[0, 0.6, 0]} />
        </RigidBody>
        <Html position={[0, 3.9, 0]} center distanceFactor={30} zIndexRange={[15, 0]}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-white/20 bg-black/40 px-2.5 py-0.5 text-xs font-semibold text-[#bfe0f0] backdrop-blur">
            make a wish
          </div>
        </Html>
      </group>

      {/* ---------------- Mailbox ---------------- */}
      <group position={[MAILBOX_POS[0], 0, MAILBOX_POS[1]]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.75, 20]} />
          <meshBasicMaterial color="#2b2416" transparent opacity={0.22} depthWrite={false} />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[0.13, 1.0, 0.13]} />
            <meshStandardMaterial color={WOOD_DARK} flatShading roughness={1} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <boxGeometry args={[0.5, 0.42, 0.72]} />
            <meshStandardMaterial color="#5a7d9a" flatShading roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 0.72, 14]} />
            <meshStandardMaterial color="#6a90ac" flatShading roughness={0.7} />
          </mesh>
          {/* little red flag */}
          <mesh position={[0.3, 1.28, 0.02]}>
            <boxGeometry args={[0.04, 0.28, 0.04]} />
            <meshStandardMaterial color="#c23a2a" flatShading />
          </mesh>
          <mesh position={[0.36, 1.36, 0.02]}>
            <boxGeometry args={[0.04, 0.16, 0.2]} />
            <meshStandardMaterial color="#d0402f" flatShading />
          </mesh>
          <CuboidCollider args={[0.3, 0.75, 0.4]} position={[0, 0.9, 0]} />
        </RigidBody>
      </group>
    </group>
  );
}
