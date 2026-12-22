"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { saveRecord } from "@/features/finance/data";
import { useLife } from "@/features/life/LifeProvider";
import { NoteDialog } from "@/features/notes/NoteDialog";
import { NOTE_KINDS, type Note } from "@/features/notes/types";

export default function NotesPage() {
  const { notes, uid, today } = useLife();
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const [filter, setFilter] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const list = [...notes].filter((n) => !filter || n.kind === filter).sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt);
  const toggle = async (n: Note) => { setErr(null); try { await saveRecord(uid, "notes", n.id, { ...n, done: !n.done, updatedAt: nowMs() }); } catch { setErr("Couldn't update the note."); } };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold tracking-tight">Notes</h1><Button onClick={() => setEditing("new")}>Capture a note</Button></div>
      <div role="group" aria-label="Filter" className="flex flex-wrap gap-2">{[["", "All"], ...NOTE_KINDS].map(([v, l]) => <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${filter === v ? "bg-primary text-on-primary" : "bg-surface-2 text-muted"}`}>{l}</button>)}</div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
      {list.length === 0 ? <Card><EmptyState title="Nothing captured yet" body="Jot down ideas, decisions and reminders the moment they come to you. The Quick Capture button is on every screen." /></Card> : (
        <ul className="space-y-3">{list.map((n) => (
          <li key={n.id}><Card className="p-4"><div className="flex items-start gap-3">
            <input type="checkbox" className="mt-1 size-5 shrink-0" checked={n.done} onChange={() => toggle(n)} aria-label={`Mark "${n.text.slice(0, 40)}" ${n.done ? "not done" : "done"}`} />
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge>{NOTE_KINDS.find(([v]) => v === n.kind)?.[1]}</Badge>{n.remindOn && <span className="text-xs text-muted">{n.remindOn < today && !n.done ? `Was due ${n.remindOn}` : n.remindOn === today ? "Today" : n.remindOn}</span>}</div>
              <p className={`mt-1 whitespace-pre-wrap text-sm ${n.done ? "text-muted line-through" : ""}`}>{n.text}</p></div>
            <Button variant="ghost" onClick={() => setEditing(n)}>Edit</Button></div></Card></li>))}</ul>)}
      {editing && <NoteDialog note={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
