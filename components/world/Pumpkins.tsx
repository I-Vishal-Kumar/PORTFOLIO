"use client";

import { useLayoutEffect, useRef } from "react";
import {
  InstancedMesh,
  Object3D,
  Color,
  Vector3,
  SphereGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
} from "three";

/**
 * PUMPKINS — a tasteful autumn garnish (not decoration spam). Procedural gourds:
 * a flattened, ribbed sphere + a short bent stem, orange with per-fruit tone
 * variation. Placed in small clusters at a few vignettes by GardenEnvironment;
 * autumn only. Instanced: all bodies = 1 draw call, all stems = 1 draw call.
 */

export interface PumpkinSpot {
  x: number;
  z: number;
  rot: number;
  scale: number;
  tone: number; // 0..1 → deep-orange … light-orange
}

// Flattened, ribbed body: sphere squashed on Y with ~10 vertical ribs, base at y=0.
const bodyGeo = (() => {
  const g = new SphereGeometry(0.5, 20, 14);
  const pos = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const lon = Math.atan2(v.z, v.x);
    const rib = 0.9 + 0.1 * Math.cos(lon * 10); // 10 gentle ribs
    v.x *= rib;
    v.z *= rib;
    v.y *= 0.72; // squash
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.translate(0, 0.36, 0); // sit on the ground
  return g;
})();

// Short stem, slightly tapered + tilted, sitting on the crown.
const stemGeo = (() => {
  const g = new CylinderGeometry(0.03, 0.055, 0.2, 6);
  g.translate(0, 0.1, 0);
  g.rotateZ(0.28);
  g.translate(0, 0.68, 0);
  return g;
})();

const bodyMat = new MeshStandardMaterial({ roughness: 0.72, metalness: 0, flatShading: false });
const stemMat = new MeshStandardMaterial({ color: "#6f6a34", roughness: 1, metalness: 0 });

const DEEP = new Color("#c2551f");
const LIGHT = new Color("#e88a3c");

export default function Pumpkins({ spots }: { spots: PumpkinSpot[] }) {
  const bodyRef = useRef<InstancedMesh>(null);
  const stemRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const stem = stemRef.current;
    if (!body || !stem) return;
    const d = new Object3D();
    const c = new Color();
    spots.forEach((p, i) => {
      d.position.set(p.x, 0, p.z);
      d.rotation.set(0, p.rot, 0);
      d.scale.setScalar(p.scale);
      d.updateMatrix();
      body.setMatrixAt(i, d.matrix);
      stem.setMatrixAt(i, d.matrix);
      body.setColorAt(i, c.copy(DEEP).lerp(LIGHT, p.tone));
    });
    body.instanceMatrix.needsUpdate = true;
    stem.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
  }, [spots]);

  return (
    <group>
      <instancedMesh key={`pb${spots.length}`} ref={bodyRef} args={[bodyGeo, bodyMat, spots.length]} frustumCulled={false} />
      <instancedMesh key={`ps${spots.length}`} ref={stemRef} args={[stemGeo, stemMat, spots.length]} frustumCulled={false} />
    </group>
  );
}
