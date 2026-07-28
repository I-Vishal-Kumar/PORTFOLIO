"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector2,
  Vector3,
  Color,
  PlaneGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  DoubleSide,
} from "three";
import {
  rng,
  makeCards,
  FOOTPRINT,
  TRUNKS,
  BRANCHES,
  cardGeo,
  branchLowGeo,
  branchTipGeo,
  type TreeSpot,
} from "@/lib/world/cardTree";
import { getBlossomAlpha, getPetalSprite, getSnowSprite, getBarkTextures } from "./leafTexture";

/**
 * SAKURA — Japanese cherry-blossom trees (spring only). Approved recipe: dense
 * blossom-card canopies (NO solid core — shell + shadowed inner cards) on a REAL
 * branch structure. The species-agnostic skeleton (variants, trunks, branches,
 * card scatter) now lives in `lib/world/cardTree.ts`, shared with AutumnTrees;
 * this file only adds sakura's colour, blossom alpha, and fallen-petal presentation.
 *
 * Ground presentation: a soft petal-carpet disc + INDIVIDUAL petals scattered
 * flat on the ground under each tree. In spring, GardenEnvironment also converts
 * half the green trees into sakura via the `spots` prop so spring reads
 * sakura-dominant.
 */

export interface SakuraSpot extends TreeSpot {}

/** Approx canopy footprint radius per variant — re-exported for GardenEnvironment. */
export const SAKURA_FOOTPRINT = FOOTPRINT;

// Standalone specimens (extras beyond the converted green trees), seeded
// independently of the main layout stream. Variant mix: one grand, one broad.
export const SAKURA_SPOTS: SakuraSpot[] = (() => {
  const r = rng(0x5aa10a);
  const variants = [2, 1, 0, 3, 0];
  const out: SakuraSpot[] = [];
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    const rad = 16 + Math.sqrt(r()) * 32;
    out.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, rot: r() * Math.PI * 2, s: 0.85 + r() * 0.4, v: variants[i] });
  }
  return out;
})();

interface GroundPetal {
  pos: [number, number, number];
  rot: number;
  tilt: number;
  scale: number;
  color: number;
}

// Individual fallen petals lying on the ground under each tree — denser near the
// trunk, thinning outward past the canopy edge.
const PETAL_COLORS = ["#ffd6e6", "#f8bcd6", "#f0a4c6", "#fdeaf2"];

function makeGroundPetals(spots: SakuraSpot[]): GroundPetal[] {
  const r = rng(0x9e7a15);
  const out: GroundPetal[] = [];
  for (const t of spots) {
    const fp = SAKURA_FOOTPRINT[t.v] * t.s;
    const n = Math.round(38 + fp * 16);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.pow(r(), 0.65) * (fp + 0.9);
      out.push({
        pos: [t.x + Math.cos(a) * rad, 0.015 + r() * 0.02, t.z + Math.sin(a) * rad],
        rot: r() * Math.PI * 2,
        tilt: (r() - 0.5) * 0.5,
        scale: 0.65 + r() * 0.75,
        color: (r() * PETAL_COLORS.length) | 0,
      });
    }
  }
  return out;
}

const petalGeo = (() => {
  const g = new PlaneGeometry(0.15, 0.15);
  g.rotateX(-Math.PI / 2);
  return g;
})();

// Cherry bark: procedural colour + normal map (ridges + horizontal lenticels),
// smooth-shaded so the irregular trunk reads round.
const bark = getBarkTextures("cherry");
const barkMat = new MeshStandardMaterial({
  map: bark.color,
  normalMap: bark.normal,
  normalScale: new Vector2(0.9, 0.9),
  roughness: 1,
  metalness: 0,
});
const carpetMat = new MeshBasicMaterial({
  map: getSnowSprite(), // soft radial disc
  color: "#f0a8c8",
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -4,
});
const carpetGeo = (() => {
  const g = new PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
})();

let _cardMat: MeshStandardMaterial | null = null;
function cardMaterial() {
  if (!_cardMat) {
    _cardMat = new MeshStandardMaterial({
      alphaMap: getBlossomAlpha(),
      alphaTest: 0.4,
      side: DoubleSide,
      roughness: 0.9,
      metalness: 0,
    });
  }
  return _cardMat;
}

let _petalMat: MeshStandardMaterial | null = null;
function petalMaterial() {
  if (!_petalMat) {
    _petalMat = new MeshStandardMaterial({
      map: getPetalSprite(),
      alphaTest: 0.3,
      side: DoubleSide,
      roughness: 1,
      metalness: 0,
    });
  }
  return _petalMat;
}

const BLOSSOM = new Color("#f6c4da"); // pale sakura pink (shade multiplies it)

export default function Sakura({ spots }: { spots: SakuraSpot[] }) {
  const cardsRef = useRef<InstancedMesh>(null);
  const petalsRef = useRef<InstancedMesh>(null);
  const cards = useMemo(() => makeCards(spots, 0xb1055f), [spots]);
  const groundPetals = useMemo(() => makeGroundPetals(spots), [spots]);

  useLayoutEffect(() => {
    const mesh = cardsRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    const q1 = new Quaternion();
    const q2 = new Quaternion();
    const zAxis = new Vector3(0, 0, 1);
    const nv = new Vector3();
    cards.forEach((p, i) => {
      d.position.set(p.pos[0], p.pos[1], p.pos[2]);
      nv.set(p.nrm[0], p.nrm[1], p.nrm[2]).normalize();
      q1.setFromUnitVectors(zAxis, nv);
      q2.setFromAxisAngle(nv, p.spin);
      d.quaternion.multiplyQuaternions(q2, q1);
      d.scale.setScalar(p.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      c.copy(BLOSSOM).multiplyScalar(p.shade);
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cards]);

  useLayoutEffect(() => {
    const mesh = petalsRef.current;
    if (!mesh) return;
    const d = new Object3D();
    const c = new Color();
    const palette = PETAL_COLORS.map((h) => new Color(h));
    groundPetals.forEach((p, i) => {
      d.position.set(p.pos[0], p.pos[1], p.pos[2]);
      d.rotation.set(p.tilt * 0.4, p.rot, p.tilt);
      d.scale.setScalar(p.scale);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      mesh.setColorAt(i, c.copy(palette[p.color]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [groundPetals]);

  return (
    <group>
      {spots.map((t, i) => {
        const fp = SAKURA_FOOTPRINT[t.v] * t.s;
        return (
          <group key={i} position={[t.x, 0, t.z]} rotation={[0, t.rot, 0]} scale={t.s}>
            <mesh geometry={TRUNKS[t.v]} material={barkMat} />
            {BRANCHES[t.v].map((b, k) => (
              <group key={`br${k}`}>
                <mesh geometry={branchLowGeo} material={barkMat} position={b.low.pos} quaternion={b.low.quat} scale={[b.low.thick, b.low.len, b.low.thick]} />
                <mesh geometry={branchTipGeo} material={barkMat} position={b.tip.pos} quaternion={b.tip.quat} scale={[b.tip.thick, b.tip.len, b.tip.thick]} />
                {b.twig && (
                  <mesh geometry={branchTipGeo} material={barkMat} position={b.twig.pos} quaternion={b.twig.quat} scale={[b.twig.thick, b.twig.len, b.twig.thick]} />
                )}
              </group>
            ))}
            {/* soft fallen-petal carpet (individual petals scattered on top of it) */}
            <mesh
              geometry={carpetGeo}
              material={carpetMat}
              position={[0.3 / t.s, 0.012, 0.2 / t.s]}
              scale={[(fp * 2.1) / t.s, 1, (fp * 1.85) / t.s]}
              renderOrder={1}
            />
          </group>
        );
      })}
      <instancedMesh key={`c${cards.length}`} ref={cardsRef} args={[cardGeo, cardMaterial(), cards.length]} frustumCulled={false} />
      <instancedMesh key={`p${groundPetals.length}`} ref={petalsRef} args={[petalGeo, petalMaterial(), groundPetals.length]} frustumCulled={false} />
    </group>
  );
}
