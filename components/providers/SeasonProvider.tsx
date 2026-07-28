"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  type Season,
  type VisibleSeason,
  currentSeason,
  SEASON_META,
} from "@/lib/seasons";

interface SeasonContextValue {
  season: Season;
  setSeason: (s: Season) => void;
  /** Whether Monsoon (the hidden 5th season) has been unlocked. */
  monsoonUnlocked: boolean;
  unlockMonsoon: () => void;
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

const STORAGE_KEY = "garden:monsoon-unlocked";

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  // Render a stable season on the server to avoid hydration mismatch, then
  // resolve the real season (by month) on mount.
  const [season, setSeasonState] = useState<Season>("summer");
  const [monsoonUnlocked, setMonsoonUnlocked] = useState(false);

  useEffect(() => {
    setSeasonState(currentSeason());
    if (typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY) === "1") {
      setMonsoonUnlocked(true);
    }
  }, []);

  // Reflect the active season onto <html data-theme> so CSS variables swap.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", season);
  }, [season]);

  const setSeason = useCallback((s: Season) => setSeasonState(s), []);

  const unlockMonsoon = useCallback(() => {
    setMonsoonUnlocked(true);
    if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, "1");
    setSeasonState("monsoon");
  }, []);

  const value = useMemo<SeasonContextValue>(
    () => ({ season, setSeason, monsoonUnlocked, unlockMonsoon }),
    [season, setSeason, monsoonUnlocked, unlockMonsoon],
  );

  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>;
}

export function useSeason() {
  const ctx = useContext(SeasonContext);
  if (!ctx) throw new Error("useSeason must be used within <SeasonProvider>");
  return ctx;
}

export { SEASON_META };
export type { Season, VisibleSeason };
