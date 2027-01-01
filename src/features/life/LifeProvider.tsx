"use client";
import { nowMs } from "@/lib/clock";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { subscribeCol } from "@/features/finance/data";
import { todayKey, type DateKey } from "@/features/habits/keys";
import type { Habit, HabitLog } from "@/features/habits/types";
import type { LifeGoal } from "@/features/goals/types";
import type { Activity } from "@/features/activities/types";
import type { Note } from "@/features/notes/types";
import type { Obstacle } from "@/features/friction/types";
import type { Review } from "@/features/review/types";

interface LifeState { activities: Activity[]; habits: Habit[]; logs: HabitLog[]; goals: LifeGoal[]; notes: Note[]; obstacles: Obstacle[]; reviews: Review[]; loading: boolean; error: string | null; uid: string; timezone: string; today: DateKey }
const Ctx = createContext<LifeState | null>(null);
export const useLife = () => { const v = useContext(Ctx); if (!v) throw new Error("useLife outside LifeProvider"); return v; };

export function LifeProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const uid = user!.uid;
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [logs, setLogs] = useState<HabitLog[] | null>(null);
  const [goals, setGoals] = useState<LifeGoal[] | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [obstacles, setObstacles] = useState<Obstacle[] | null>(null);
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(() => nowMs());

  useEffect(() => {
    const fail = () => setError("We couldn't load your habits and goals. Check your connection and refresh.");
    const subs = [subscribeCol<Activity>(uid, "activities", setActivities, () => { setActivities([]); setError("Activities couldn't load. Check that the latest Firestore rules are deployed."); }), subscribeCol<Habit>(uid, "habits", setHabits, fail), subscribeCol<HabitLog>(uid, "habitLogs", setLogs, fail), subscribeCol<LifeGoal>(uid, "lifeGoals", setGoals, fail), subscribeCol<Note>(uid, "notes", setNotes, fail), subscribeCol<Obstacle>(uid, "obstacles", setObstacles, fail), subscribeCol<Review>(uid, "reviews", setReviews, fail)];
    return () => subs.forEach((u) => u());
  }, [uid]);
  // Re-evaluate "today" when the app stays open past midnight.
  useEffect(() => { const t = setInterval(() => setTick(nowMs()), 60_000); return () => clearInterval(t); }, []);

  const timezone = profile?.timezone ?? "Africa/Lagos";
  const value = useMemo<LifeState>(() => ({
    activities: activities ?? [], habits: habits ?? [], logs: logs ?? [], goals: goals ?? [], notes: notes ?? [], obstacles: obstacles ?? [], reviews: reviews ?? [], loading: activities === null || habits === null || logs === null || goals === null || notes === null || obstacles === null || reviews === null, error, uid, timezone, today: todayKey(tick, timezone),
  }), [activities, habits, logs, goals, notes, obstacles, reviews, error, uid, timezone, tick]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
