"use client";

import { forwardRef, useMemo, useLayoutEffect } from "react";
import { Effect } from "postprocessing";
import { Uniform, Color } from "three";

/**
 * COLOR GRADE — the cheap "cinematic / graded photo" pass that pushes our
 * real-lit world toward Bruno's authored look WITHOUT re-shading every material.
 * Three moves, per season:
 *  - COLOURED SHADOWS: tint the darker pixels toward a season shadow hue (lilac,
 *    steel-blue, violet…) instead of leaving them neutral grey — his single
 *    biggest "graded" ingredient, done screen-space.
 *  - gentle saturation lift + a mild contrast S-curve so colours pop.
 * Screen-space per-pixel (no neighbour taps) so it merges cheaply with Bloom.
 */
const fragment = /* glsl */ `
  uniform vec3 uShadowTint;
  uniform float uShadowStr;
  uniform float uSat;
  uniform float uContrast;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb;
    float luma = dot(c, vec3(0.299, 0.587, 0.114));
    // coloured shadows: shift the dark end toward the season hue (tint ~1 avg so
    // it recolours rather than darkens)
    float sw = 1.0 - smoothstep(0.0, 0.55, luma);
    c = mix(c, c * uShadowTint, sw * uShadowStr);
    // saturation around luma
    c = mix(vec3(luma), c, uSat);
    // gentle contrast around mid-grey
    c = (c - 0.5) * uContrast + 0.5;
    outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
  }
`;

export interface ColorGradeProps {
  tint: [number, number, number];
  str: number;
  sat: number;
  contrast: number;
}

class ColorGradeEffectImpl extends Effect {
  constructor() {
    super("ColorGradeEffect", fragment, {
      uniforms: new Map<string, Uniform<Color | number>>([
        ["uShadowTint", new Uniform(new Color(1, 1, 1))],
        ["uShadowStr", new Uniform(0.32)],
        ["uSat", new Uniform(1.12)],
        ["uContrast", new Uniform(1.05)],
      ]),
    });
  }
}

export const ColorGrade = forwardRef<ColorGradeEffectImpl, ColorGradeProps>(function ColorGrade({ tint, str, sat, contrast }, ref) {
  const effect = useMemo(() => new ColorGradeEffectImpl(), []);
  useLayoutEffect(() => {
    const u = effect.uniforms;
    (u.get("uShadowTint")!.value as Color).setRGB(tint[0], tint[1], tint[2]);
    u.get("uShadowStr")!.value = str;
    u.get("uSat")!.value = sat;
    u.get("uContrast")!.value = contrast;
  }, [effect, tint, str, sat, contrast]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
