"use client";

import { useMemo } from "react";
import { Tree } from "@dgreenheck/ez-tree";
import { Box3, type Object3D } from "three";

/**
 * All foliage generated in-app from ez-tree (@dgreenheck/ez-tree) presets —
 * real branching trees, pines, and bushes, no downloads.
 *
 * Each (preset, height, tint) is generated ONCE and cached at module scope
 * (generation is sync + a bit heavy), then cloned across the seeded placements
 * (clones share geometry/material → cheap). Leaf colour is driven per season by
 * `leaves.tint` in the preset JSON — so the same geometry recolours for every
 * season (green → orange → frost …) by generating one cached variant per
 * season tint. Pines are evergreen (one fixed tint).
 */

interface Placed {
  x: number;
  z: number;
  rot: number;
  s: number;
  tone: number;
}

const DECIDUOUS = ["Oak Medium", "Ash Medium", "Aspen Medium", "Aspen Large"];
const PINES = ["Pine Medium", "Pine Large"];
const BUSHES = ["Bush 1", "Bush 2", "Bush 3"];
const TREE_H = 7;
const PINE_H = 8.5;
const BUSH_H = 1.8;
const PINE_TINT = 0x3a6b40; // evergreen — same in every season

// Per-season leaf colour (the whole point of the JSON-driven approach).
const SEASON_TINT: Record<string, number> = {
  spring: 0x9ccc4f, // fresh yellow-green
  summer: 0x4e8a3c, // deep green
  autumn: 0xc8651b, // orange
  winter: 0xb8c9b0, // muted frost
  monsoon: 0x3e6b46, // dark wet green
};

interface Variant {
  tree: Tree;
  baseS: number;
  bminY: number;
}

// Module-level cache: each unique (preset|height|tint) is generated only once.
const cache = new Map<string, Variant>();
function getTree(preset: string, targetH: number, tint: number): Variant {
  const key = `${preset}|${targetH}|${tint}`;
  let v = cache.get(key);
  if (!v) {
    const tree = new Tree();
    tree.loadPreset(preset);
    tree.options.leaves.tint = tint;
    tree.generate();
    const box = new Box3().setFromObject(tree);
    const h = box.max.y - box.min.y || 1;
    v = { tree, baseS: targetH / h, bminY: box.min.y };
    cache.set(key, v);
  }
  return v;
}

export default function EzTrees({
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
  const tint = SEASON_TINT[season] ?? SEASON_TINT.summer;

  const placed = useMemo(() => {
    const out: Object3D[] = [];
    const place = (p: Placed, v: Variant, vary: number) => {
      const obj = v.tree.clone();
      const scale = v.baseS * vary;
      obj.scale.setScalar(scale);
      obj.position.set(p.x, -v.bminY * scale, p.z);
      obj.rotation.y = p.rot;
      out.push(obj);
    };
    trees.forEach((p, i) => place(p, getTree(DECIDUOUS[i % DECIDUOUS.length], TREE_H, tint), 0.78 + p.s * 0.32));
    pines.forEach((p, i) => place(p, getTree(PINES[i % PINES.length], PINE_H, PINE_TINT), 0.8 + p.s * 0.3));
    bushes.forEach((p, i) => place(p, getTree(BUSHES[i % BUSHES.length], BUSH_H, tint), 0.7 + p.s * 0.5));
    return out;
  }, [trees, pines, bushes, tint]);

  return (
    <group>
      {placed.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
    </group>
  );
}
