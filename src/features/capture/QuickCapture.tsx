"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ActivityDialog } from "@/features/activities/ActivityDialog";
import { Button, EmptyState } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { saveRecord } from "@/features/finance/data";
import { TransactionDialog } from "@/features/finance/ui/TransactionDialog";
import { LifeGoalDialog } from "@/features/goals/ui/LifeGoalDialog";
import { completionLevel, isComplete, isDueOn } from "@/features/habits/streaks";
import { logId, type Habit } from "@/features/habits/types";
import { HabitDialog } from "@/features/habits/ui/HabitDialog";
import { LogDialog } from "@/features/habits/ui/LogDialog";
import { useLife } from "@/features/life/LifeProvider";
import { NoteDialog } from "@/features/notes/NoteDialog";
import type { NoteKind } from "@/features/notes/types";

type Mode =
  | { k: "activity" } | { k: "tx"; type: "expense" | "income" | "transfer" } | { k: "habitLog" } | { k: "habit" } | { k: "goal" } | { k: "note"; kind: NoteKind };

const ACTIONS: { label: string; mode: Mode }[] = [
  { label: "Activity", mode: { k: "activity" } },
  { label: "Expense", mode: { k: "tx", type: "expense" } }, { label: "Income", mode: { k: "tx", type: "income" } },
  { label: "Transfer or savings", mode: { k: "tx", type: "transfer" } }, { label: "Log a habit", mode: { k: "habitLog" } },
  { label: "New habit", mode: { k: "habit" } }, { label: "New goal", mode: { k: "goal" } },
  { label: "Note", mode: { k: "note", kind: "note" } }, { label: "Idea", mode: { k: "note", kind: "idea" } },
  { label: "Decision", mode: { k: "note", kind: "decision" } }, { label: "Reminder", mode: { k: "note", kind: "reminder" } },
];

/** One button, available on every signed-in screen, for the things people want to record in seconds. */
export function QuickCapture() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const close = () => { setMode(null); setOpen(false); };
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Quick capture" aria-haspopup="dialog"
        className="print:hidden fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-20 flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg hover:bg-primary-hover md:bottom-6 md:right-6">
        <Plus className="size-7" aria-hidden />
      </button>
      {open && !mode && (
        <Dialog title="Quick capture" onClose={() => setOpen(false)}>
          <ul className="grid grid-cols-2 gap-2">{ACTIONS.map((a) => (
            <li key={a.label}><Button variant="secondary" className="w-full" onClick={() => setMode(a.mode)}>{a.label}</Button></li>))}</ul>
        </Dialog>)}
      {mode?.k === "tx" && <TransactionDialog preset={{ type: mode.type }} onClose={close} />}
      {mode?.k === "activity" && <ActivityDialog onClose={close} />}
      {mode?.k === "habit" && <HabitDialog onClose={close} />}
      {mode?.k === "goal" && <LifeGoalDialog onClose={close} />}
      {mode?.k === "note" && <NoteDialog kind={mode.kind} onClose={close} />}
      {mode?.k === "habitLog" && <HabitLogSheet onClose={close} />}
    </>
  );
}

function HabitLogSheet({ onClose }: { onClose: () => void }) {
  const { habits, logs, today, uid } = useLife();
  const [logFor, setLogFor] = useState<Habit | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const due = habits.filter((h) => isDueOn(h, today));
  const logOf = (h: Habit) => logs.find((l) => l.id === logId(h.id, today));

  async function mark(h: Habit, minimum: boolean) {
    setErr(null); const now = nowMs(), id = logId(h.id, today);
    try { await saveRecord(uid, "habitLogs", id, { id, ownerId: uid, habitId: h.id, date: today, value: null, note: "", ...(minimum ? { minimum: true } : {}), createdAt: now, updatedAt: now }); }
    catch { setErr("Couldn't save that. Try again."); }
  }
  if (logFor) return <LogDialog habit={logFor} date={today} existing={logOf(logFor)} onClose={() => setLogFor(null)} />;
  return (
    <Dialog title="Log a habit" onClose={onClose}>
      {due.length === 0 ? <EmptyState title="Nothing due today" body="Add a habit, or check the Habits page for other days." /> : (
        <ul className="space-y-2">{due.map((h) => {
          const done = isComplete(h, logOf(h));
          return (<li key={h.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3">
            <span className="min-w-0 truncate text-sm font-medium">{h.name}</span>
            {done ? <span className="shrink-0 text-sm text-muted">{completionLevel(h, logOf(h)) === "minimum" ? "✓ Minimum" : "✓ Done"}</span>
              : h.target !== null ? <Button onClick={() => setLogFor(h)}>Log</Button>
              : <span className="flex shrink-0 gap-2"><Button onClick={() => mark(h, false)}>Done</Button>{h.minimum && <Button variant="secondary" onClick={() => mark(h, true)}>Minimum</Button>}</span>}
          </li>); })}</ul>)}
      {err && <p role="alert" className="mt-3 text-sm font-medium text-danger">{err}</p>}
    </Dialog>
  );
}
