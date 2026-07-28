"use client";

import { useEffect, useMemo, useRef, useLayoutEffect } from "react";
import { useFrame } from "@react-three/fiber";
import CustomShaderMaterial from "three-custom-shader-material/vanilla";
import {
  InstancedMesh,
  Object3D,
  Color,
  Vector2,
  PlaneGeometry,
  MeshStandardMaterial,
  DoubleSide,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getGrassAlpha } from "./leafTexture";
import { grassCoverage, meadowNoise } from "@/lib/world/terrain";
import { initTracks, getTracksTexture, TRACKS_WORLD } from "@/lib/world/tracks";

/**
 * Lush stylized grass via TUFT-CARDS (the FluffyGrass technique). Each instance is
 * a tuft = 3 crossed quads carrying a grass-blade CLUSTER alpha texture (~16 blades
 * per card), so one card reads as a whole dense tuft from any angle — far lusher
 * than individual geometry blades for the cost. Over a matching dark grass-base
 * ground (ExploreSandbox GROUND), gaps read as grass shadow, not floor.
 *  - CSM on MeshStandardMaterial: cool base → warm tip gradient, root AO, per-tuft
 *    value/hue variation, warm tip glow; normal forced UP so the field shades as one
 *    soft mass; height-weighted gust/sway wind. Season colours via uBase/uTip.
 */

const TAU = Math.PI * 2;
const COUNT = 15000;
const R_MIN = 3;
const R_MAX = 70;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One tuft = 3 quads crossed in yaw (reads from any angle, incl. top-down).
function makeTuft() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const q = new PlaneGeometry(1, 1);
    q.translate(0, 0.5, 0); // base at y=0
    q.rotateY((i / 3) * Math.PI);
    parts.push(q);
  }
  return mergeGeometries(parts, false)!;
}

const VERT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uWindDir;
  uniform float uWindStr;
  uniform sampler2D uTracks;
  uniform float uTracksSize;
  varying float vY;
  varying float vShade;
  varying float vLush;
  float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  // smooth value noise → coherent low-frequency patches (not per-blade speckle)
  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    vY = uv.y;
    vec3 p = position;
    #ifdef USE_INSTANCING
      vec3 wb = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    #else
      vec3 wb = vec3(0.0);
    #endif
    float ph = hash21(wb.xz);
    vShade = 0.92 + (ph - 0.5) * 0.12; // tiny per-tuft jitter only
    // lushness = big patches (≈12u) + mid clumps (≈3.5u) + a whisper of per-blade
    vLush = clamp(vnoise(wb.xz * 0.08) * 0.65 + vnoise(wb.xz * 0.28) * 0.25 + ph * 0.10, 0.0, 1.0);
    float k = pow(uv.y, 1.5);
    float gust = 0.6 + 0.4 * sin(dot(wb.xz, uWindDir) * 0.05 - uTime * 0.6);
    float sway = sin(uTime * 1.4 + ph * 6.2831 + wb.x * 0.10) + sin(uTime * 3.0 + ph * 12.0) * 0.2;
    p.xz += uWindDir * (sway * gust * uWindStr * 0.13 * k);
    // mow: flatten tufts where the kart's tire tracks have stamped the ground
    vec2 tuv = vec2(wb.x, -wb.z) / uTracksSize + 0.5;
    float mow = clamp(texture2D(uTracks, tuv).r, 0.0, 1.0);
    p.y *= 1.0 - mow * 0.82;
    p.xz *= 1.0 - mow * 0.25;
    csm_Position = p;
    csm_Normal = vec3(0.0, 1.0, 0.0); // shade the whole field as one soft mass
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uTip;
  uniform vec3 uTipDry;
  varying float vY;
  varying float vShade;
  varying float vLush;
  void main() {
    // coherent patches: lush = darker richer green, dry = lighter/yellower
    vec3 tipC = mix(uTipDry, uTip, smoothstep(0.28, 0.72, vLush));
    vec3 col = mix(uBase, tipC, smoothstep(0.0, 1.0, vY));
    float bright = mix(1.07, 0.9, vLush); // dry patches paler, lush darker
    float ao = mix(0.5, 1.0, smoothstep(0.0, 0.32, vY)); // roots in shadow
    col *= bright * ao * vShade;
    col += uTip * 0.15 * pow(vY, 3.0); // warm tip glow
    csm_DiffuseColor = vec4(col, 1.0);
  }
`;

export default function GrassField({ base, tip, dryTip, wind = 1 }: { base: string; tip: string; dryTip?: string; wind?: number }) {
  const ref = useRef<InstancedMesh>(null);

  const geo = useMemo(() => makeTuft(), []);
  const mat = useMemo(
    () => {
      initTracks(); // ensure the tire-tracks RT exists before we bind it
      return new CustomShaderMaterial({
        baseMaterial: MeshStandardMaterial,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uTime: { value: 0 },
          uWindDir: { value: new Vector2(0.8, 0.6).normalize() },
          uWindStr: { value: 0.9 },
          uBase: { value: new Color(base) },
          uTip: { value: new Color(tip) },
          uTipDry: { value: dryTip ? new Color(dryTip) : new Color(tip).offsetHSL(-0.07, -0.18, 0.12) }, // straw override, else paler/yellower
          uTracks: { value: getTracksTexture() },
          uTracksSize: { value: TRACKS_WORLD },
        },
        alphaMap: getGrassAlpha(),
        alphaTest: 0.3,
        side: DoubleSide,
        roughness: 1,
        metalness: 0,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    mat.uniforms.uBase.value.set(base);
    mat.uniforms.uTip.value.set(tip);
    if (dryTip) mat.uniforms.uTipDry.value.set(dryTip);
    else mat.uniforms.uTipDry.value.set(tip).offsetHSL(-0.07, -0.18, 0.12);
    mat.uniforms.uWindStr.value = 0.9 * wind;
  }, [base, tip, dryTip, wind, mat]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt;
    if (!mat.uniforms.uTracks.value) mat.uniforms.uTracks.value = getTracksTexture();
  });

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const d = new Object3D();
    const rnd = rng(0x6a55c0);
    let idx = 0;
    let guard = 0;
    while (idx < COUNT && guard < COUNT * 8) {
      guard++;
      const a = rnd() * TAU;
      const r = Math.sqrt(R_MIN * R_MIN + rnd() * (R_MAX * R_MAX - R_MIN * R_MIN));
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      const cv = grassCoverage(cx, cz);
      const patch = meadowNoise(cx * 0.15 + 50, cz * 0.15 - 30);
      const lush = 0.5 + 0.7 * patch;
      const density = Math.min(1, Math.max(0, (cv - 0.5) / 0.3)) * lush;
      if (density <= 0 || rnd() > density) continue;
      let tall = 1.0;
      const rt = rnd();
      if (rt < 0.08) tall = 1.8;
      else if (rt < 0.25) tall = 1.35;
      const h = (0.28 + rnd() * 0.16) * tall;
      const w = 0.55 + rnd() * 0.5;
      d.position.set(cx + (rnd() - 0.5) * 0.35, 0, cz + (rnd() - 0.5) * 0.35);
      d.rotation.set(0, rnd() * TAU, 0);
      d.scale.set(w, h, w);
      d.updateMatrix();
      mesh.setMatrixAt(idx, d.matrix);
      idx++;
    }
    for (; idx < COUNT; idx++) {
      d.scale.set(0, 0, 0);
      d.updateMatrix();
      mesh.setMatrixAt(idx, d.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  return <instancedMesh ref={ref} args={[geo, mat, COUNT]} frustumCulled={false} />;
}
