"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { saveRecord } from "@/features/finance/data";
import { useCompassHidden } from "@/features/compass/useHidden";
import { addDays, weekStart } from "@/features/habits/keys";
import { logId, type Habit } from "@/features/habits/types";
import { useLife } from "@/features/life/LifeProvider";
import { detectFriction, fixesFor, type Fix } from "../detect";
import { OBSTACLES, obstacleLabel, type ObstacleId } from "../types";

/** "Needs a lighter touch": asks what got in the way, then offers adjustments that actually change the habit. */
export function FrictionSection({ onEdit }: { onEdit: (h: Habit) => void }) {
  const life = useLife();
  const { hidden, hide } = useCompassHidden(life.uid, life.today);
  const [err, setErr] = useState<string | null>(null);
  const items = detectFriction(life.habits, life.logs, life.obstacles, life.today).filter((f) => !hidden.has(`friction:${f.habitId}`));
  if (!items.length) return null;

  async function answer(habitId: string, reason: ObstacleId) {
    setErr(null);
    const wk = weekStart(life.today), id = `${habitId}_${wk}`, now = nowMs();
    const existing = life.obstacles.find((o) => o.id === id);
    try { await saveRecord(life.uid, "obstacles", id, { id, ownerId: life.uid, habitId, weekStart: wk, reason, note: existing?.note ?? "", createdAt: existing?.createdAt ?? now, updatedAt: now }); }
    catch { setErr("Couldn't save that. Try again."); }
  }
  async function apply(fix: Fix, h: Habit) {
    setErr(null);
    try {
      if (fix.type === "pause7") await saveRecord(life.uid, "habits", h.id, { ...h, pauses: [...h.pauses, { from: life.today, to: addDays(life.today, 6) }], updatedAt: nowMs() });
      else if (fix.type === "minimum" && h.minimum && h.target === null) { const id = logId(h.id, life.today), now = nowMs(); await saveRecord(life.uid, "habitLogs", id, { id, ownerId: life.uid, habitId: h.id, date: life.today, value: null, note: "", minimum: true, createdAt: now, updatedAt: now }); }
      else onEdit(h);
    } catch { setErr("Couldn't make that change. Try again."); }
  }

  return (
    <section aria-labelledby="friction"><h2 id="friction" className="text-lg font-semibold">Could use a lighter touch</h2>
      <p className="text-sm text-muted">Based on your own logs. Missing days is normal; these are ways to make the habit fit your life.</p>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-danger">{err}</p>}
      <ul className="mt-3 space-y-3">{items.map((f) => {
        const h = life.habits.find((x) => x.id === f.habitId)!;
        const fixes = f.answered ? fixesFor(f.answered.reason, h) : f.kind === "target" ? fixesFor("too_big", h) : [];
        return (<li key={f.habitId}><Card className="p-4">
          <p className="font-semibold">{f.headline}</p><p className="mt-0.5 text-sm text-muted">{f.detail}</p>
          {f.kind !== "target" && (<div className="mt-3"><p className="text-sm font-medium" id={`q-${f.habitId}`}>What got in the way?</p>
            <div role="group" aria-labelledby={`q-${f.habitId}`} className="mt-1.5 flex flex-wrap gap-2">{OBSTACLES.map(([id, label]) => (
              <button key={id} aria-pressed={f.answered?.reason === id} onClick={() => answer(f.habitId, id)} className={`min-h-11 rounded-full border px-3 text-sm ${f.answered?.reason === id ? "border-primary bg-surface-2 font-semibold" : "border-border"}`}>{label}</button>))}</div></div>)}
          {f.answered && <p className="mt-3 text-sm">Noted: <strong>{obstacleLabel(f.answered.reason)}</strong>. Here are some options:</p>}
          {fixes.length > 0 && <ul className="mt-2 space-y-2">{fixes.map((fx) => (
            <li key={fx.type} className="rounded-xl border border-border p-3"><p className="text-sm">{fx.why}</p>{fx.type !== "stack" && <Button variant="secondary" className="mt-2" onClick={() => apply(fx, h)}>{fx.label}</Button>}</li>))}</ul>}
          <div className="mt-3"><Button variant="ghost" onClick={() => hide(`friction:${f.habitId}`, 3)}>Not now</Button></div>
        </Card></li>); })}</ul>
    </section>
  );
}
