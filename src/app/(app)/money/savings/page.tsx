"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { removeRecord, saveRecord } from "@/features/finance/data";
import { toDateInput } from "@/features/finance/dates";
import { useFinance } from "@/features/finance/FinanceProvider";
import { formatMoney } from "@/features/finance/money";
import { contributionsFor, goalProgress } from "@/features/finance/savings";
import type { SavingsGoal } from "@/features/finance/types";
import { GoalDialog } from "@/features/finance/ui/GoalDialog";
import { ProgressBar } from "@/features/finance/ui/ProgressBar";
import { TransactionDialog } from "@/features/finance/ui/TransactionDialog";

export default function SavingsPage() {
  const f = useFinance();
  const [editing, setEditing] = useState<SavingsGoal | "new" | null>(null);
  const [contrib, setContrib] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const now = nowMs();
  const setStatus = async (g: SavingsGoal, status: SavingsGoal["status"]) => { setErr(null); try { await saveRecord(f.uid, "savingsGoals", g.id, { ...g, status, updatedAt: nowMs() }); } catch { setErr("Couldn't update the goal."); } };

  return (
    <div className="space-y-4">
      <div className="flex justify-between gap-3"><p className="text-sm text-muted">Progress counts only contributions you record as transfers into the goal's account. They are never counted as income.</p><Button onClick={() => setEditing("new")} className="shrink-0">Add goal</Button></div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
      {f.goals.length === 0 ? <Card><EmptyState title="No savings goals yet" body="Set a target, choose the account you save in, then record contributions as you set money aside." /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2">{f.goals.map((g) => {
          const p = goalProgress(g, contributionsFor(g.id, f.transactions), now);
          const acct = f.accounts.find((a) => a.id === g.accountId)?.name ?? "Unknown account";
          return (<li key={g.id}><Card>
            <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{g.name}</h2><p className="text-xs text-muted">Saved in {acct}{g.deadlineAt ? ` · by ${toDateInput(g.deadlineAt, f.timezone)}` : ""}</p></div>
              {g.status !== "active" ? <Badge>{g.status === "completed" ? "Completed" : "Archived"}</Badge> : p.reached ? <Badge>Target reached</Badge> : p.overdue ? <Badge>Past deadline</Badge> : null}</div>
            {g.description && <p className="mt-1 text-sm text-muted">{g.description}</p>}
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><dt className="text-xs text-muted">Recorded</dt><dd className="font-semibold tabular-nums">{formatMoney(p.contributedMinor, g.currency)}</dd></div><div><dt className="text-xs text-muted">Target</dt><dd className="font-semibold tabular-nums">{formatMoney(g.targetMinor, g.currency)}</dd></div><div><dt className="text-xs text-muted">Remaining</dt><dd className="font-semibold tabular-nums">{formatMoney(p.remainingMinor, g.currency)}</dd></div></dl>
            <ProgressBar percent={p.percent} tone="ok" label={`${g.name} progress`} /><p className="mt-1 text-xs text-muted">{p.percent}% complete</p>
            {p.weeklyMinor !== null && <p className="mt-2 text-sm">To finish on time, about <strong>{formatMoney(p.weeklyMinor, g.currency)}</strong> a week or <strong>{formatMoney(p.monthlyMinor!, g.currency)}</strong> a month.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {g.status === "active" && <Button onClick={() => setContrib(g.id)}>Add contribution</Button>}
              <Button variant="secondary" onClick={() => setEditing(g)}>Edit</Button>
              {g.status === "active" ? <><Button variant="ghost" onClick={() => setStatus(g, "completed")}>Mark complete</Button><Button variant="ghost" onClick={() => setStatus(g, "archived")}>Archive</Button></> : <Button variant="ghost" onClick={() => setStatus(g, "active")}>Reopen</Button>}
              <Button variant="ghost" className="text-danger" onClick={() => setDeleting(g)}>Delete</Button>
            </div>
          </Card></li>); })}</ul>)}
      {editing && <GoalDialog goal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {contrib && <TransactionDialog preset={{ type: "transfer", goalId: contrib }} onClose={() => setContrib(null)} />}
      {deleting && <ConfirmDialog title="Delete this goal?" body="The goal is removed. Your recorded transfers stay in your history and balances." confirmLabel="Delete goal" onClose={() => setDeleting(null)} onConfirm={async () => { try { await removeRecord(f.uid, "savingsGoals", deleting.id); } catch { setErr("Couldn't delete the goal."); } setDeleting(null); }} />}
    </div>
  );
}
