"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { removeMany, removeRecord, saveRecord } from "@/features/finance/data";
import { useLife } from "@/features/life/LifeProvider";
import { completionLevel, computeHabitStats, isComplete, isDueOn, isPaused, scheduleAt } from "@/features/habits/streaks";
import { logId, type Habit } from "@/features/habits/types";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { FrictionSection } from "@/features/friction/ui/FrictionSection";
import { HabitDetail } from "@/features/habits/ui/HabitDetail";
import { HabitDialog } from "@/features/habits/ui/HabitDialog";
import { LogDialog } from "@/features/habits/ui/LogDialog";

const freqText = (h: Habit, today: string) => {
  const v = scheduleAt(h, today) ?? h.schedule[h.schedule.length - 1];
  if (!v) return "";
  return v.frequency === "daily" ? "Every day" : v.frequency === "weekly" ? `${v.weeklyTarget}× a week` : `${v.weekdays.length} days a week`;
};

export default function HabitsPage() {
  const { habits, logs, today, uid } = useLife();
  const [editing, setEditing] = useState<Habit | "new" | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [logFor, setLogFor] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const logOf = (h: Habit, d = today) => logs.find((l) => l.id === logId(h.id, d));
  const active = habits.filter((h) => h.status === "active");
  const dueToday = active.filter((h) => isDueOn(h, today));
  const doneCount = dueToday.filter((h) => isComplete(h, logOf(h))).length;
  const shown = habits.filter((h) => showArchived || h.status === "active");

  async function quickToggle(h: Habit, minimum = false) {
    setErr(null);
    const id = logId(h.id, today), l = logOf(h);
    try {
      if (l) await removeRecord(uid, "habitLogs", id);
      else { const now = nowMs(); await saveRecord(uid, "habitLogs", id, { id, ownerId: uid, habitId: h.id, date: today, value: null, note: "", ...(minimum ? { minimum: true } : {}), createdAt: now, updatedAt: now }); }
    } catch { setErr("Couldn't save that. Check your connection and try again."); }
  }
  async function patch(h: Habit, change: Partial<Habit>) {
    setErr(null);
    try { await saveRecord(uid, "habits", h.id, { ...h, ...change, updatedAt: nowMs() }); } catch { setErr("Couldn't update the habit. Try again."); }
  }
  const togglePause = (h: Habit) => patch(h, { pauses: isPaused(h) ? h.pauses.map((p) => (p.to === null ? { ...p, to: today } : p)) : [...h.pauses, { from: today, to: null }] });
  const detailHabit = habits.find((h) => h.id === detail);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold tracking-tight">Habits</h1><Button onClick={() => setEditing("new")}>Add habit</Button></div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}

      {active.length === 0 ? <Card><EmptyState title="No habits yet" body="Start with one small habit you could do even on a busy day. You can add a quantity, a weekly target or specific days." /></Card> : (<>
        <section aria-labelledby="today"><h2 id="today" className="text-lg font-semibold">Today <span className="text-sm font-normal text-muted">{dueToday.length ? `${doneCount} of ${dueToday.length} done` : "nothing due"}</span></h2>
          {dueToday.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing is scheduled for today. Rest counts too.</p> : (
            <ul className="mt-3 space-y-2">{dueToday.map((h) => {
              const l = logOf(h), done = isComplete(h, l), s = computeHabitStats(h, logs, today);
              return (<li key={h.id}><Card className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{h.name}</p><p className="text-xs text-muted">{h.target !== null ? `${l?.value ?? 0} of ${h.target}${h.unit ? " " + h.unit : ""}` : freqText(h, today)}{s.weekProgress ? ` · ${s.weekProgress.done} of ${s.weekProgress.target} this week` : ""}</p></div>
                {h.target === null ? <div className="flex shrink-0 flex-col gap-1.5">
                    <Button variant={done ? "secondary" : "primary"} aria-pressed={done} onClick={() => quickToggle(h)}>{done ? (completionLevel(h, l) === "minimum" ? "✓ Minimum day · Undo" : "✓ Done · Undo") : "Mark done"}</Button>
                    {!done && h.minimum && <Button variant="secondary" onClick={() => quickToggle(h, true)}>Minimum: {h.minimum.label}</Button>}</div>
                  : <Button variant={done ? "secondary" : "primary"} onClick={() => setLogFor(h)}>{done ? (completionLevel(h, l) === "minimum" ? "✓ Minimum · Edit" : "✓ Edit") : l ? "Update" : "Log"}</Button>}
              </Card></li>); })}</ul>)}
        </section>
      </>)}

      {habits.length > 0 && <FrictionSection onEdit={(h) => setEditing(h)} />}

      {habits.length > 0 && (
        <section aria-labelledby="all"><div className="flex items-center justify-between"><h2 id="all" className="text-lg font-semibold">All habits</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />Show archived</label></div>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">{shown.map((h) => {
            const s = computeHabitStats(h, logs, today);
            return (<li key={h.id}><Card>
              <div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{h.name}</h3><p className="text-xs text-muted">{h.category} · {freqText(h, today)}</p></div>
                {h.status === "archived" ? <Badge>Archived</Badge> : isPaused(h) ? <Badge>Paused</Badge> : null}</div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><dt className="text-xs text-muted">Streak</dt><dd className="font-semibold">{s.currentStreak} {s.unit}</dd></div><div><dt className="text-xs text-muted">Longest</dt><dd className="font-semibold">{s.longestStreak} {s.unit}</dd></div><div><dt className="text-xs text-muted">30 days</dt><dd className="font-semibold">{s.rate === null ? "—" : `${s.rate}%`}</dd></div></dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setDetail(h.id)}>Calendar</Button><Button variant="secondary" onClick={() => setEditing(h)}>Edit</Button>
                {h.status === "active" && <Button variant="ghost" onClick={() => togglePause(h)}>{isPaused(h) ? "Resume" : "Pause"}</Button>}
                <Button variant="ghost" onClick={() => patch(h, { status: h.status === "active" ? "archived" : "active" })}>{h.status === "active" ? "Archive" : "Restore"}</Button>
                <Button variant="ghost" className="text-danger" onClick={() => setDeleting(h)}>Delete</Button>
              </div></Card></li>); })}</ul></section>)}

      {editing && <HabitDialog habit={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {detailHabit && <HabitDetail habit={detailHabit} onClose={() => setDetail(null)} />}
      {logFor && <LogDialog habit={logFor} date={today} existing={logOf(logFor)} onClose={() => setLogFor(null)} />}
      {deleting && <ConfirmDialog title="Delete this habit?" body="The habit and all its history are removed. Archive it instead if you may want the history later." confirmLabel="Delete habit"
        onClose={() => setDeleting(null)} onConfirm={async () => {
          try { await removeMany(uid, "Delete habit", [...logs.filter((l) => l.habitId === deleting.id).map((l) => ({ name: "habitLogs" as const, id: l.id })), { name: "habits" as const, id: deleting.id }]); }
          catch { setErr("Couldn't delete everything. Try again."); } setDeleting(null); }} />}
    </div>
  );
}
