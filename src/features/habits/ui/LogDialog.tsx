"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { removeRecord, saveRecord } from "@/features/finance/data";
import { useLife } from "@/features/life/LifeProvider";
import type { DateKey } from "../keys";
import { logId, type Habit, type HabitLog } from "../types";

export function LogDialog({ habit, date, existing, onClose }: { habit: Habit; date: DateKey; existing?: HabitLog; onClose: () => void }) {
  const { uid } = useLife();
  const [value, setValue] = useState(existing?.value != null ? String(existing.value) : "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = logId(habit.id, date); // deterministic: one log per habit per day

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    let v: number | null = null;
    if (habit.target !== null) {
      v = Number(value);
      if (!value.trim() || !Number.isFinite(v) || v < 0) return setErr("Enter how much you did, for example 20.");
    }
    setBusy(true); const now = nowMs();
    try { await saveRecord(uid, "habitLogs", id, { id, ownerId: uid, habitId: habit.id, date, value: v, note: note.trim(), ...(existing?.minimum ? { minimum: true } : {}), createdAt: existing?.createdAt ?? now, updatedAt: now }); onClose(); }
    catch { setErr("We couldn't save this. Try again."); setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await removeRecord(uid, "habitLogs", id); onClose(); } catch { setErr("We couldn't remove this. Try again."); setBusy(false); }
  }
  return (
    <Dialog title={`${habit.name} · ${date}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        {habit.target !== null && <Field id="l-v" label={`Amount${habit.unit ? ` (${habit.unit})` : ""}`} hint={`Target ${habit.target}${habit.unit ? " " + habit.unit : ""}. Saving a lower amount records progress without counting the day as complete.`}><Input id="l-v" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></Field>}
        {habit.target !== null && habit.minimum?.target != null && <Button type="button" variant="secondary" onClick={() => setValue(String(habit.minimum!.target))}>Use my minimum ({habit.minimum.label})</Button>}
        <Field id="l-n" label="Note (optional)"><Input id="l-n" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex flex-wrap justify-between gap-3">
          {existing ? <Button type="button" variant="ghost" className="text-danger" onClick={remove} disabled={busy}>Remove entry</Button> : <span />}
          <div className="flex gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{habit.target === null && !existing ? "Mark done" : "Save"}</Button></div>
        </div>
      </form>
    </Dialog>
  );
}
