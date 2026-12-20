"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { newId, removeRecord, saveRecord } from "@/features/finance/data";
import { isDateKey } from "@/features/habits/keys";
import { useLife } from "@/features/life/LifeProvider";
import { NOTE_KINDS, type Note, type NoteKind } from "./types";

export function NoteDialog({ note, kind: presetKind, onClose }: { note?: Note; kind?: NoteKind; onClose: () => void }) {
  const { uid } = useLife();
  const [id] = useState(() => note?.id ?? newId());
  const [kind, setKind] = useState<NoteKind>(note?.kind ?? presetKind ?? "note");
  const [text, setText] = useState(note?.text ?? "");
  const [remindOn, setRemindOn] = useState(note?.remindOn ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!text.trim()) return setErr("Write something first.");
    if (remindOn && !isDateKey(remindOn)) return setErr("Choose a valid date.");
    if (kind === "reminder" && !remindOn) return setErr("Pick the day you want to be reminded.");
    setBusy(true); const now = nowMs();
    try { await saveRecord(uid, "notes", id, { id, ownerId: uid, kind, text: text.trim().slice(0, 1000), remindOn: remindOn || null, done: note?.done ?? false, createdAt: note?.createdAt ?? now, updatedAt: now }); onClose(); }
    catch { setErr("We couldn't save this. Try again."); setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await removeRecord(uid, "notes", id); onClose(); } catch { setErr("We couldn't delete this."); setBusy(false); }
  }
  return (
    <Dialog title={note ? "Edit note" : "Capture a note"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field id="n-kind" label="Type"><Select id="n-kind" value={kind} onChange={(e) => setKind(e.target.value as NoteKind)}>{NOTE_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field id="n-text" label={kind === "decision" ? "What did you decide, and why?" : "What's on your mind?"}>
          <textarea id="n-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={1000} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-base text-text" />
        </Field>
        <Field id="n-date" label={kind === "reminder" ? "Remind me on" : "Date (optional)"} hint="It will show up in Today and Notifications when the day comes. Wisora doesn't send push reminders yet."><input id="n-date" type="date" value={remindOn} onChange={(e) => setRemindOn(e.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-base text-text" /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex flex-wrap justify-between gap-3">{note ? <Button type="button" variant="ghost" className="text-danger" onClick={remove} disabled={busy}>Delete</Button> : <span />}
          <div className="flex gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save</Button></div></div>
      </form>
    </Dialog>
  );
}
