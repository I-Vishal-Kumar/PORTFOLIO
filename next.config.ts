import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // React Strict Mode double-mounts every component in dev (mount → unmount →
  // remount). For React Three Fiber that means the WebGL canvas is created,
  // immediately disposed (firing `webglcontextlost`), then recreated on every
  // mount — which churns/loses GPU contexts and breaks the 3D scene in dev.
  // It's a dev-only behaviour (production never double-mounts), so disabling it
  // is the standard fix for R3F-heavy apps. Re-enable if we want the extra
  // dev-only effect checks back and the 3D scenes prove resilient to it.
  reactStrictMode: false,
};

export default nextConfig;
