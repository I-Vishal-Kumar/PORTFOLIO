"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import CustomShaderMaterial from "three-custom-shader-material/vanilla";
import { Color, MeshStandardMaterial, RingGeometry } from "three";

/**
 * THE SEA — the garden is an island (Bruno's folio-2025 is too). A flat water
 * ring from the shore to the horizon, coloured per season, with two layers of
 * slow-scrolling value-noise "sparkle bands" (his WaterSurface ripple idea in
 * one cheap pass) + lightening toward the shore. Meets the sandy shore that
 * terrainHeight slopes under it. No reflections, no depth — flat and stylized.
 */

const VERT = /* glsl */ `
  varying vec2 vP;
  void main() { vP = position.xz; }
`;
const FRAG = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform float uTime;
  varying vec2 vP;
  float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    float r = length(vP);
    // shallow near the shore → deep toward the horizon
    vec3 col = mix(uShallow, uDeep, smoothstep(86.0, 160.0, r));
    // two slow counter-scrolling noise layers → glinting bands
    float n1 = vnoise(vP * 0.055 + vec2(uTime * 0.045, uTime * 0.03));
    float n2 = vnoise(vP * 0.11 - vec2(uTime * 0.03, uTime * 0.055));
    float band = smoothstep(0.58, 0.72, n1 * 0.6 + n2 * 0.4);
    col += uShallow * band * 0.18;
    // soft foam line where the water meets the sand
    col = mix(col, vec3(0.94, 0.96, 0.94), smoothstep(84.5, 82.5, r) * 0.5);
    csm_DiffuseColor = vec4(col, 1.0);
  }
`;

export default function Sea({ deep, shallow }: { deep: string; shallow: string }) {
  const geo = useMemo(() => {
    const g = new RingGeometry(82, 460, 96, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new CustomShaderMaterial({
        baseMaterial: MeshStandardMaterial,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uDeep: { value: new Color(deep) },
          uShallow: { value: new Color(shallow) },
          uTime: { value: 0 },
        },
        roughness: 0.4,
        metalness: 0,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    mat.uniforms.uDeep.value.set(deep);
    mat.uniforms.uShallow.value.set(shallow);
  }, [deep, shallow, mat]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt;
  });

  return <mesh geometry={geo} material={mat} position={[0, -1.1, 0]} />;
}
