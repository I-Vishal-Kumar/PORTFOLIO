"use client";

import { useEffect, useMemo } from "react";
import { BackSide, Color, ShaderMaterial } from "three";

/**
 * Per-season gradient sky dome. A large BackSide sphere with a 3-stop vertical
 * gradient (bottom → horizon → top) painted by direction, so each season gets
 * its own sky (golden-hour amber horizon, cold winter blue, pink spring dusk…).
 *
 * Colours come from the season config in ExploreSandbox. Dark + rich to match
 * DESIGN_SPEC; the horizon stop is the brightest band and should match the fog
 * colour so distant ground melts into the sky.
 */
export default function SeasonSky({ top, horizon, bottom }: { top: string; horizon: string; bottom: string }) {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        uniforms: {
          uTop: { value: new Color(top) },
          uHorizon: { value: new Color(horizon) },
          uBottom: { value: new Color(bottom) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform vec3 uBottom;
          void main() {
            float t = vDir.y;                       // -1 (down) .. 1 (up)
            float up = smoothstep(0.0, 0.32, t);    // thinner horizon band → clearer sky
            float down = smoothstep(0.0, 0.45, -t);
            vec3 col = mix(mix(uHorizon, uTop, up), uBottom, down);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  );

  useEffect(() => {
    (mat.uniforms.uTop.value as Color).set(top);
    (mat.uniforms.uHorizon.value as Color).set(horizon);
    (mat.uniforms.uBottom.value as Color).set(bottom);
  }, [mat, top, horizon, bottom]);
  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[300, 32, 16]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}
