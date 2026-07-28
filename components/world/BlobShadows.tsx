"use client";

import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  type Texture,
} from "three";

/**
 * Bruno-style fake shadows (WORLD_FIX_PLAN §5). No shadow maps (locked off):
 * every object gets a soft radial "blob" decal on the ground — the single trick
 * that makes a flat-colour low-poly world read as lit (bruno-simon.com ships with
 * zero real lights). Rules applied from his case study:
 *  - shadow colour = a darker, MORE saturated version of the ground green —
 *    never grey/black;
 *  - blobs are slightly offset along one fixed fake-sun direction so they read
 *    as cast, not stuck-on;
 *  - all static blobs = ONE InstancedMesh (1 draw call); the kart gets its own
 *    little quad that tracks it.
 */

let blobTex: CanvasTexture | null = null;
function getBlobTexture(): Texture {
  if (blobTex) return blobTex;
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.55, "rgba(255,255,255,0.42)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  blobTex = new CanvasTexture(c);
  return blobTex;
}

const blobGeo = (() => {
  const g = new PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
})();

// Fixed fake-sun offset (matches the LIGHTING sunDir family): shadows fall
// slightly toward -x/+z.
const OFF_X = -0.068;
const OFF_Z = 0.188;

const SHADOW_COLOR = "#26401c"; // dark saturated meadow green (never grey)

export interface Blob {
  x: number;
  z: number;
  rx: number;
  rz?: number;
  rot?: number;
}

function makeBlobMaterial(opacity: number) {
  return new MeshBasicMaterial({
    map: getBlobTexture(),
    color: SHADOW_COLOR,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
}

export default function BlobShadows({ items, opacity = 0.4 }: { items: Blob[]; opacity?: number }) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useMemo(() => makeBlobMaterial(opacity), [opacity]);
  useLayoutEffect(() => () => mat.dispose(), [mat]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const d = new Object3D();
    items.forEach((it, i) => {
      const rz = it.rz ?? it.rx;
      const avg = (it.rx + rz) / 2;
      d.position.set(it.x + OFF_X * avg, 0.02, it.z + OFF_Z * avg);
      d.rotation.set(0, it.rot ?? 0, 0);
      d.scale.set(it.rx * 2, 1, rz * 2);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [items]);

  return <instancedMesh ref={ref} args={[blobGeo, mat, items.length]} frustumCulled={false} renderOrder={1} />;
}

/** Soft moving shadow tracking the kart (posRef = [x, z], updated per frame). */
export function KartShadow({ posRef }: { posRef: MutableRefObject<[number, number]> }) {
  const ref = useRef<Mesh>(null);
  const mat = useMemo(() => makeBlobMaterial(0.38), []);
  useLayoutEffect(() => () => mat.dispose(), [mat]);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const [x, z] = posRef.current;
    m.position.set(x + OFF_X * 1.4, 0.03, z + OFF_Z * 1.4);
  });
  return <mesh ref={ref} geometry={blobGeo} material={mat} scale={[3.6, 1, 2.8]} renderOrder={1} frustumCulled={false} />;
}
