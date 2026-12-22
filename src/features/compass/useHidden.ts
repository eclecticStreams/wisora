"use client";
import { useCallback, useMemo, useState } from "react";
import { addDays, type DateKey } from "@/features/habits/keys";

/**
 * Dismissed/postponed Compass actions, remembered on this device only (localStorage). Each entry
 * hides an action until a date, then it returns on its own. Storage failure just means nothing is remembered.
 */
export function useCompassHidden(uid: string, today: DateKey) {
  const key = `wisora-compass-${uid}`;
  // Read once on mount (this runs only after sign-in, so there is no server render to mismatch).
  const [map, setMap] = useState<Record<string, DateKey>>(() => {
    if (typeof window === "undefined") return {};
    try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; }
  });
  const hidden = useMemo(() => new Set(Object.entries(map).filter(([, until]) => until > today).map(([id]) => id)), [map, today]);
  const hide = useCallback((id: string, days: number) => {
    const next = Object.fromEntries(Object.entries({ ...map, [id]: addDays(today, days) }).filter(([, until]) => until > today));
    setMap(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* optional */ }
  }, [map, today, key]);
  const clear = useCallback(() => { setMap({}); try { localStorage.removeItem(key); } catch { /* optional */ } }, [key]);
  return { hidden, hide, clear, count: hidden.size };
}
