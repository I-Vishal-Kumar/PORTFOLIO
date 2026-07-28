"use client";

import { useEffect } from "react";
import { useSeason } from "@/components/providers/SeasonProvider";
import { initAudio, isReady, setSeasonAmbience, setMuted, setBlurMute } from "@/lib/world/audio";

/**
 * AUDIO MANAGER — headless. Boots the Howler layer on the first user gesture
 * (browser autoplay policy), keeps the ambient bed in sync with the season,
 * applies the mute toggle, and mutes while the tab is backgrounded.
 */
export default function AudioManager({ muted }: { muted: boolean }) {
  const { season } = useSeason();

  // Boot on first gesture, then set the season ambience.
  useEffect(() => {
    const boot = () => {
      initAudio();
      setSeasonAmbience(season);
      window.removeEventListener("pointerdown", boot);
      window.removeEventListener("keydown", boot);
    };
    window.addEventListener("pointerdown", boot);
    window.addEventListener("keydown", boot);
    return () => {
      window.removeEventListener("pointerdown", boot);
      window.removeEventListener("keydown", boot);
    };
    // season intentionally read fresh inside boot; effect runs once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Crossfade ambience when the season changes.
  useEffect(() => {
    if (isReady()) setSeasonAmbience(season);
  }, [season]);

  // Apply mute toggle.
  useEffect(() => {
    setMuted(muted);
  }, [muted]);

  // Mute while the tab is hidden/blurred (don't clobber the user's choice).
  useEffect(() => {
    const onVis = () => setBlurMute(document.hidden);
    const onBlur = () => setBlurMute(true);
    const onFocus = () => setBlurMute(false);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return null;
}
