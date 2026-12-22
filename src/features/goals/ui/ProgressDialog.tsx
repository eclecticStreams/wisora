"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { saveRecord } from "@/features/finance/data";
import { useLife } from "@/features/life/LifeProvider";
import { currentValue } from "../progress";
import type { LifeGoal } from "../types";

export function ProgressDialog({ goal, onClose }: { goal: LifeGoal; onClose: () => void }) {
  const { uid, today } = useLife();
  const [value, setValue] = useState(String(currentValue(goal)));
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    const v = Number(value);
    if (!value.trim() || !Number.isFinite(v) || v < 0) return setErr("Enter your current total, for example 4.");
    if (goal.progress.length >= 400) return setErr("This goal's progress log is full. Archive it and start a new one.");
    setBusy(true);
    try {
      // One entry per day: logging again today replaces today's entry.
      const progress = [...goal.progress.filter((p) => p.date !== today), { date: today, value: v, note: note.trim().slice(0, 300) }];
      await saveRecord(uid, "lifeGoals", goal.id, { ...goal, progress, updatedAt: nowMs() }); onClose();
    } catch { setErr("We couldn't save your progress. Try again."); setBusy(false); }
  }
  return (
    <Dialog title="Log progress" onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field id="pg-v" label={`Where are you now?${goal.unit ? ` (${goal.unit})` : ""}`} hint="Enter your current total, not what you added."><Input id="pg-v" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        <Field id="pg-n" label="Note (optional)"><Input id="pg-n" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save</Button></div>
      </form>
    </Dialog>
  );
}
