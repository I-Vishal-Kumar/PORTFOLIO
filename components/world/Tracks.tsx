"use client";

import { useEffect, type RefObject } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { initTracks, stampTrack, renderTracks } from "@/lib/world/tracks";

/**
 * TRACKS driver — stamps the kart's position into the tire-tracks render target
 * each frame and re-renders it. Headless (renders to an offscreen RT, not the
 * scene). The grass shader samples the RT to flatten tufts along your path.
 */
export default function Tracks({ posRef }: { posRef: RefObject<[number, number]> }) {
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    initTracks();
  }, []);

  useFrame(() => {
    const [x, z] = posRef.current;
    stampTrack(x, z);
    renderTracks(gl);
  });

  return null;
}
