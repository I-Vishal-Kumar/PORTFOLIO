"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import CustomShaderMaterial from "three-custom-shader-material/vanilla";
import {
  IcosahedronGeometry,
  CylinderGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Object3D,
  Color,
  MeshToonMaterial,
  MeshStandardMaterial,
  DataTexture,
  RedFormat,
  NearestFilter,
  NoColorSpace,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";

/**
 * Stylized ANIME/GHIBLI puffy trees (procedural, no downloads).
 *
 * Depth lesson (v1 smooth, v2/v3 smooth-spherical → all read as featureless
 * blobs): the DEPTH in anime foliage comes from per-leaf-mass LIGHT & SHADOW.
 * So this version uses FLAT (faceted) shading + a TOON gradient ramp: each lumpy
 * facet of the canopy catches the sun as a distinct cel band → clustered light &
 * shadow that reads as foliage volume, not a solid mound. On top:
 *   - lumpy silhouette (2-octave noise displacement),
 *   - gentle baked occlusion (cool interior/underside → warm top),
 *   - procedural leaf-clump albedo variation (painterly multi-green),
 *   - fresnel rim light (csm_Emissive — works with shadows off),
 *   - height-weighted wind.
 * CSM on MeshToonMaterial; season tint via uLeaf uniform; all instanced.
 */

interface Placed {
  x: number;
  z: number;
  rot: number;
  s: number;
  tone: number;
}

const LEAF: Record<string, string> = {
  spring: "#86c542",
  summer: "#5aa33c",
  autumn: "#cf8128",
  winter: "#aec3a6",
  monsoon: "#3c7340",
};
const PINE = "#3f6e48";
const TRUNK = "#6b4f33";

type Puff = [number, number, number, number];

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A deciduous canopy = a few big CORE blobs + MANY small SURFACE clumps placed on
// an ellipsoid shell, so the silhouette is a scalloped "cauliflower" of leaf
// clumps (the reference look), not one smooth mound.
function genDeciduous(seed: number, rx: number, ry: number): Puff[] {
  const r = mulberry32(seed);
  const puffs: Puff[] = [];
  const cy = ry + 1.4;
  // a few inner fillers so the canopy is solid (no see-through gaps)
  for (let i = 0; i < 8; i++) {
    puffs.push([(r() - 0.5) * rx * 1.1, cy + (r() - 0.5) * ry, (r() - 0.5) * rx * 1.1, 0.4 + r() * 0.28]);
  }
  // dense outer shell of MANY SMALL leaf-clumps → scalloped cauliflower silhouette
  const N = 64;
  for (let i = 0; i < N; i++) {
    const u = r() * Math.PI * 2;
    const v = Math.acos(1 - 1.4 * r()); // bias toward the top hemisphere
    const sx = Math.sin(v) * Math.cos(u);
    const sy = Math.cos(v);
    const sz = Math.sin(v) * Math.sin(u);
    const push = 0.78 + r() * 0.24;
    puffs.push([sx * rx * push, cy + sy * ry * push, sz * rx * push, 0.24 + r() * 0.16]);
  }
  return puffs;
}

// A conifer = stacked tiers (rings) of small clumps, tapering to a point.
function genPine(seed: number): Puff[] {
  const r = mulberry32(seed);
  const puffs: Puff[] = [];
  const tiers: [number, number][] = [
    [2.3, 1.5], [2.9, 1.3], [3.5, 1.1], [4.1, 0.9], [4.6, 0.68], [5.1, 0.48], [5.5, 0.3],
  ];
  tiers.forEach(([y, rad]) => {
    const count = Math.max(6, Math.round(rad * 9));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.6;
      const rr = rad * (0.78 + r() * 0.32);
      puffs.push([Math.cos(a) * rr, y + (r() - 0.5) * 0.34, Math.sin(a) * rr, 0.22 + r() * 0.14]);
    }
    puffs.push([0, y, 0, rad * 0.5]);
  });
  puffs.push([0, 5.85, 0, 0.22]);
  return puffs;
}

function genBush(seed: number): Puff[] {
  const r = mulberry32(seed);
  const puffs: Puff[] = [];
  const N = 20;
  for (let i = 0; i < N; i++) {
    const u = r() * Math.PI * 2;
    const v = Math.acos(1 - 1.3 * r());
    const sx = Math.sin(v) * Math.cos(u);
    const sy = Math.cos(v);
    const sz = Math.sin(v) * Math.sin(u);
    puffs.push([sx * 0.7, 0.3 + (sy * 0.5 + 0.5) * 0.7, sz * 0.7, 0.2 + r() * 0.13]);
  }
  return puffs;
}

const DECIDUOUS: Puff[][] = [genDeciduous(11, 2.1, 2.0), genDeciduous(29, 1.8, 2.4), genDeciduous(47, 2.3, 1.8)];
const PINES: Puff[][] = [genPine(7), genPine(23)];
const BUSHES: Puff[][] = [genBush(3), genBush(19)];

const noise = new ImprovedNoise();

function puffCanopy(puffs: Puff[]): BufferGeometry {
  const parts = puffs.map(([x, y, z, r]) => {
    const g = new IcosahedronGeometry(r, 1);
    g.translate(x, y, z);
    return g;
  });
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  const bs = merged.boundingSphere!;
  const cx = bs.center.x;
  const cy = bs.center.y;
  const cz = bs.center.z;
  const R = bs.radius || 1;

  const pos = merged.attributes.position;
  const n = pos.count;
  const occ = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const sx = x - cx, sy = y - (cy - 0.3 * R), sz = z - cz;
    const sl = Math.hypot(sx, sy, sz) || 1;
    // gentle occlusion: interior + underside darker
    const tx = x - cx, ty = y - cy, tz = z - cz;
    const td = Math.hypot(tx, ty, tz) || 1;
    const radial = Math.min(1, td / R);
    const up = 0.5 + 0.5 * (ty / td);
    occ[i] = Math.min(1.05, 0.6 + 0.25 * radial + 0.18 * up);
    // gentle raggedness on each small clump (the clumps themselves give the bumps)
    const d =
      0.07 * noise.noise(x * 1.3 + 11, y * 1.3, z * 1.3 - 7) +
      0.045 * noise.noise(x * 3.0, y * 3.0 + 5, z * 3.0);
    pos.setXYZ(i, x + (sx / sl) * d, y + (sy / sl) * d, z + (sz / sl) * d);
  }
  pos.needsUpdate = true;
  merged.setAttribute("aOcc", new Float32BufferAttribute(occ, 1));
  merged.computeVertexNormals();
  return merged;
}

function trunkGeo(rTop: number, rBot: number, h: number) {
  const g = new CylinderGeometry(rTop, rBot, h, 6);
  g.translate(0, h / 2, 0);
  return g;
}

function makeToonGradient(steps: number[]) {
  const data = Uint8Array.from(steps);
  const tex = new DataTexture(data, steps.length, 1, RedFormat);
  tex.minFilter = tex.magFilter = NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const VERT = /* glsl */ `
  attribute float aOcc;
  uniform float uTime;
  uniform float uWind;
  varying vec3 vNW;
  varying vec3 vViewW;
  varying vec3 vLP;
  varying float vOcc;
  void main() {
    vec3 p = position;
    vLP = position;
    vOcc = aOcc;
    float h = clamp(position.y / 5.0, 0.0, 1.0);
    #ifdef USE_INSTANCING
      vec3 wb = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    #else
      vec3 wb = vec3(0.0);
    #endif
    float ph = wb.x * 0.15 + wb.z * 0.15;
    float sway = sin(uTime * 1.1 + ph) * 0.7 + sin(uTime * 2.1 + ph * 1.7) * 0.3;
    p.x += sway * uWind * h * h;
    p.z += sway * uWind * 0.5 * h * h;
    csm_Position = p;

    // approx world normal/view for the rim only (lighting uses flat face normals)
    vec3 nw = normal;
    vec4 wp;
    #ifdef USE_INSTANCING
      nw = mat3(instanceMatrix) * nw;
      wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
    #else
      wp = modelMatrix * vec4(p, 1.0);
    #endif
    vNW = normalize(mat3(modelMatrix) * nw);
    vViewW = normalize(cameraPosition - wp.xyz);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uLeaf;
  uniform vec3 uRim;
  uniform float uRimStr;
  varying vec3 vNW;
  varying vec3 vViewW;
  varying vec3 vLP;
  varying float vOcc;

  float clumps(vec3 p) {
    float a = sin(p.x * 2.6 + 0.3) * sin(p.y * 2.9) * sin(p.z * 3.1 + 1.1);
    float b = sin(p.x * 5.1 + 2.0) * sin(p.z * 4.7) * sin(p.y * 4.3 + 0.7);
    return (a * 0.6 + b * 0.4) * 0.5 + 0.5;
  }

  void main() {
    float c = clumps(vLP);
    // painterly multi-green: warm yellow-green mounds, cooler deep-green recesses
    vec3 warm = uLeaf * 1.12;
    vec3 cool = uLeaf * 0.78;
    vec3 albedo = mix(cool, warm, smoothstep(0.25, 0.85, c)) * vOcc;
    // rim folded into albedo (MeshToon has no csm_Emissive) — lightens the edge
    float fres = pow(1.0 - max(dot(normalize(vNW), normalize(vViewW)), 0.0), 3.0);
    albedo += uRim * fres * uRimStr;
    csm_DiffuseColor = vec4(albedo, 1.0);
  }
`;

function makeLeafMat(color: string, gradientMap: DataTexture) {
  const mat = new CustomShaderMaterial({
    baseMaterial: MeshToonMaterial,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: 0.18 },
      uLeaf: { value: new Color(color) },
      uRim: { value: new Color("#fff1cf") },
      uRimStr: { value: 0.45 },
    },
    gradientMap,
  });
  (mat as unknown as { flatShading: boolean }).flatShading = true;
  return mat;
}

export default function StylizedTrees({
  trees,
  pines,
  bushes,
  season,
}: {
  trees: Placed[];
  pines: Placed[];
  bushes: Placed[];
  season: string;
}) {
  const geos = useMemo(
    () => ({
      decid: DECIDUOUS.map(puffCanopy),
      pine: PINES.map(puffCanopy),
      bush: BUSHES.map(puffCanopy),
      decidTrunk: trunkGeo(0.22, 0.36, 2.7),
      pineTrunk: trunkGeo(0.18, 0.28, 2.4),
    }),
    [],
  );

  const gradientMap = useMemo(() => makeToonGradient([55, 120, 195, 255]), []);
  const mats = useMemo(
    () => ({
      leaf: makeLeafMat(LEAF.summer, gradientMap),
      pine: makeLeafMat(PINE, gradientMap),
      trunk: new MeshStandardMaterial({ color: TRUNK, roughness: 1, flatShading: true }),
    }),
    [gradientMap],
  );
  useEffect(() => {
    mats.leaf.uniforms.uLeaf.value.set(LEAF[season] ?? LEAF.summer);
  }, [season, mats]);
  useFrame((_, dt) => {
    mats.leaf.uniforms.uTime.value += dt;
    mats.pine.uniforms.uTime.value += dt;
  });

  const meshes = useMemo(() => {
    const out: InstancedMesh[] = [];
    const d = new Object3D();
    const build = (geo: BufferGeometry, mat: MeshStandardMaterial | CustomShaderMaterial, items: Placed[], scale: (p: Placed) => number) => {
      if (!items.length) return;
      const im = new InstancedMesh(geo, mat, items.length);
      items.forEach((p, i) => {
        d.position.set(p.x, 0, p.z);
        d.rotation.set(0, p.rot, 0);
        d.scale.setScalar(scale(p));
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      out.push(im);
    };

    const decidScale = (p: Placed) => 0.85 + p.s * 0.35;
    const buckets = (count: number, items: Placed[]) => {
      const b: Placed[][] = Array.from({ length: count }, () => []);
      items.forEach((p, i) => b[i % count].push(p));
      return b;
    };
    buckets(geos.decid.length, trees).forEach((items, v) => build(geos.decid[v], mats.leaf, items, decidScale));
    build(geos.decidTrunk, mats.trunk, trees, decidScale);

    const pineScale = (p: Placed) => 0.85 + p.s * 0.3;
    buckets(geos.pine.length, pines).forEach((items, v) => build(geos.pine[v], mats.pine, items, pineScale));
    build(geos.pineTrunk, mats.trunk, pines, pineScale);

    buckets(geos.bush.length, bushes).forEach((items, v) => build(geos.bush[v], mats.leaf, items, (p) => 0.7 + p.s * 0.5));
    return out;
  }, [geos, mats, trees, pines, bushes]);

  useEffect(
    () => () => {
      [...geos.decid, ...geos.pine, ...geos.bush, geos.decidTrunk, geos.pineTrunk].forEach((x) => x.dispose());
      gradientMap.dispose();
      Object.values(mats).forEach((x) => x.dispose());
      meshes.forEach((m) => m.dispose());
    },
    [geos, mats, gradientMap, meshes],
  );

  return (
    <group>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}
