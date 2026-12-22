"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { removeRecord, saveRecord } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { formatMoney } from "@/features/finance/money";
import { contributionsFor } from "@/features/finance/savings";
import { lifeGoalProgress } from "@/features/goals/progress";
import { GOAL_TYPES, type LifeGoal } from "@/features/goals/types";
import { LifeGoalDialog } from "@/features/goals/ui/LifeGoalDialog";
import { ProgressDialog } from "@/features/goals/ui/ProgressDialog";
import { computeHabitStats } from "@/features/habits/streaks";
import { useLife } from "@/features/life/LifeProvider";
import { ProgressBar } from "@/features/finance/ui/ProgressBar";

const ORDER = { active: 0, paused: 1, completed: 2, archived: 3 } as const;
const PRI = { high: 0, medium: 1, low: 2 } as const;

export default function GoalsPage() {
  const life = useLife();
  const fin = useFinance();
  const [editing, setEditing] = useState<LifeGoal | "new" | null>(null);
  const [logging, setLogging] = useState<LifeGoal | null>(null);
  const [deleting, setDeleting] = useState<LifeGoal | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const list = [...life.goals].sort((a, b) => ORDER[a.status] - ORDER[b.status] || PRI[a.priority] - PRI[b.priority] || a.name.localeCompare(b.name));
  const patch = async (g: LifeGoal, change: Partial<LifeGoal>) => { setErr(null); try { await saveRecord(life.uid, "lifeGoals", g.id, { ...g, ...change, updatedAt: nowMs() }); } catch { setErr("Couldn't update the goal. Try again."); } };
  const toggleMs = (g: LifeGoal, id: string) => patch(g, { milestones: g.milestones.map((m) => (m.id === id ? { ...m, done: !m.done } : m)) });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold tracking-tight">Goals</h1><Button onClick={() => setEditing("new")}>Add goal</Button></div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
      {list.length === 0 ? <Card><EmptyState title="No goals yet" body="Pick one thing you want to move forward. Add a measurable target, milestones, or link a savings goal so progress is verified from your money records." /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2">{list.map((g) => {
          const sg = g.linkedSavingsGoalId ? fin.goals.find((s) => s.id === g.linkedSavingsGoalId) : undefined;
          const p = lifeGoalProgress(g, life.today, sg ? { contributedMinor: contributionsFor(sg.id, fin.transactions), targetMinor: sg.targetMinor } : undefined);
          const habits = life.habits.filter((h) => h.linkedGoalId === g.id && h.status === "active");
          const typeLabel = GOAL_TYPES.find(([v]) => v === g.type)?.[1];
          return (<li key={g.id}><Card>
            <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{g.name}</h2><p className="text-xs text-muted">{typeLabel} · {g.priority} priority{g.deadline ? ` · by ${g.deadline}` : ""}</p></div>
              {g.status !== "active" ? <Badge>{g.status[0]!.toUpperCase() + g.status.slice(1)}</Badge> : p.overdue ? <Badge>Past deadline</Badge> : null}</div>
            {g.description && <p className="mt-1 text-sm text-muted">{g.description}</p>}
            {p.percent !== null && <><ProgressBar percent={p.percent} tone="ok" label={`${g.name} progress`} />
              <p className="mt-1 text-sm">{p.percent}% complete{p.kind === "numeric" && g.targetValue ? ` · ${p.current} of ${g.targetValue}${g.unit ? " " + g.unit : ""}` : ""}{p.kind === "verified-savings" && sg ? ` · ${formatMoney(p.current!, sg.currency)} of ${formatMoney(sg.targetMinor, sg.currency)}` : ""}</p>
              <p className="text-xs text-muted">{p.kind === "verified-savings" ? "Verified from your recorded savings contributions." : p.kind === "numeric" ? "Self-reported by you." : `${p.milestonesDone} of ${p.milestonesTotal} milestones.`}{p.daysLeft !== null && g.status === "active" ? ` ${p.daysLeft >= 0 ? `${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"} left.` : `${-p.daysLeft} day${p.daysLeft === -1 ? "" : "s"} past the deadline.`}` : ""}</p></>}
            {p.kind === "none" && <p className="mt-2 text-sm text-muted">No target or milestones yet. Edit the goal to add one.</p>}
            {g.milestones.length > 0 && <ul className="mt-3 space-y-1">{g.milestones.map((m) => <li key={m.id}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5" checked={m.done} onChange={() => toggleMs(g, m.id)} disabled={g.status === "archived"} />{m.title}</label></li>)}</ul>}
            {habits.length > 0 && <div className="mt-2"><p className="text-xs font-semibold">Linked habits</p><ul className="text-sm text-muted">{habits.map((h) => { const s = computeHabitStats(h, life.logs, life.today); return <li key={h.id}>{h.name} · {s.rate === null ? "just started" : `${s.rate}% over 30 days`}</li>; })}</ul></div>}
            <div className="mt-3 flex flex-wrap gap-2">
              {g.status === "active" && p.kind === "numeric" && <Button onClick={() => setLogging(g)}>Log progress</Button>}
              <Button variant="secondary" onClick={() => setEditing(g)}>Edit</Button>
              {g.status === "active" && <><Button variant="ghost" onClick={() => patch(g, { status: "paused" })}>Pause</Button><Button variant="ghost" onClick={() => patch(g, { status: "completed" })}>Mark complete</Button></>}
              {(g.status === "paused" || g.status === "completed") && <Button variant="ghost" onClick={() => patch(g, { status: "active" })}>Reopen</Button>}
              {g.status !== "archived" ? <Button variant="ghost" onClick={() => patch(g, { status: "archived" })}>Archive</Button> : <Button variant="ghost" onClick={() => patch(g, { status: "active" })}>Restore</Button>}
              <Button variant="ghost" className="text-danger" onClick={() => setDeleting(g)}>Delete</Button>
            </div>
          </Card></li>); })}</ul>)}
      {editing && <LifeGoalDialog goal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {logging && <ProgressDialog goal={logging} onClose={() => setLogging(null)} />}
      {deleting && <ConfirmDialog title="Delete this goal?" body="The goal and its progress log are removed. Linked habits are kept but become unlinked in the goal list." confirmLabel="Delete goal" onClose={() => setDeleting(null)}
        onConfirm={async () => { try { await removeRecord(life.uid, "lifeGoals", deleting.id); } catch { setErr("Couldn't delete the goal."); } setDeleting(null); }} />}
    </div>
  );
}
