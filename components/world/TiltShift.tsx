"use client";

import { Effect } from "postprocessing";
import { Uniform } from "three";
import { wrapEffect } from "@react-three/postprocessing";

/**
 * TILT-SHIFT — the "diorama" lens. Bruno's `cheapDOF`: blur the top & bottom of
 * the frame by SCREEN-Y distance from center (not real depth), so the low-poly
 * world reads as a precious miniature instead of a game. Plus a soft vignette.
 * Cheap 8-tap ring blur scaled by the band strength. (Port of
 * reference/folio-2025 sources/Game/Passes/cheapDOF.js — MIT, Bruno Simon.)
 */
const fragment = /* glsl */ `
  uniform float uStart;
  uniform float uEnd;
  uniform float uMaxBlur;
  uniform float uVignette;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    // 0 at the vertical center → 1 at top/bottom edges
    float d = abs(uv.y - 0.5) * 2.0;
    float strength = smoothstep(uStart, uEnd, d);

    vec3 sum = inputColor.rgb;
    float r = strength * uMaxBlur;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.78539816; // 2π/8
      vec2 off = vec2(cos(a), sin(a)) * texelSize * r;
      sum += texture(inputBuffer, uv + off).rgb;
    }
    sum /= 9.0;

    vec3 color = mix(inputColor.rgb, sum, strength);
    float vig = smoothstep(1.05, 0.35, length(uv - vec2(0.5)));
    color *= mix(1.0, vig, uVignette);

    outputColor = vec4(color, inputColor.a);
  }
`;

export interface TiltShiftOptions {
  start?: number; // band edge where blur begins (0 = center … 1 = edge)
  end?: number; // band edge where blur is full
  maxBlur?: number; // max blur radius in texels
  vignette?: number; // 0..1 corner darkening
}

class TiltShiftEffectImpl extends Effect {
  constructor({ start = 0.34, end = 0.72, maxBlur = 3.4, vignette = 0.32 }: TiltShiftOptions = {}) {
    super("TiltShiftEffect", fragment, {
      uniforms: new Map<string, Uniform<number>>([
        ["uStart", new Uniform(start)],
        ["uEnd", new Uniform(end)],
        ["uMaxBlur", new Uniform(maxBlur)],
        ["uVignette", new Uniform(vignette)],
      ]),
    });
  }
}

export const TiltShift = wrapEffect(TiltShiftEffectImpl);
