"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Float } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import { Color, PerspectiveCamera, Vector3 } from "three";
import { useSeason, SEASON_META } from "@/components/providers/SeasonProvider";
import { ZONES } from "@/lib/world/zones";

/**
 * HERO WORLD — a hand-crafted MINIATURE of the real /explore island, floating
 * like a diorama: grass top with the actual plaza + ring + five spokes, the five
 * banner beacons in their court colours, clumped puffy trees, the wooden ramp,
 * the well, the kart on the plaza — ringed by a sand shore and a slice of sea
 * with foam, dirt cone underneath, soft clouds drifting around. Recolours with
 * the season. CLICK (clean click, not a drag) → camera dives in + fade → the
 * full drivable world opens as an in-page overlay (`onEnter`).
 */

const S = 0.135; // real-world units → miniature
const GRASS_R = 7.4;
const SAND_R = 8.3;
const WATER_R = 10;
const TOP = 0.4; // grass surface height
const RING_R = 43 * S;
const PLAZA_R = 1.15;

// per-season water/sand (foliage + grass derive from the season accent).
// Deliberately MUTED — the miniature must sit into the dark page, not glow on it.
const SEA_PAL: Record<string, { water: string; sand: string }> = {
  spring: { water: "#3f7397", sand: "#b7a67e" },
  summer: { water: "#356e91", sand: "#af9f74" },
  autumn: { water: "#3d6784", sand: "#ab9668" },
  winter: { water: "#4f7290", sand: "#aca795" },
  monsoon: { water: "#2f5568", sand: "#918360" },
};

/** Ease a hex colour toward its target over time (smooth season swaps). */
function useSmoothColor(target: string, rate = 2.2): string {
  const [value, setValue] = useState(target);
  const cur = useRef(new Color(target));
  const tgt = useRef(new Color(target));
  useFrame((_, dt) => {
    tgt.current.set(target);
    if (cur.current.equals(tgt.current)) return;
    cur.current.lerp(tgt.current, 1 - Math.exp(-rate * Math.min(dt, 0.05)));
    const d =
      Math.abs(cur.current.r - tgt.current.r) +
      Math.abs(cur.current.g - tgt.current.g) +
      Math.abs(cur.current.b - tgt.current.b);
    if (d < 0.01) cur.current.copy(tgt.current);
    setValue("#" + cur.current.getHexString());
  });
  return value;
}

interface Placed {
  x: number;
  z: number;
  rot: number;
  s: number;
  tone: number;
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mini "anime tree": trunk + 3 offset puffs (the real world's crown recipe). */
function PuffTree({ p, color }: { p: Placed; color: Color }) {
  return (
    <group position={[p.x, TOP, p.z]} rotation={[0, p.rot, 0]} scale={p.s}>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.09, 0.14, 0.64, 6]} />
        <meshStandardMaterial color="#6f4e34" flatShading roughness={1} />
      </mesh>
      <mesh position={[0, 0.95, 0]}>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color={color} flatShading roughness={0.8} />
      </mesh>
      <mesh position={[0.3, 1.14, 0.16]}>
        <icosahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial color={color} flatShading roughness={0.8} />
      </mesh>
      <mesh position={[-0.26, 1.12, -0.12]}>
        <icosahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color={color} flatShading roughness={0.8} />
      </mesh>
    </group>
  );
}

function MiniKart() {
  return (
    <group position={[0.25, TOP + 0.1, -0.2]} rotation={[0, 0.7, 0]} scale={0.34}>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[0.7, 0.2, 1.35]} />
        <meshStandardMaterial color="#E0A24E" roughness={0.5} flatShading />
      </mesh>
      <mesh position={[0, 0.08, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.25, 0.28, 4]} />
        <meshStandardMaterial color="#E0A24E" roughness={0.5} flatShading />
      </mesh>
      <mesh position={[0, 0.24, -0.45]}>
        <boxGeometry args={[0.42, 0.24, 0.34]} />
        <meshStandardMaterial color="#2b2b2b" roughness={0.7} flatShading />
      </mesh>
      {[[-0.4, 0.5], [0.4, 0.5], [-0.4, -0.52], [0.4, -0.52]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 0.13, 10]} />
          <meshStandardMaterial color="#262626" roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Island({ accent: rawAccent, diving }: { accent: string; diving: boolean }) {
  const { season } = useSeason();
  const seaTarget = SEA_PAL[season] ?? SEA_PAL.summer;
  // eased colours → season swaps glide instead of snapping
  const accent = useSmoothColor(rawAccent);
  const water = useSmoothColor(seaTarget.water);
  const sand = useSmoothColor(seaTarget.sand);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const dive = useRef({ started: false, t: 0, from: new Vector3(), fromFov: 40 });

  const colors = useMemo(() => {
    const base = new Color(accent);
    const white = new Color("#ffffff");
    const dark = new Color("#0b140d");
    return {
      // foliage pulled toward the theme (less candy-bright than before)
      foliage: (tone: number) => base.clone().lerp(tone > 0.5 ? white : dark, tone * 0.24).lerp(new Color("#3c5a36"), 0.22),
      bloom: base.clone().lerp(white, 0.3),
      grass: new Color(accent).lerp(new Color("#3c5a36"), 0.78),
      grassDark: new Color(accent).lerp(new Color("#28401f"), 0.84),
      path: new Color("#8a8171"),
    };
  }, [accent]);

  const layout = useMemo(() => {
    const rnd = mulberry32(0x9a17c3);
    const trees: Placed[] = [];
    const clear = (x: number, z: number) => {
      const r = Math.hypot(x, z);
      if (r < PLAZA_R + 0.6 || Math.abs(r - RING_R) < 0.55) return false; // plaza + ring
      for (const zn of ZONES) if (Math.hypot(x - zn.pos[0] * S, z - zn.pos[1] * S) < 0.9) return false; // courts
      for (const zn of ZONES) {
        // spoke corridors
        const len = Math.hypot(zn.pos[0], zn.pos[1]) * S;
        const ux = (zn.pos[0] * S) / len;
        const uz = (zn.pos[1] * S) / len;
        const t = Math.max(0, Math.min(len, x * ux + z * uz));
        if (Math.hypot(x - ux * t, z - uz * t) < 0.42 && t > 0) return false;
      }
      if (Math.abs(x) < 0.7 && z > 0.8 && z < 5.2) return false; // ramp spur
      return true;
    };
    // clumps behind each court (like the real vignettes)…
    for (const zn of ZONES) {
      const bx = zn.pos[0] * S;
      const bz = zn.pos[1] * S;
      const len = Math.hypot(bx, bz) || 1;
      const n = 2 + ((rnd() * 2) | 0);
      for (let i = 0; i < n; i++) {
        const x = bx + (bx / len) * (0.7 + rnd() * 0.5) + (rnd() - 0.5) * 1.4;
        const z = bz + (bz / len) * (0.7 + rnd() * 0.5) + (rnd() - 0.5) * 1.4;
        if (Math.hypot(x, z) < GRASS_R - 0.7) trees.push({ x, z, rot: rnd() * 6.28, s: 0.62 + rnd() * 0.42, tone: rnd() });
      }
    }
    // …and a loose meadow scatter
    let guard = 0;
    while (trees.length < 16 && guard++ < 80) {
      const a = rnd() * Math.PI * 2;
      const r = 1.8 + Math.sqrt(rnd()) * (GRASS_R - 2.5);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (clear(x, z)) trees.push({ x, z, rot: rnd() * 6.28, s: 0.55 + rnd() * 0.5, tone: rnd() });
    }
    // flowers hug the path edges (like the real S3 rule)
    const flowers: Placed[] = [];
    guard = 0;
    while (flowers.length < 26 && guard++ < 160) {
      const a = rnd() * Math.PI * 2;
      const nearRing = rnd() < 0.5;
      const r = nearRing ? RING_R + (rnd() < 0.5 ? -0.5 : 0.5) : PLAZA_R + 0.35 + rnd() * 0.3;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x, z) < GRASS_R - 0.4) flowers.push({ x, z, rot: 0, s: 0.7 + rnd() * 0.5, tone: rnd() });
    }
    // grass texture tufts
    const tufts: Placed[] = [];
    guard = 0;
    while (tufts.length < 42 && guard++ < 200) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * (GRASS_R - 0.5);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (clear(x, z)) tufts.push({ x, z, rot: rnd() * 6.28, s: 0.5 + rnd(), tone: rnd() });
    }
    return { trees, flowers, tufts };
  }, []);

  useFrame((_, dtRaw) => {
    if (!diving) return;
    const dt = Math.min(dtRaw, 0.05);
    const d = dive.current;
    if (!d.started) {
      d.started = true;
      d.from.copy(camera.position);
      d.fromFov = camera.fov;
    }
    d.t = Math.min(1, d.t + dt / 1.2);
    const e = d.t * d.t;
    camera.position.lerpVectors(d.from, new Vector3(0, 1.8, 4.2), e);
    camera.lookAt(0, TOP + 0.3, 0);
    camera.fov = d.fromFov + (22 - d.fromFov) * e;
    camera.updateProjectionMatrix();
  });

  return (
    <group>
      {/* ---- the floating slice: water rim → sand shore → grass top → dirt cone ---- */}
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[WATER_R, WATER_R * 0.96, 0.42, 48]} />
        <meshStandardMaterial color={water} roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.0, 0]}>
        <cylinderGeometry args={[SAND_R, SAND_R * 0.97, 0.52, 44]} />
        <meshStandardMaterial color={sand} flatShading roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[GRASS_R, GRASS_R * 0.96, 0.8, 40]} />
        <meshStandardMaterial color={colors.grass} flatShading roughness={1} />
      </mesh>
      {/* foam rings where water meets shore + at the rim */}
      <mesh position={[0, 0.115, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SAND_R + 0.02, SAND_R + 0.22, 48]} />
        <meshBasicMaterial color="#dfe7ea" transparent opacity={0.28} />
      </mesh>
      <mesh position={[0, 0.115, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[WATER_R - 0.25, WATER_R - 0.06, 48]} />
        <meshBasicMaterial color="#dfe7ea" transparent opacity={0.14} />
      </mesh>
      {/* dirt underside */}
      <mesh position={[0, -2.6, 0]}>
        <coneGeometry args={[WATER_R * 0.94, 5.2, 12]} />
        <meshStandardMaterial color="#4a3622" flatShading roughness={1} />
      </mesh>

      {/* ---- the real map: plaza, ring road, five spokes (soft paving tone) ---- */}
      <mesh position={[0, TOP + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[PLAZA_R, 28]} />
        <meshStandardMaterial color={colors.path} roughness={1} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh position={[0, TOP + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[RING_R - 0.19, RING_R + 0.19, 56]} />
        <meshStandardMaterial color={colors.path} roughness={1} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {ZONES.map((zn, i) => {
        const ang = Math.atan2(zn.pos[1], zn.pos[0]);
        const spokeLen = Math.hypot(zn.pos[0], zn.pos[1]) * S - PLAZA_R;
        const mid = PLAZA_R + spokeLen / 2;
        return (
          <mesh key={`spk${i}`} position={[Math.cos(ang) * mid, TOP + 0.011, Math.sin(ang) * mid]} rotation={[-Math.PI / 2, 0, -ang]}>
            <planeGeometry args={[spokeLen, 0.3]} />
            <meshStandardMaterial color={colors.path} roughness={1} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        );
      })}
      {/* court pads */}
      {ZONES.map((zn, i) => (
        <mesh key={`pad${i}`} position={[zn.pos[0] * S, TOP + 0.011, zn.pos[1] * S]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.62, 20]} />
          <meshStandardMaterial color={colors.path} roughness={1} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}

      {/* ---- the five banner beacons (the courts' colours) ---- */}
      {ZONES.map((zn, i) => (
        <group key={`bcn${i}`} position={[zn.pos[0] * S, TOP, zn.pos[1] * S]}>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.14, 0.17, 0.05, 8]} />
            <meshStandardMaterial color="#8d867c" flatShading roughness={1} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.028, 0.04, 0.85, 6]} />
            <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
          </mesh>
          <mesh position={[0.09, 0.62, 0]}>
            <boxGeometry args={[0.16, 0.24, 0.02]} />
            <meshStandardMaterial color={zn.color} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <icosahedronGeometry args={[0.075, 0]} />
            <meshStandardMaterial color={zn.color} emissive={zn.color} emissiveIntensity={1.3} toneMapped={false} flatShading />
          </mesh>
        </group>
      ))}

      {/* ---- landmarks: ramp on the spur, the well, the kart ---- */}
      <group position={[0, TOP, 22 * S]}>
        <mesh position={[0, 0.07, 0]} rotation={[-0.24, 0, 0]}>
          <boxGeometry args={[0.5, 0.05, 0.62]} />
          <meshStandardMaterial color="#77593a" flatShading roughness={1} />
        </mesh>
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.24]}>
            <boxGeometry args={[0.04, 0.14, 0.04]} />
            <meshStandardMaterial color="#54402a" flatShading roughness={1} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, TOP + 0.013, 33 * S]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.3, 24]} />
        <meshBasicMaterial color="#d9b24a" transparent opacity={0.85} />
      </mesh>
      <group position={[6 * S, TOP, 9 * S]}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 0.2, 8]} />
          <meshStandardMaterial color="#8d867c" flatShading roughness={1} />
        </mesh>
        <mesh position={[0, 0.32, 0]} rotation={[0, 0.6, 0]}>
          <coneGeometry args={[0.19, 0.16, 4]} />
          <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
        </mesh>
      </group>
      <MiniKart />

      {/* ---- vegetation ---- */}
      {layout.trees.map((p, i) => (
        <PuffTree key={`t${i}`} p={p} color={colors.foliage(p.tone)} />
      ))}
      {layout.tufts.map((p, i) => (
        <mesh key={`g${i}`} position={[p.x, TOP + 0.02, p.z]} rotation={[0, p.rot, 0]} scale={p.s}>
          <coneGeometry args={[0.055, 0.14, 4]} />
          <meshStandardMaterial color={p.tone > 0.5 ? colors.grassDark : colors.grass.clone().lerp(new Color("#ffffff"), 0.12)} flatShading roughness={1} />
        </mesh>
      ))}
      {layout.flowers.map((p, i) => (
        <group key={`f${i}`} position={[p.x, TOP, p.z]} scale={0.62 + p.tone * 0.4}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.24, 4]} />
            <meshStandardMaterial color="#4a6b3f" />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <icosahedronGeometry args={[0.06, 0]} />
            <meshStandardMaterial color={colors.bloom} emissive={colors.bloom} emissiveIntensity={0.22} flatShading />
          </mesh>
        </group>
      ))}

      {/* ---- soft clouds drifting around the island ---- */}
      {([[-7, 3.4, -3, 1], [6.5, 4.2, 4, 0.8], [1.5, 3, 8.6, 0.7]] as const).map(([x, y, z, s], i) => (
        <Float key={`cl${i}`} speed={0.9 + i * 0.2} rotationIntensity={0} floatIntensity={0.7}>
          <group position={[x, y, z]} scale={s}>
            <mesh>
              <icosahedronGeometry args={[0.6, 0]} />
              <meshStandardMaterial color="#dbe2ea" flatShading roughness={1} transparent opacity={0.85} />
            </mesh>
            <mesh position={[0.55, -0.08, 0.1]}>
              <icosahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial color="#d2dae4" flatShading roughness={1} transparent opacity={0.85} />
            </mesh>
            <mesh position={[-0.5, -0.05, -0.05]}>
              <icosahedronGeometry args={[0.38, 0]} />
              <meshStandardMaterial color="#d2dae4" flatShading roughness={1} transparent opacity={0.85} />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}

function Scene({ diving }: { diving: boolean }) {
  const { season } = useSeason();
  const accent = SEASON_META[season].accent;
  const smoothAccent = useSmoothColor(accent);
  return (
    <>
      <ambientLight intensity={0.76} />
      <directionalLight position={[6, 12, 5]} intensity={1.9} color="#fff4e2" />
      <directionalLight position={[-6, 4, -4]} intensity={0.55} color={smoothAccent} />
      <Island accent={accent} diving={diving} />
      {!diving && (
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.45} minPolarAngle={Math.PI * 0.3} maxPolarAngle={Math.PI * 0.44} makeDefault />
      )}
    </>
  );
}

export default function GardenWorld({ onEnter }: { onEnter?: () => void }) {
  const { season } = useSeason();
  const accent = SEASON_META[season].accent;
  const [diving, setDiving] = useState(false);
  const down = useRef({ x: 0, y: 0, moved: false });

  const startDive = () => {
    if (diving || !onEnter) return;
    setDiving(true);
    window.setTimeout(() => onEnter(), 1150);
  };

  return (
    <div
      className={onEnter ? "relative size-full cursor-pointer" : "relative size-full"}
      onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY, moved: false }; }}
      onPointerMove={(e) => { if (Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 6) down.current.moved = true; }}
      onPointerUp={() => { if (!down.current.moved) startDive(); }}
    >
      <Canvas camera={{ position: [0, 8.5, 17.5], fov: 38 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <Scene diving={diving} />
      </Canvas>
      {/* cinematic fade that catches the overlay world's fade-in */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-in"
        style={{ backgroundColor: accent, opacity: diving ? 1 : 0 }}
      />
    </div>
  );
}
