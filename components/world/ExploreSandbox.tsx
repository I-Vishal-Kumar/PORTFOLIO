"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics, RigidBody, CuboidCollider, type RapierRigidBody } from "@react-three/rapier";
import { Text3D, Stars } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { TiltShift } from "./TiltShift";
import { ColorGrade } from "./ColorGrade";
import AudioManager from "./AudioManager";
import { playOne } from "@/lib/world/audio";
import { Color, MeshStandardMaterial, PlaneGeometry, BufferAttribute, CanvasTexture, SRGBColorSpace } from "three";
import CustomShaderMaterial from "three-custom-shader-material/vanilla";
import { terrainHeight } from "@/lib/world/terrain";
import Vehicle from "./Vehicle";
import GardenEnvironment from "./GardenEnvironment";
import { KartShadow } from "./BlobShadows";
import GrassField from "./GrassField";
import Flowers from "./Flowers";
import SeasonParticles from "./SeasonParticles";
import SeasonSky from "./SeasonSky";
import SkyClouds from "./SkyClouds";
import SeasonSwitcher from "@/components/SeasonSwitcher";
import Zones from "./Zones";
import ZonePanel from "./ZonePanel";
import Milestones from "./Milestones";
import Tracks from "./Tracks";
import Sea from "./Sea";
import SkillTotem from "./SkillTotem";
import CareerMonoliths from "./CareerMonoliths";
import Confetti from "./Confetti";
import Secrets, { type SecretToast } from "./Secrets";
import LogPile from "./LogPile";
import FlowerPotBowling from "./FlowerPotBowling";
import { LOGPILE_POS, BOWLING_POS } from "@/lib/world/secrets";
import { MILESTONES, JOURNEY_LINKS, JOURNEY_STORAGE_KEY, SECRETS_STORAGE_KEY, SECRETS_TOTAL, type Milestone } from "@/lib/world/journey";
import { ACHIEVEMENTS, ACH_STORAGE_KEY, KONAMI, achievementProgress, type Achievement, type AchContext } from "@/lib/world/achievements";
import { ZONES } from "@/lib/world/zones";
import { useSeason, SEASON_META } from "@/components/providers/SeasonProvider";

/**
 * Phase 1/2 — drivable garden, Bruno-Simon-inspired cozy low-poly night.
 *
 * Tiled stone ground (the grid = tile seams) with garden patches, warm glowing
 * lanterns, props, and a chase-cam kart. Loaded on-demand (ssr:false). Shadows
 * intentionally off (caused real context loss); StrictMode is disabled in
 * next.config (its dev double-mount churns the WebGL canvas).
 */

/**
 * Per-season atmosphere. Bruno's world shifts with time of day; ours shifts
 * with the season — each gets its own light mood (DESIGN_SPEC §2 moods):
 * summer = night garden, autumn = golden hour, winter = first snow,
 * spring = bloom at dusk, monsoon = storm. Lanterns add cozy warmth on top.
 */
// Per season: key/fill light + the actual ground "floor" colour. The floor is
// what really sells the season (winter = frosty snow-light, autumn = warm
// earth, etc.) — not just a hue tint over everything.
type SeasonLight = {
  key: string;
  keyI: number;
  sky: string;
  ground: string;
  amb: number;
  floor: string;
  skyTop: string;
  skyHorizon: string; // brightest band — also used as the fog colour
  skyBottom: string;
  // Sun/moon disc (glows via bloom) + low-poly clouds.
  sunDir: [number, number, number];
  sunColor: string;
  sunSize: number;
  sunOn: boolean;
  cloudColor: string;
  cloudCount: number;
  night: boolean; // only the night season shows stars + a dark sky
};
// Daytime-first: bright afternoons + a golden evening + overcast monsoon.
// No season is `night` right now (set one true for the single night look).
const LIGHTING: Record<string, SeasonLight> = {
  spring: { key: "#fff4e0", keyI: 3.3, sky: "#bcd6ec", ground: "#3a4a3e", amb: 0.78, floor: "#586056", skyTop: "#3f8fd6", skyHorizon: "#9ccdf0", skyBottom: "#cfe4f4", sunDir: [0.3, 0.7, -0.6], sunColor: "#fff2d0", sunSize: 7, sunOn: true, cloudColor: "#f2f6fa", cloudCount: 6, night: false },
  summer: { key: "#fff6e0", keyI: 2.8, sky: "#bfe0d8", ground: "#2e3e30", amb: 0.75, floor: "#4e5a4a", skyTop: "#2f86dc", skyHorizon: "#92c8ef", skyBottom: "#c6e2f6", sunDir: [0.2, 0.75, -0.55], sunColor: "#fff0c8", sunSize: 7, sunOn: true, cloudColor: "#f4f8fb", cloudCount: 5, night: false },
  // Autumn is a CRISP high-contrast season: fire in the canopies, cold-clean air.
  // Near-white sun (hint of gold), full daytime intensity + height (NOT golden-hour
  // low), pale-blue sky, no haze. All the warmth must come from the trees.
  autumn: { key: "#ffe9c4", keyI: 2.8, sky: "#bcd8ec", ground: "#3d4030", amb: 0.72, floor: "#545848", skyTop: "#8fc3e8", skyHorizon: "#bdd9ee", skyBottom: "#d8e8f2", sunDir: [0.22, 0.68, -0.6], sunColor: "#ffe9c4", sunSize: 7, sunOn: true, cloudColor: "#f2f6fa", cloudCount: 4, night: false },
  winter: { key: "#eef4ff", keyI: 2.4, sky: "#cfe0f4", ground: "#4a5a6a", amb: 0.8, floor: "#cdd9ea", skyTop: "#6aa8e2", skyHorizon: "#bcdaf2", skyBottom: "#dcebf8", sunDir: [0.4, 0.5, -0.75], sunColor: "#eef4ff", sunSize: 10, sunOn: true, cloudColor: "#e6eef6", cloudCount: 6, night: false },
  monsoon: { key: "#aab4ba", keyI: 1.2, sky: "#8a98a0", ground: "#2a3438", amb: 0.7, floor: "#3a4448", skyTop: "#7a8890", skyHorizon: "#9aa6ac", skyBottom: "#6a767c", sunDir: [0, 0.3, -1], sunColor: "#9aa6ac", sunSize: 0, sunOn: false, cloudColor: "#5a666c", cloudCount: 16, night: false },
};

/**
 * Anime/stylized ground (procedural, no textures). A coverage field paints the
 * ground in clean patches — warm bare EARTH where it's low, lush GRASS where it's
 * high — so the world reads like a real meadow (soil showing through, grass in
 * clumps) instead of a uniform green carpet. The same `grassCoverage()` field
 * decides where 3D grass clumps spawn (GrassField), so colour and blades line up.
 *
 * GLSL cov() MUST match grassCoverage() in lib/world/terrain.ts.
 */
const GROUND_VERT = /* glsl */ `
  varying vec2 vP;
  void main() { vP = position.xz; }
`;
const GROUND_FRAG = /* glsl */ `
  uniform vec3 uGrass;
  uniform vec3 uDirt;
  uniform vec3 uShadow;
  uniform vec3 uStone;
  varying vec2 vP;
  // --- path network: MIRROR of bareness()/meadowNoise() in lib/world/terrain.ts ---
  float segDist(vec2 p, vec2 b) {
    float h = clamp(dot(p, b) / dot(b, b), 0.0, 1.0);
    return length(p - b * h);
  }
  float bare(vec2 p) {
    float r = length(p);
    float d = r - 8.0;                               // plaza
    d = min(d, abs(r - 43.0) - 1.6);                 // ring road
    vec2 z0 = vec2(0.0, -42.0);
    vec2 z1 = vec2(42.0, -12.0);
    vec2 z2 = vec2(30.0, 32.0);
    vec2 z3 = vec2(-30.0, 32.0);
    vec2 z4 = vec2(-42.0, -12.0);
    d = min(d, segDist(p, z0) - 1.5); d = min(d, length(p - z0) - 5.0);
    d = min(d, segDist(p, z1) - 1.5); d = min(d, length(p - z1) - 5.0);
    d = min(d, segDist(p, z2) - 1.5); d = min(d, length(p - z2) - 5.0);
    d = min(d, segDist(p, z3) - 1.5); d = min(d, length(p - z3) - 5.0);
    d = min(d, segDist(p, z4) - 1.5); d = min(d, length(p - z4) - 5.0);
    d = min(d, segDist(p, vec2(0.0, 18.0)) - 1.5);   // spur to the sign/ramp
    d += sin(p.x * 0.31) * cos(p.y * 0.27) * 0.9;    // organic edge wobble
    float t = clamp(d / 2.4, 0.0, 1.0);
    return 1.0 - t * t * (3.0 - 2.0 * t);
  }
  float meadow(vec2 p) {
    float n = sin(p.x * 0.07 + 1.0) * cos(p.y * 0.06) * 0.4
            + sin((p.x + p.y) * 0.085 + 2.0) * 0.32
            + sin(p.x * 0.16 - 0.5) * cos(p.y * 0.14) * 0.26
            + sin(p.x * 0.37 + 0.5) * cos(p.y * 0.43 + 1.0) * 0.18;
    return clamp(0.68 + n * 0.32, 0.0, 1.0);
  }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float b = bare(vP);
    float cv = meadow(vP) * (1.0 - b);
    // Tight, noise-jittered grass edge (ragged, not a blur).
    float edgeJitter = (hash(floor(vP * 5.0)) - 0.5) * 0.06;
    float g = smoothstep(0.47, 0.55, cv + edgeJitter);
    vec3 dirt = mix(uDirt, uDirt * 1.05, smoothstep(0.55, 1.0, b));
    // Roman paving: irregular polygonal granite slabs (voronoi). Each slab is lit
    // like a raised stone — sun-side bevel + domed centre — with thin warm mortar
    // joints; slab EXISTENCE is decided per stone (path field sampled at the slab
    // centre) so the road ends in a crisp stone-shaped edge, never a blur.
    vec2 cellP = vP * 0.85;                      // slab size ≈ 1.2u
    vec2 ci = floor(cellP);
    vec2 cf = fract(cellP);
    float F1 = 8.0;
    float F2 = 8.0;
    vec2 cid = vec2(0.0);
    vec2 cpt = vec2(0.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 go = vec2(float(x), float(y));
        vec2 o = vec2(hash(ci + go), hash(ci + go + 19.7));
        vec2 rr = go + o - cf;
        float dd = dot(rr, rr);
        if (dd < F1) { F2 = F1; F1 = dd; cid = ci + go; cpt = ci + go + o; }
        else if (dd < F2) { F2 = dd; }
      }
    }
    float grout = sqrt(F2) - sqrt(F1);                    // 0 at the joint
    float stoneMask = smoothstep(0.02, 0.08, grout);      // thin joints
    vec2 slabCentre = cpt / 0.85;
    float slabOn = smoothstep(0.5, 0.56, bare(slabCentre)); // whole-slab cutoff
    // per-slab value + subtle warm/cool granite variation
    float tone = 0.82 + 0.34 * hash(cid * 1.7);
    vec3 stone = uStone * tone;
    stone = mix(stone, stone * vec3(1.06, 1.0, 0.9), step(0.55, hash(cid + 5.3)) * 0.6);
    // depth: sun-side bevel ring just inside the joint + gentle domed centre
    vec2 toC = normalize(vP - slabCentre + vec2(1e-4));
    float bevel = dot(toC, vec2(0.34, -0.94));            // fixed fake-sun direction
    float rim = stoneMask * (1.0 - smoothstep(0.08, 0.26, grout));
    stone *= 1.0 + bevel * rim * 0.38;
    stone *= 0.95 + 0.11 * (1.0 - smoothstep(0.0, 0.7, sqrt(F1)));
    vec3 mortar = uStone * 0.5;                           // warm dark joints, not black
    vec3 paved = mix(mortar, stone, stoneMask);
    vec3 pathCol = mix(dirt, paved, slabOn);
    // Meadow: ONE green with a gentle large-scale drift (Bruno rule: variation
    // via light drift, not noise clutter).
    float drift = sin(vP.x * 0.02 + 1.2) + cos(vP.y * 0.023 - 0.4);
    vec3 grass = uGrass * (0.97 + 0.045 * drift);
    vec3 col = mix(pathCol, grass, g);
    // Bruno rule: shadow colour = darker, MORE saturated ground colour (never
    // grey) — used for the path-edge rim and under dense grass.
    float seam = g * (1.0 - g) * 4.0;
    col = mix(col, uShadow, seam * 0.22);
    col = mix(col, uShadow, smoothstep(0.75, 1.0, cv) * 0.14);
    // island shore: beyond the fence the meadow turns to warm sand dipping to the sea
    col = mix(col, uDirt * vec3(1.1, 1.04, 0.92), smoothstep(72.0, 84.0, length(vP)));
    col *= 0.985 + 0.03 * hash(floor(vP * 3.0)); // faintest tooth
    csm_DiffuseColor = vec4(col, 1.0);
  }
`;

function Ground({ grass, dirt }: { grass: string; dirt: string }) {
  // Displaced ground: flat over the play area, rolling hills beyond the fence.
  const geo = useMemo(() => {
    const g = new PlaneGeometry(440, 440, 180, 180);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new CustomShaderMaterial({
        baseMaterial: MeshStandardMaterial,
        vertexShader: GROUND_VERT,
        fragmentShader: GROUND_FRAG,
        uniforms: {
          uGrass: { value: new Color(grass) },
          uDirt: { value: new Color(dirt) },
          // darker + more saturated version of the meadow green (Bruno shadow rule)
          uShadow: { value: new Color(grass).offsetHSL(0, 0.12, -0.07) },
          uStone: { value: new Color("#9a9187") }, // warm granite (season-constant)
        },
        roughness: 1,
        metalness: 0,
        flatShading: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    mat.uniforms.uGrass.value.set(grass);
    mat.uniforms.uDirt.value.set(dirt);
    mat.uniforms.uShadow.value.set(grass).offsetHSL(0, 0.12, -0.07);
  }, [grass, dirt, mat]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  return (
    // colliders={false}: ONLY the explicit flat floor below is a collider. Without
    // this, Rapier auto-generates a collider from the displaced terrain mesh — a
    // giant box spanning the hills — which traps the kart.
    <RigidBody type="fixed" friction={1.2} colliders={false}>
      {/* Flat physics floor for the play area (the kart never leaves the fence). */}
      <CuboidCollider args={[200, 0.5, 200]} position={[0, -0.5, 0]} />
      <mesh geometry={geo} material={mat} receiveShadow />
    </RigidBody>
  );
}

// Wooden launch ramp on the south spur ("The Leap" — JOURNEY_PLAN §3). Built from
// visible planks + side rails + support posts (one wood family, per-plank tone
// variation) instead of the old floating slab. Collider unchanged — same slope,
// same driving feel.
const PLANK_TONES = ["#6a4f33", "#5d4429", "#77593a"];
function Ramp() {
  return (
    <RigidBody type="fixed" friction={1}>
      <group position={[0, 0.6, 22]} rotation={[-0.2, 0, 0]}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={`pl${i}`} position={[-3.75 + i * 1.5, (i % 2) * 0.015, 0]}>
            <boxGeometry args={[1.42, 0.18, 7]} />
            <meshStandardMaterial color={PLANK_TONES[i % 3]} roughness={1} flatShading />
          </mesh>
        ))}
        {[-4.6, 4.6].map((x) => (
          <mesh key={`rail${x}`} position={[x, 0.24, 0]}>
            <boxGeometry args={[0.22, 0.32, 7.2]} />
            <meshStandardMaterial color="#54402a" roughness={1} flatShading />
          </mesh>
        ))}
      </group>
      {/* support posts under the high (launch) end */}
      {[-3.4, 0, 3.4].map((x) => (
        <mesh key={`sp${x}`} position={[x, 0.6, 25]}>
          <boxGeometry args={[0.26, 1.2, 0.26]} />
          <meshStandardMaterial color="#54402a" roughness={1} flatShading />
        </mesh>
      ))}
      <CuboidCollider args={[4.5, 0.2, 3.5]} position={[0, 0.6, 22]} rotation={[-0.2, 0, 0]} />
    </RigidBody>
  );
}

/** "Follow the road →" — the first-minute direction sign at the plaza edge (S4). */
function FollowSign() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#efe7d2";
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = "rgba(90,70,50,0.35)";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 140);
    ctx.fillStyle = "#3a3126";
    ctx.font = "800 52px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Follow the road →", 256, 84);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  const yaw = Math.atan2(-3.2, -8); // face the spawn point
  return (
    <group position={[3.2, 0, 8]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.6, -0.06]}>
        <boxGeometry args={[0.12, 1.2, 0.12]} />
        <meshStandardMaterial color="#5a4632" flatShading roughness={1} />
      </mesh>
      <mesh position={[0, 1.06, -0.05]}>
        <boxGeometry args={[2.1, 0.7, 0.07]} />
        <meshStandardMaterial color="#6a4f33" flatShading roughness={1} />
      </mesh>
      <mesh position={[0, 1.06, 0.01]}>
        <planeGeometry args={[1.95, 0.6]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </group>
  );
}

/**
 * Big extruded 3D name — the world's landmark (Bruno's "BRUNO'S" equivalent).
 * Each letter is its own DYNAMIC body (Bruno's landing letters): the sign is no
 * longer an invisible wall blocking the ramp run-up — you smash THROUGH your way
 * to the ramp, and the letters re-stand after 45s.
 */
const LETTERS: { ch: string; w: number }[] = [
  { ch: "V", w: 2.16 },
  { ch: "I", w: 0.9 },
  { ch: "S", w: 2.05 },
  { ch: "H", w: 2.2 },
  { ch: "A", w: 2.16 },
  { ch: "L", w: 1.8 },
];
const LETTER_GAP = 0.4;
const LETTERS_TOTAL = LETTERS.reduce((s, l) => s + l.w, 0) + LETTER_GAP * (LETTERS.length - 1);
const LETTERS_RESET = 45; // seconds until the name re-stands

function NameLandmark({ color }: { color: string }) {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const state = useRef({ moved: false, timer: 0 });

  // rest pose per letter, in the parent group's local frame (group carries the π yaw)
  const rest = useMemo(() => {
    let x = -LETTERS_TOTAL / 2;
    return LETTERS.map((l) => {
      const cx = x + l.w / 2;
      x += l.w + LETTER_GAP;
      return cx;
    });
  }, []);

  useFrame((_, dt) => {
    const st = state.current;
    if (!st.moved) {
      for (let i = 0; i < bodies.current.length; i++) {
        const b = bodies.current[i];
        if (!b) continue;
        const t = b.translation();
        // rest world position: group at (0,0,13) rotated π → local +x becomes world -x
        const wx = -rest[i];
        if ((t.x - wx) ** 2 + (t.z - 13) ** 2 > 0.35 || t.y < -0.4) {
          st.moved = true;
          st.timer = 0;
          break;
        }
      }
      return;
    }
    st.timer += dt;
    if (st.timer > LETTERS_RESET) {
      const q = { x: 0, y: 1, z: 0, w: 0 }; // yaw π, matches the group's rotation
      for (let i = 0; i < bodies.current.length; i++) {
        const b = bodies.current[i];
        if (!b) continue;
        b.setTranslation({ x: -rest[i], y: 0.05, z: 13 }, true);
        b.setRotation(q, true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true);
        b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
      st.moved = false;
    }
  });

  return (
    <group position={[0, 0, 13]} rotation={[0, Math.PI, 0]}>
      {LETTERS.map((l, i) => (
        <RigidBody
          key={l.ch + i}
          ref={(el) => { bodies.current[i] = el; }}
          type="dynamic"
          colliders={false}
          position={[rest[i], 0.05, 0]}
          canSleep
          friction={0.7}
          angularDamping={0.6}
        >
          <CuboidCollider args={[l.w / 2 + 0.04, 1.6, 0.45]} position={[0, 1.6, 0]} />
          <Text3D
            font="/fonts/helvetiker_bold.typeface.json"
            size={3}
            height={0.7}
            curveSegments={4}
            bevelEnabled
            bevelThickness={0.08}
            bevelSize={0.05}
            bevelSegments={2}
            position={[-l.w / 2, 0, -0.35]}
          >
            {l.ch}
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} roughness={0.4} metalness={0.2} flatShading />
          </Text3D>
        </RigidBody>
      ))}
    </group>
  );
}

export default function ExploreSandbox({ onExit }: { onExit?: () => void } = {}) {
  const [debug, setDebug] = useState(false);
  const [intro, setIntro] = useState(true); // fade-in that continues the hero's dive
  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 60);
    return () => clearTimeout(t);
  }, []);
  const [muted, setMuted] = useState(false);
  const [stuck, setStuck] = useState(false);
  const speedRef = useRef<HTMLSpanElement | null>(null);

  // Free-roam discovery: kart position (for the zone sensor) + which zone is
  // near / open.
  const kartPos = useRef<[number, number]>([0, 0]);
  const [nearZone, setNearZone] = useState<string | null>(null);
  const [openZone, setOpenZone] = useState<string | null>(null);
  const [welcome, setWelcome] = useState(true);
  const nearRef = useRef<string | null>(null);
  nearRef.current = nearZone;
  const { season } = useSeason();

  // Achievements meta-layer state (persisted counters; the rest derive live).
  const [zonesVisited, setZonesVisited] = useState<Set<string>>(new Set());
  const [seasonsVisited, setSeasonsVisited] = useState<Set<string>>(new Set());
  const [konamiDone, setKonamiDone] = useState(false);
  const [fullSendDone, setFullSendDone] = useState(false);
  const [flipDone, setFlipDone] = useState(false);
  const [turtleDone, setTurtleDone] = useState(false);
  const [strikeDone, setStrikeDone] = useState(false);
  const [honks, setHonks] = useState(0);
  const [achPanel, setAchPanel] = useState(false);
  const [achToast, setAchToast] = useState<Achievement | null>(null);

  // Résumé journey: which milestones have been collected (persisted) + the toast
  // card shown when you reach a new one.
  const [journeyFound, setJourneyFound] = useState<Set<string>>(new Set());
  const [mileToast, setMileToast] = useState<{ m: Milestone; complete: boolean } | null>(null);
  const journeyRef = useRef<Set<string>>(journeyFound);
  useEffect(() => {
    journeyRef.current = journeyFound;
  }, [journeyFound]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(JOURNEY_STORAGE_KEY);
      if (raw) setJourneyFound(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignore corrupt/blocked storage */
    }
  }, []);

  // Milestone proximity: show the detail card on approach, collect first-timers,
  // and AUTO-CLOSE the card once the kart drives out of the marker's radius
  // (`id === null`). The card is also re-openable by driving back — so the
  // completion links stay reachable at M6. A manual close button works too.
  // Hidden secrets (⭐) — the ramp jump (J2) + more to come. Persisted; the
  // confetti burst + toast replay each time, but the ⭐ counts once.
  const [secretsFound, setSecretsFound] = useState<Set<string>>(new Set());
  const [secretToast, setSecretToast] = useState<SecretToast | null>(null);
  const [confetti, setConfetti] = useState<{ key: number; at: [number, number, number] }>({ key: 0, at: [0, 1, 0] });
  const secretsRef = useRef<Set<string>>(secretsFound);
  useEffect(() => {
    secretsRef.current = secretsFound;
  }, [secretsFound]);

  // 100% = every milestone AND every secret. Unlocks the golden kart (derived, so
  // it persists across reloads) and fires a one-time celebration.
  const did100 = useRef(false);
  const complete100 = journeyFound.size >= MILESTONES.length && secretsFound.size >= SECRETS_TOTAL;
  useEffect(() => {
    if (complete100) did100.current = true; // returning visitor → don't replay the party
  }, [complete100]);

  // ---- Achievements ----
  // load persisted counters
  useEffect(() => {
    try {
      const raw = localStorage.getItem(ACH_STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as { zones?: string[]; seasons?: string[]; konami?: boolean; fullSend?: boolean; flip?: boolean; turtle?: boolean; strike?: boolean; honks?: number };
      if (d.zones) setZonesVisited(new Set(d.zones));
      if (d.seasons) setSeasonsVisited(new Set(d.seasons));
      setKonamiDone(!!d.konami);
      setFullSendDone(!!d.fullSend);
      setFlipDone(!!d.flip);
      setTurtleDone(!!d.turtle);
      setStrikeDone(!!d.strike);
      setHonks(d.honks ?? 0);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(
        ACH_STORAGE_KEY,
        JSON.stringify({ zones: [...zonesVisited], seasons: [...seasonsVisited], konami: konamiDone, fullSend: fullSendDone, flip: flipDone, turtle: turtleDone, strike: strikeDone, honks }),
      );
    } catch {
      /* ignore */
    }
  }, [zonesVisited, seasonsVisited, konamiDone, fullSendDone, flipDone, turtleDone, strikeDone, honks]);
  // track courts + seasons visited
  useEffect(() => {
    if (nearZone) setZonesVisited((s) => (s.has(nearZone) ? s : new Set(s).add(nearZone)));
  }, [nearZone]);
  useEffect(() => {
    setSeasonsVisited((s) => (s.has(season) ? s : new Set(s).add(season)));
  }, [season]);
  // konami code
  useEffect(() => {
    let i = 0;
    const onKey = (e: KeyboardEvent) => {
      i = e.code === KONAMI[i] ? i + 1 : e.code === KONAMI[0] ? 1 : 0;
      if (i === KONAMI.length) {
        i = 0;
        setKonamiDone(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // honk (H) — sound + achievement counter
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyH" || e.repeat) return;
      playOne("honk", 0.5);
      setHonks((h) => Math.min(h + 1, 99));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // stunts from the vehicle (ramp flips, turtle)
  const onTrick = useCallback((t: "flip" | "turtle") => {
    if (t === "flip") setFlipDone(true);
    else setTurtleDone(true);
  }, []);
  const onStrike = useCallback(() => {
    setStrikeDone(true);
    const [x, z] = kartPos.current;
    setConfetti((c) => ({ key: c.key + 1, at: [x, 1.2, z] }));
  }, []);

  const achCtx: AchContext = {
    journey: journeyFound.size,
    secrets: secretsFound.size,
    zones: zonesVisited.size,
    seasons: seasonsVisited.size,
    hundred: complete100,
    fullSend: fullSendDone,
    konami: konamiDone,
    flip: flipDone,
    turtle: turtleDone,
    honks,
    strike: strikeDone,
  };
  const unlockedIds = ACHIEVEMENTS.filter((a) => achievementProgress(a.id, achCtx) >= a.goal).map((a) => a.id);
  const unlockedKey = unlockedIds.join(",");
  const unlockedRef = useRef<string[]>([]);
  unlockedRef.current = unlockedIds;
  const prevUnlocked = useRef<Set<string>>(new Set());
  const achBooted = useRef(false);
  // baseline once the persisted state has settled → no toast spam on reload
  useEffect(() => {
    const t = setTimeout(() => {
      prevUnlocked.current = new Set(unlockedRef.current);
      achBooted.current = true;
    }, 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!achBooted.current) return;
    for (const id of unlockedIds) {
      if (!prevUnlocked.current.has(id)) {
        setAchToast(ACHIEVEMENTS.find((a) => a.id === id) ?? null);
        playOne("achievement");
      }
    }
    prevUnlocked.current = new Set(unlockedIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedKey]);
  useEffect(() => {
    if (!achToast) return;
    const t = setTimeout(() => setAchToast(null), 4500);
    return () => clearTimeout(t);
  }, [achToast]);

  const celebrate100 = useCallback(() => {
    if (did100.current) return;
    if (journeyRef.current.size < MILESTONES.length || secretsRef.current.size < SECRETS_TOTAL) return;
    did100.current = true;
    const [x, z] = kartPos.current;
    setConfetti((c) => ({ key: c.key + 1, at: [x, 1.5, z] }));
    playOne("reveal");
    setMileToast(null);
    setSecretToast({ title: "100% — Golden kart unlocked 🏆", sub: "You found the whole story. Thanks for driving through it." });
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SECRETS_STORAGE_KEY);
      if (raw) setSecretsFound(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignore */
    }
  }, []);

  const findSecret = useCallback((id: string, toast: SecretToast, burst?: [number, number, number]) => {
    if (burst) setConfetti((c) => ({ key: c.key + 1, at: burst }));
    setSecretToast(toast);
    setWelcome(false);
    playOne(secretsRef.current.has(id) ? "click" : "achievement");
    if (secretsRef.current.has(id)) return; // already counted; still celebrate
    const next = new Set(secretsRef.current);
    next.add(id);
    secretsRef.current = next;
    setSecretsFound(next);
    try {
      localStorage.setItem(SECRETS_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
    celebrate100();
  }, [celebrate100]);

  const onJump = useCallback(() => {
    const [x, z] = kartPos.current;
    findSecret("fullsend", { title: "Full Send! ⭐", sub: "Secret found — commitment looks good on you." }, [x, 1.2, z]);
    setFullSendDone(true);
  }, [findSecret]);

  const onSmash = useCallback(() => {
    findSecret("timber", { title: "Timber! ⭐", sub: "Some things are just fun to knock over." }, [LOGPILE_POS[0], 1, LOGPILE_POS[1]]);
  }, [findSecret]);

  // Secret toasts auto-hide, EXCEPT the mailbox letter (has a clickable email) —
  // that one stays until dismissed so you can actually click it.
  useEffect(() => {
    if (!secretToast || secretToast.email) return;
    const t = setTimeout(() => setSecretToast(null), 5500);
    return () => clearTimeout(t);
  }, [secretToast]);

  const onNearMilestone = useCallback((id: string | null) => {
    if (!id) {
      setMileToast(null); // drove away from all markers → auto-close
      return;
    }
    const m = MILESTONES.find((x) => x.id === id);
    if (!m) return;
    if (!journeyRef.current.has(id)) {
      const next = new Set(journeyRef.current);
      next.add(id);
      journeyRef.current = next;
      setJourneyFound(next);
      playOne("chime");
      try {
        localStorage.setItem(JOURNEY_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore blocked storage */
      }
    }
    setWelcome(false);
    // The story now lives ON the in-world boards (no popup). Only the finale card
    // (celebration + REAL links, which need clicking) appears — at M6, once all
    // milestones are found.
    if (journeyRef.current.size >= MILESTONES.length && id === "m6") setMileToast({ m, complete: true });
    celebrate100(); // if that milestone also completed 100%, this takes over
  }, [celebrate100]);

  useEffect(() => {
    const t = setTimeout(() => setWelcome(false), 8000);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") setOpenZone(null);
      else if (e.code === "KeyE" && nearRef.current) setOpenZone(nearRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const near = nearZone ? ZONES.find((z) => z.id === nearZone) : null;

  const { accent } = SEASON_META[season];
  const lt = LIGHTING[season] ?? LIGHTING.summer;
  // Anime ground palette per season: [grass green, bare-earth/dirt]. The shader
  // paints patches of each via the coverage field.
  // Grass-zone ground is the grass-BASE green (dark), so gaps between blades read
  // as grass shadow, not bright floor (the key "lush not spiky" fix). Dirt stays tan.
  // Path earth is lighter + DESATURATED (WORLD_FIX_PLAN palette — never louder
  // than the grass); meadow ground stays the dark grass-base green.
  const GROUND: Record<string, [string, string]> = {
    spring: ["#3a5a2c", "#b8a078"],
    summer: ["#33502a", "#b49b72"],
    autumn: ["#3f4d28", "#ac8a60"],
    winter: ["#5a6b58", "#a99e8a"],
    monsoon: ["#2c4a26", "#8a7a5e"],
  };
  const [groundGrass, groundDirt] = GROUND[season] ?? GROUND.summer;
  // Season grass-blade colours: [dark root, light tip] — the gradient is what
  // makes stylized grass read as lit/lush.
  const GRASS: Record<string, [string, string]> = {
    spring: ["#284f2c", "#a6da63"],
    summer: ["#27452b", "#9bcf5a"],
    autumn: ["#3d4a26", "#7a9440"],
    winter: ["#51635a", "#bcccae"],
    monsoon: ["#1f3e22", "#5e9a48"],
  };
  const [grassBase, grassTip] = GRASS[season] ?? GRASS.summer;
  // Per-season override for the DRY-patch tip (else GrassField derives a paler
  // tint from `tip`). Autumn = straw-yellow patches through tired green — a real
  // ground-level autumn signal, not brown mud.
  const GRASS_DRY: Record<string, string> = { autumn: "#c2b25e" };
  const grassDry = GRASS_DRY[season];

  // Per-season sea: [deep, shallow] — the island's water picks up the season sky.
  const SEA: Record<string, [string, string]> = {
    spring: ["#2e6f9e", "#5ba6c9"],
    summer: ["#25689c", "#4f9fc9"],
    autumn: ["#2c6188", "#5b93b4"],
    winter: ["#3d6478", "#7397a8"],
    monsoon: ["#2b5566", "#4a7d8c"],
  };
  const [seaDeep, seaShallow] = SEA[season] ?? SEA.summer;

  // Per-season colour grade: shadow tint (cool/purple, never grey), saturation,
  // contrast. The "graded photo" look, screen-space (see ColorGrade).
  const GRADE: Record<string, { tint: [number, number, number]; str: number; sat: number; contrast: number }> = {
    spring: { tint: [0.86, 0.8, 1.0], str: 0.28, sat: 1.12, contrast: 1.05 },
    summer: { tint: [0.74, 0.8, 1.0], str: 0.36, sat: 1.1, contrast: 1.06 },
    autumn: { tint: [0.78, 0.71, 0.98], str: 0.28, sat: 1.14, contrast: 1.06 },
    winter: { tint: [0.79, 0.86, 1.0], str: 0.32, sat: 1.08, contrast: 1.05 },
    monsoon: { tint: [0.72, 0.8, 0.94], str: 0.4, sat: 1.06, contrast: 1.07 },
  };
  const grade = GRADE[season] ?? GRADE.summer;
  const horizon = lt.skyHorizon;

  return (
    <div className="fixed inset-0 z-50" style={{ backgroundColor: lt.skyHorizon }}>
      {/* Fade-in that catches the hero's dive-into-the-world for a seamless cut */}
      <div
        className="pointer-events-none absolute inset-0 z-80 transition-opacity duration-700 ease-out"
        style={{ backgroundColor: lt.skyHorizon, opacity: intro ? 1 : 0 }}
      />
      <Canvas
        camera={{ position: [0, 10, -22], fov: 30, near: 0.3, far: 320 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          const el = gl.domElement;
          el.addEventListener("webglcontextlost", () => console.warn("[explore] webglcontextlost (R3F dispose/HMR — not a GPU crash)"));
          el.addEventListener("webglcontextrestored", () => console.warn("[explore] webglcontextrestored"));
        }}
      >
        <color attach="background" args={[lt.skyBottom]} />
        {/* Gentle, far fog — the garden (≤~80 units) stays fully crisp; only the
            distant ground past ~140 fades into the (now clear-blue) horizon. */}
        <fog attach="fog" args={[horizon, 140, 250]} />

        {/* Per-season sky: gradient dome + sun/moon disc + clouds + stars. */}
        <SeasonSky top={lt.skyTop} horizon={lt.skyHorizon} bottom={lt.skyBottom} />
        {lt.sunOn && (
          <mesh position={[lt.sunDir[0] * 250, lt.sunDir[1] * 250, lt.sunDir[2] * 250]} frustumCulled={false}>
            <sphereGeometry args={[lt.sunSize, 24, 24]} />
            {/* Emissive (HDR) so the sun blooms even when the bloom threshold is
                set high enough that the bright daytime sky does NOT bloom. */}
            <meshStandardMaterial color={lt.sunColor} emissive={lt.sunColor} emissiveIntensity={2.5} toneMapped={false} fog={false} />
          </mesh>
        )}
        <SkyClouds color={lt.cloudColor} count={lt.cloudCount} />
        {lt.night && (
          <Stars radius={260} depth={50} count={1200} factor={3} saturation={0} fade speed={0.5} />
        )}

        {/* Season-driven atmosphere (varies per season; warm lanterns add
            cozy contrast on top). */}
        <hemisphereLight intensity={0.7} color={lt.sky} groundColor={lt.ground} />
        <directionalLight position={[18, 26, -10]} intensity={lt.keyI} color={lt.key} />
        <ambientLight intensity={lt.amb} />

        <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} debug={debug}>
          <Ground grass={groundGrass} dirt={groundDirt} />
          {/* The garden is an island — sea from the shore to the horizon */}
          <Sea deep={seaDeep} shallow={seaShallow} />
          <GrassField base={grassBase} tip={grassTip} dryTip={grassDry} wind={season === "autumn" ? 1.4 : 1} />
          <Flowers />
          <Suspense fallback={null}>
            <GardenEnvironment />
          </Suspense>
          <Ramp />
          {/* Landing target past the ramp launch — a hay/petal ring, so the jump
              invitation reads with zero words. Ground decal (no collider). */}
          <mesh position={[0, 0.05, 33]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.8, 4.2, 44]} />
            <meshStandardMaterial color="#d9b24a" roughness={1} transparent opacity={0.85} depthWrite={false} polygonOffset polygonOffsetFactor={-4} />
          </mesh>
          <mesh position={[0, 0.04, 33]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[2.8, 44]} />
            <meshStandardMaterial color="#caa24a" roughness={1} transparent opacity={0.24} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
          </mesh>
          <Vehicle speedRef={speedRef} posRef={kartPos} onJump={onJump} gold={complete100} onStuck={setStuck} onTrick={onTrick} />
          {/* Kart mows tire trails into the grass (offscreen influence-map RT) */}
          <Tracks posRef={kartPos} />

          {/* Hidden easter eggs: bump the well / mailbox, smash the log pile */}
          <Secrets posRef={kartPos} onSecret={findSecret} />
          <LogPile pos={LOGPILE_POS} posRef={kartPos} onSmash={onSmash} />
          {/* Flower-pot bowling lane (strike → achievement), aimed away from the log pile */}
          <FlowerPotBowling pos={BOWLING_POS} rot={0.6} posRef={kartPos} onStrike={onStrike} />
          <KartShadow posRef={kartPos} />
          {/* Knockable name letters — physical bodies, so they live inside Physics */}
          <Suspense fallback={null}>
            <NameLandmark color={accent} />
          </Suspense>
        </Physics>

        {/* First-minute direction sign at the plaza edge (S4) */}
        <FollowSign />

        <SeasonParticles />

        {/* Discoverable district beacons + proximity sensor */}
        <Zones posRef={kartPos} onNear={setNearZone} />

        {/* Skills court, in-world: a rotating totem of skill leaf-cards */}
        <Suspense fallback={null}>
          <SkillTotem />
        </Suspense>

        {/* Experience court, in-world: engraved stones that rise as you approach */}
        <CareerMonoliths posRef={kartPos} />

        {/* Résumé journey — milestone markers along the ring + proximity sensor */}
        <Milestones posRef={kartPos} onNear={onNearMilestone} found={journeyFound} />

        {/* Celebration burst (ramp jump / journey completion) */}
        <Confetti trigger={confetti.key} origin={confetti.at} />

        {/* Bloom — only the bright emissive lantern flames (toneMapped:false)
            cross the luminance threshold, so they glow without washing out the
            rest of the scene. */}
        <EffectComposer>
          {/* High threshold so only HDR emissives (sun, lantern flames) bloom —
              the bright daytime sky stays crisp, not washed out. */}
          {/* Per-season colour grade (coloured shadows + sat/contrast) → the
              "graded photo" look; runs before bloom so emissives bloom graded */}
          <ColorGrade tint={grade.tint} str={grade.str} sat={grade.sat} contrast={grade.contrast} />
          <Bloom intensity={0.7} luminanceThreshold={0.95} luminanceSmoothing={0.15} mipmapBlur />
          {/* Tilt-shift diorama lens — wider sharp band so more of the world reads
              crisp; blur only near the very top/bottom edges + soft vignette */}
          <TiltShift start={0.58} end={0.98} maxBlur={1.8} vignette={0.22} />
        </EffectComposer>
      </Canvas>

      {/* Headless audio: boots on first gesture, season ambience, mute */}
      <AudioManager muted={muted} />

      {/* ---------- HUD ---------- */}
      {/* Exit: closes the in-page overlay when opened from the hero (onExit),
          otherwise navigates home (direct /explore visit). */}
      {onExit ? (
        <button
          onClick={onExit}
          className="absolute right-5 top-5 z-70 rounded-full border border-white/20 bg-black/30 px-4 py-2 text-sm font-medium text-[#F3F1E8] backdrop-blur transition hover:bg-black/50"
        >
          ← Exit
        </button>
      ) : (
        <Link
          href="/"
          className="absolute right-5 top-5 z-70 rounded-full border border-white/20 bg-black/30 px-4 py-2 text-sm font-medium text-[#F3F1E8] backdrop-blur transition hover:bg-black/50"
        >
          ← Exit
        </Link>
      )}

      <button
        onClick={() => setDebug((d) => !d)}
        className="absolute left-5 top-5 z-70 rounded-full border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-[#F3F1E8]/80 backdrop-blur transition hover:bg-black/50"
      >
        {debug ? "Debug: on" : "Debug: off"}
      </button>

      <button
        onClick={() => setMuted((m) => !m)}
        aria-label={muted ? "Unmute" : "Mute"}
        className="absolute right-5 top-16 z-70 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/30 text-base text-[#F3F1E8]/85 backdrop-blur transition hover:bg-black/50"
      >
        {muted ? "🔇" : "🔊"}
      </button>

      <button
        onClick={() => setAchPanel((v) => !v)}
        aria-label="Achievements"
        className="absolute right-16 top-16 z-70 flex h-9 items-center gap-1 rounded-full border border-white/20 bg-black/30 px-2.5 text-sm text-[#F3F1E8]/85 backdrop-blur transition hover:bg-black/50"
      >
        🏆 <span className="text-xs tabular-nums">{unlockedIds.length}/{ACHIEVEMENTS.length}</span>
      </button>

      {/* Live season switcher — flip through all the seasonal moods + tints. */}
      <div className="absolute left-1/2 top-5 z-70 -translate-x-1/2">
        <SeasonSwitcher />
      </div>

      <div className="pointer-events-none absolute bottom-5 left-5 select-none rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-[#F3F1E8]/85 backdrop-blur">
        <div className="font-semibold tracking-wide text-[#8FE388]">The Garden · drive around</div>
        <div className="mt-1 text-[#F3F1E8]/70">
          <kbd>W</kbd>/<kbd>↑</kbd> accelerate · <kbd>S</kbd>/<kbd>↓</kbd> reverse ·{" "}
          <kbd>A</kbd><kbd>D</kbd>/<kbd>←</kbd><kbd>→</kbd> steer · <kbd>Space</kbd> brake · <kbd>R</kbd> reset
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-5 right-5 select-none rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-right backdrop-blur">
        <span ref={speedRef} className="text-2xl font-semibold tabular-nums text-[#F3F1E8]">
          0.0
        </span>
        <span className="ml-1 text-xs text-[#F3F1E8]/60">speed</span>
      </div>

      {/* Proximity prompt — appears near a beacon; click or press E to open */}
      {near && !openZone && (
        <button
          onClick={() => setOpenZone(near.id)}
          className="pointer-events-auto absolute bottom-28 left-1/2 z-70 -translate-x-1/2 rounded-full border px-5 py-2.5 text-sm font-semibold backdrop-blur transition hover:scale-105"
          style={{ borderColor: near.color, color: near.color, backgroundColor: "rgba(0,0,0,0.45)" }}
        >
          View {near.label} <span className="text-[#F3F1E8]/55">· press E</span>
        </button>
      )}

      {/* Progress chip — appears once you find your first milestone or secret */}
      {(journeyFound.size > 0 || secretsFound.size > 0) && (
        <div className="pointer-events-none absolute left-5 top-16 z-70 select-none rounded-full border border-white/15 bg-black/35 px-3.5 py-1.5 text-xs font-semibold text-[#F3F1E8]/90 backdrop-blur">
          🌱 Journey {journeyFound.size}/{MILESTONES.length} <span className="text-white/35">·</span> ⭐ Secrets {secretsFound.size}/{SECRETS_TOTAL}
        </div>
      )}

      {/* Secret found — brief celebration toast (auto-hides; × to dismiss) */}
      {secretToast && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-70 w-[min(90vw,26rem)] -translate-x-1/2 select-none rounded-2xl border border-[#f2b34a]/40 bg-black/60 px-6 py-4 text-center backdrop-blur">
          <button
            onClick={() => setSecretToast(null)}
            aria-label="Close"
            className="pointer-events-auto absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 text-sm leading-none text-[#F3F1E8]/60 transition hover:bg-white/10 hover:text-[#F3F1E8]"
          >
            ×
          </button>
          <div className="text-sm font-bold text-[#f2b34a]">{secretToast.title}</div>
          <div className="mt-1 text-sm leading-relaxed text-[#F3F1E8]/80">{secretToast.sub}</div>
          {secretToast.email && (
            <a
              href={`mailto:${secretToast.email}`}
              className="pointer-events-auto mt-3 inline-block rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-[#F3F1E8] transition hover:bg-white/20"
            >
              ✉ {secretToast.email}
            </a>
          )}
        </div>
      )}

      {/* Milestone toast — year · title · copy; the last one reveals the links.
          Closes two ways: auto (driving away from the marker) OR the × button. */}
      {mileToast && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-70 w-[min(90vw,32rem)] -translate-x-1/2 select-none rounded-2xl border border-white/12 bg-black/55 px-6 py-4 text-center backdrop-blur">
          <button
            onClick={() => setMileToast(null)}
            aria-label="Close"
            className="pointer-events-auto absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 text-sm leading-none text-[#F3F1E8]/60 transition hover:bg-white/10 hover:text-[#F3F1E8]"
          >
            ×
          </button>
          {mileToast.complete && <div className="mb-1 text-sm font-bold text-[#8FE388]">Journey complete 🎉</div>}
          <div className="text-sm font-bold" style={{ color: mileToast.m.color }}>
            {mileToast.m.year} · {mileToast.m.title}
          </div>
          <div className="mt-1 text-sm leading-relaxed text-[#F3F1E8]/80">{mileToast.m.copy}</div>
          {mileToast.complete ? (
            <div className="pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-2">
              <a href={JOURNEY_LINKS.resume} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F3F1E8] transition hover:bg-white/20">Résumé</a>
              <a href={JOURNEY_LINKS.github} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F3F1E8] transition hover:bg-white/20">GitHub</a>
              <a href={JOURNEY_LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F3F1E8] transition hover:bg-white/20">LinkedIn</a>
              <a href={JOURNEY_LINKS.email} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F3F1E8] transition hover:bg-white/20">Email</a>
            </div>
          ) : (
            <div className="mt-1.5 text-xs text-[#F3F1E8]/45">🌱 {journeyFound.size}/{MILESTONES.length} collected</div>
          )}
        </div>
      )}

      {/* Stuck / flipped hint */}
      {stuck && (
        <div className="pointer-events-none absolute bottom-36 left-1/2 z-70 -translate-x-1/2 select-none rounded-full border border-white/20 bg-black/45 px-5 py-2 text-sm font-semibold text-[#F3F1E8] backdrop-blur">
          Stuck? Press <kbd>R</kbd> to reset 🔄
        </div>
      )}

      {/* Welcome toast (auto-hides) */}
      {welcome && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-70 -translate-x-1/2 select-none rounded-xl border border-white/10 bg-black/40 px-5 py-3 text-center text-sm text-[#F3F1E8] backdrop-blur">
          <div className="font-semibold text-[#8FE388]">Welcome to Vishal&apos;s garden 🌱</div>
          <div className="mt-0.5 text-[#F3F1E8]/70">Follow the road — the story starts at the first gate.</div>
        </div>
      )}

      {/* Zone content drawer */}
      {openZone && <ZonePanel id={openZone} onClose={() => setOpenZone(null)} />}

      {/* Achievement unlocked — brief toast */}
      {achToast && (
        <div className="pointer-events-none absolute left-1/2 top-36 z-70 w-[min(90vw,24rem)] -translate-x-1/2 select-none rounded-2xl border border-[#f2c94c]/40 bg-black/65 px-5 py-3 text-center backdrop-blur">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#f2c94c]/80">Achievement unlocked</div>
          <div className="mt-0.5 text-sm font-bold text-[#F3F1E8]">{achToast.emoji} {achToast.title}</div>
        </div>
      )}

      {/* Achievements panel */}
      {achPanel && (
        <div className="absolute inset-0 z-80 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setAchPanel(false)}>
          <div className="max-h-[80vh] w-[min(92vw,34rem)] overflow-y-auto rounded-2xl border border-white/12 bg-[#171a15]/95 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#F3F1E8]">🏆 Achievements <span className="text-sm font-normal text-[#F3F1E8]/50">{unlockedIds.length}/{ACHIEVEMENTS.length}</span></h2>
              <button onClick={() => setAchPanel(false)} className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 text-[#F3F1E8]/60 transition hover:bg-white/10 hover:text-[#F3F1E8]">×</button>
            </div>
            <ul className="space-y-2.5">
              {ACHIEVEMENTS.map((a) => {
                const prog = achievementProgress(a.id, achCtx);
                const done = prog >= a.goal;
                const secret = a.hidden && !done;
                return (
                  <li key={a.id} className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${done ? "border-[#f2c94c]/40 bg-[#f2c94c]/10" : "border-white/8 bg-white/[0.03]"}`}>
                    <span className={`text-2xl ${done ? "" : "opacity-40 grayscale"}`}>{secret ? "❓" : a.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-semibold ${done ? "text-[#f4e6a8]" : "text-[#F3F1E8]/85"}`}>{secret ? "Hidden achievement" : a.title}</div>
                      <div className="text-xs text-[#F3F1E8]/55">{secret ? "Keep exploring to reveal this one." : a.desc}</div>
                      {a.goal > 1 && !secret && (
                        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full bg-[#f2c94c]/70" style={{ width: `${Math.min(100, (prog / a.goal) * 100)}%` }} />
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-[#F3F1E8]/50">{done ? "✓" : a.goal > 1 && !secret ? `${prog}/${a.goal}` : ""}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-center text-xs text-[#F3F1E8]/35">More secrets, gags &amp; medals coming to the garden…</p>
          </div>
        </div>
      )}
    </div>
  );
}
