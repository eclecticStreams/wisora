"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { newId, saveRecord } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { isDateKey } from "@/features/habits/keys";
import { useLife } from "@/features/life/LifeProvider";
import { GOAL_TYPES, type GoalType, type LifeGoal, type Milestone } from "../types";

export function LifeGoalDialog({ goal, onClose }: { goal?: LifeGoal; onClose: () => void }) {
  const { uid, today } = useLife();
  const { goals: savings } = useFinance();
  const [id] = useState(() => goal?.id ?? newId());
  const [name, setName] = useState(goal?.name ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [type, setType] = useState<GoalType>(goal?.type ?? "personal");
  const [priority, setPriority] = useState<LifeGoal["priority"]>(goal?.priority ?? "medium");
  const [savingsId, setSavingsId] = useState(goal?.linkedSavingsGoalId ?? "");
  const [target, setTarget] = useState(goal?.targetValue != null ? String(goal.targetValue) : "");
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [startDate, setStartDate] = useState(goal?.startDate ?? today);
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [milestones, setMilestones] = useState(goal?.milestones.map((m) => m.title).join("\n") ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const verified = savingsId !== "";

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!name.trim()) return setErr("Give the goal a name.");
    if (!isDateKey(startDate) || (deadline && (!isDateKey(deadline) || deadline < startDate))) return setErr("Check the dates: the deadline can't be before the start.");
    const t = !verified && target.trim() ? Number(target) : null;
    if (t !== null && (!Number.isFinite(t) || t <= 0)) return setErr("The target must be a number greater than zero, or leave it blank.");
    // Keep existing milestone ids/done state when the title is unchanged.
    const old = new Map((goal?.milestones ?? []).map((m) => [m.title, m]));
    const ms: Milestone[] = milestones.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 50).map((title) => old.get(title) ?? { id: newId(), title: title.slice(0, 120), done: false });
    setBusy(true); const now = nowMs();
    try {
      await saveRecord(uid, "lifeGoals", id, {
        id, ownerId: uid, name: name.trim(), description: description.trim(), type, targetValue: t, unit: unit.trim(), startDate, deadline: deadline || null,
        priority, status: goal?.status ?? "active", milestones: ms, progress: goal?.progress ?? [], linkedSavingsGoalId: savingsId || null, createdAt: goal?.createdAt ?? now, updatedAt: now,
      });
      onClose();
    } catch { setErr("We couldn't save this goal. Check your connection and try again."); setBusy(false); }
  }

  return (
    <Dialog title={goal ? "Edit goal" : "Add goal"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field id="lg-name" label="Goal"><Input id="lg-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Read 12 books this year" /></Field>
        <Field id="lg-desc" label="Description (optional)"><Input id="lg-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="lg-type" label="Type"><Select id="lg-type" value={type} onChange={(e) => setType(e.target.value as GoalType)}>{GOAL_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field id="lg-pri" label="Priority"><Select id="lg-pri" value={priority} onChange={(e) => setPriority(e.target.value as LifeGoal["priority"])}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></Field>
        </div>
        {savings.some((s) => s.status === "active" || s.id === savingsId) && (
          <Field id="lg-sav" label="Track with a savings goal (optional)" hint="Progress then comes from the savings you record in Money, and counts as verified.">
            <Select id="lg-sav" value={savingsId} onChange={(e) => setSavingsId(e.target.value)}><option value="">No, I'll log progress myself</option>{savings.filter((s) => s.status === "active" || s.id === savingsId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          </Field>)}
        {!verified && <div className="grid grid-cols-2 gap-3"><Field id="lg-tg" label="Target (optional)"><Input id="lg-tg" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field><Field id="lg-un" label="Unit"><Input id="lg-un" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={30} placeholder="books" /></Field></div>}
        <div className="grid grid-cols-2 gap-3"><Field id="lg-sd" label="Start"><Input id="lg-sd" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field><Field id="lg-dl" label="Deadline (optional)"><Input id="lg-dl" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field></div>
        <Field id="lg-ms" label="Milestones (optional)" hint="One per line."><textarea id="lg-ms" value={milestones} onChange={(e) => setMilestones(e.target.value)} rows={3} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-base text-text" /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save goal"}</Button></div>
      </form>
    </Dialog>
  );
}
