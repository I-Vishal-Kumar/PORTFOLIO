"use client";

import { useEffect, useRef } from "react";

export interface DriveControls {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
}

const KEY_MAP: Record<string, keyof DriveControls> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  Space: "brake",
};

const EMPTY = (): DriveControls => ({
  forward: false,
  back: false,
  left: false,
  right: false,
  brake: false,
});

/**
 * Minimal window-level keyboard state for driving.
 *
 * Returns a stable ref whose `.current` is read inside the physics step — it
 * never triggers React re-renders. We deliberately avoid drei's
 * `<KeyboardControls>` here to sidestep any react-context bridging across the
 * R3F canvas boundary: this is the make-or-break reliability spike, so input
 * must be bulletproof. `R` triggers the optional reset callback.
 */
export function useDriveControls(onReset?: () => void) {
  const controls = useRef<DriveControls>(EMPTY());
  const onResetRef = useRef(onReset);
  onResetRef.current = onReset;

  useEffect(() => {
    const setKey = (code: string, value: boolean) => {
      const action = KEY_MAP[code];
      if (action) controls.current[action] = value;
    };
    const handleDown = (e: KeyboardEvent) => {
      // Stop the page (Lenis/browser) from scrolling on arrows/space.
      if (e.code in KEY_MAP || e.code === "KeyR") e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyR") {
        onResetRef.current?.();
        return;
      }
      setKey(e.code, true);
    };
    const handleUp = (e: KeyboardEvent) => setKey(e.code, false);
    // Release everything if focus leaves the window (avoids "stuck" keys).
    const handleBlur = () => {
      controls.current = EMPTY();
    };

    window.addEventListener("keydown", handleDown);
    window.addEventListener("keyup", handleUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleDown);
      window.removeEventListener("keyup", handleUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  return controls;
}
