"use client";
import { nowMs } from "@/lib/clock";
import { useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { loadReport } from "@/features/balance/load";
import { saveRecord } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { addDays } from "@/features/habits/keys";
import type { Habit } from "@/features/habits/types";
import { HabitDialog } from "@/features/habits/ui/HabitDialog";
import { useLife } from "@/features/life/LifeProvider";

const LEVEL = { unknown: "Not enough to tell yet", light: "Comfortable", balanced: "Workable", heavy: "Heavy right now" } as const;

export default function BalancePage() {
  const life = useLife(), fin = useFinance();
  const [editing, setEditing] = useState<Habit | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const r = useMemo(() => loadReport({ habits: life.habits, logs: life.logs, lifeGoals: life.goals, savings: fin.goals, transactions: fin.transactions, today: life.today, now: nowMs() }), [life.habits, life.logs, life.goals, fin.goals, fin.transactions, life.today]);
  const empty = !life.habits.length && !life.goals.length && !fin.goals.length;

  async function pause(kind: "goal" | "habit", id: string) {
    setErr(null);
    try {
      if (kind === "goal") { const g = life.goals.find((x) => x.id === id)!; await saveRecord(life.uid, "lifeGoals", id, { ...g, status: "paused", updatedAt: nowMs() }); }
      else { const h = life.habits.find((x) => x.id === id)!; await saveRecord(life.uid, "habits", id, { ...h, pauses: [...h.pauses, { from: life.today, to: addDays(life.today, 6) }], updatedAt: nowMs() }); }
    } catch { setErr("Couldn't make that change. Try again."); }
  }

  return (
    <div className="space-y-5">
      <div><h1 className="text-3xl font-bold tracking-tight">Life Load</h1><p className="mt-1 text-sm text-muted">Compares what you've taken on with what you've actually been doing, from your own records. It's a prompt to simplify, never a verdict.</p></div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
      {empty ? <Card><EmptyState title="Nothing to weigh yet" body="Add habits and goals and use them for a couple of weeks. This page then shows whether your plans and your follow-through line up." /></Card> : (<>
        <Card><p className="text-xs font-semibold uppercase tracking-wide text-muted">Right now</p><h2 className="mt-1 text-xl font-semibold">{LEVEL[r.level]}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
            <div><dt className="text-xs text-muted">Active habits</dt><dd className="text-lg font-bold">{r.activeHabits}</dd></div>
            <div><dt className="text-xs text-muted">Planned a week</dt><dd className="text-lg font-bold">{r.weeklyPlanned}</dd></div>
            <div><dt className="text-xs text-muted">Done a week (avg)</dt><dd className="text-lg font-bold">{r.weeklyDone ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted">Active goals</dt><dd className="text-lg font-bold">{r.activeGoals}</dd></div></dl>
          <p className="mt-2 text-xs text-muted">Done-a-week covers daily and selected-day habits over the last four weeks.</p></Card>

        {r.dueSoon.length > 0 && <Card><h2 className="font-semibold">Coming due in two weeks</h2><ul className="mt-2 space-y-1 text-sm">{r.dueSoon.map((d) => <li key={d.id}>{d.name} · {d.days < 0 ? `${-d.days} days late` : d.days === 0 ? "today" : `in ${d.days} day${d.days === 1 ? "" : "s"}`} <Badge>{d.kind === "saving" ? "savings goal" : "goal"}</Badge></li>)}</ul></Card>}

        {(r.level === "heavy" || r.struggling.length > 0 || r.pauseCandidates.length > 0) && (
          <Card><h2 className="font-semibold">Ways to lighten things</h2>
            {r.struggling.length > 0 && <div className="mt-3"><p className="text-sm font-medium">Habits completed less than half the time</p><p className="text-xs text-muted">A minimum version or lighter schedule often helps more than trying harder.</p>
              <ul className="mt-2 space-y-2">{r.struggling.map((s) => <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm"><span>{s.name} · {s.rate}%</span><Button variant="secondary" onClick={() => setEditing(life.habits.find((h) => h.id === s.id)!)}>Adjust</Button></li>)}</ul></div>}
            {r.pauseCandidates.length > 0 && <div className="mt-4"><p className="text-sm font-medium">Candidates to pause for now</p><p className="text-xs text-muted">Pausing keeps everything and removes the pressure. You can resume any time.</p>
              <ul className="mt-2 space-y-2">{r.pauseCandidates.map((c) => <li key={c.kind + c.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm"><span>{c.name}<span className="block text-xs text-muted">{c.why}</span></span><Button variant="secondary" onClick={() => pause(c.kind, c.id)}>{c.kind === "goal" ? "Pause goal" : "Pause 7 days"}</Button></li>)}</ul></div>}
            {r.highPriority >= 4 && <p className="mt-4 text-sm">Consider marking only two or three goals as high priority, so the label means something.</p>}
          </Card>)}
      </>)}
      {editing && <HabitDialog habit={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
