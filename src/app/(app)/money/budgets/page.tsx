"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { categoryLabel } from "@/config/categories";
import { budgetHistory, budgetProgress } from "@/features/finance/budget";
import { removeRecord, saveRecord } from "@/features/finance/data";
import { toDateInput } from "@/features/finance/dates";
import { useFinance } from "@/features/finance/FinanceProvider";
import { formatMoney } from "@/features/finance/money";
import type { Budget } from "@/features/finance/types";
import { BudgetDialog } from "@/features/finance/ui/BudgetDialog";
import { ProgressBar } from "@/features/finance/ui/ProgressBar";

export default function BudgetsPage() {
  const f = useFinance();
  const [editing, setEditing] = useState<Budget | "new" | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const now = nowMs();
  const list = f.budgets;

  return (
    <div className="space-y-4">
      <div className="flex justify-between gap-3"><p className="text-sm text-muted">A budget is the amount you plan to spend. “Spent” comes from expenses you have recorded.</p><Button onClick={() => setEditing("new")} className="shrink-0">Add budget</Button></div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
      {list.length === 0 ? <Card><EmptyState title="No budgets yet" body="Create a monthly budget for a category, such as Food, and watch it fill as you record expenses." /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2">{list.map((b) => {
          const p = budgetProgress(b, f.transactions, now, f.timezone);
          return (<li key={b.id}><Card>
            <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{b.name}</h2><p className="text-xs text-muted">{b.categoryId ? categoryLabel(b.categoryId) : "All expenses"} · {b.period === "monthly" ? "Monthly" : b.period === "weekly" ? "Weekly" : `${toDateInput(p.from, f.timezone)} to ${toDateInput(p.to - 1, f.timezone)}`}</p></div>{b.archived && <Badge>Archived</Badge>}</div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><dt className="text-xs text-muted">Budgeted</dt><dd className="font-semibold tabular-nums">{formatMoney(b.amountMinor, b.currency)}</dd></div><div><dt className="text-xs text-muted">Spent</dt><dd className="font-semibold tabular-nums">{formatMoney(p.spentMinor, b.currency)}</dd></div><div><dt className="text-xs text-muted">{p.remainingMinor < 0 ? "Over by" : "Remaining"}</dt><dd className="font-semibold tabular-nums">{formatMoney(Math.abs(p.remainingMinor), b.currency)}</dd></div></dl>
            <ProgressBar percent={p.percent} tone={p.state} label={`${b.name} budget used`} />
            <p className="mt-1 text-xs text-muted">{p.percent}% used · warns at {b.warnPct}%</p>
            {(() => { const hist = budgetHistory(b, f.transactions, now, f.timezone, 6); return hist.length > 0 && (
              <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Past {b.period === "weekly" ? "weeks" : "months"}</summary>
                <ul className="mt-2 space-y-1">{hist.map((h) => <li key={h.from} className="flex justify-between gap-2"><span>{toDateInput(h.from, f.timezone)}</span><span className="tabular-nums">{formatMoney(h.spentMinor, b.currency)} · {h.percent}% · {h.state === "over" ? "over budget" : h.state === "warning" ? "near the limit" : "within budget"}</span></li>)}</ul>
                <p className="mt-2 text-xs text-muted">Judged against this budget's current amount, since the app does not keep past amounts.</p></details>); })()}
            <div className="mt-3 flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setEditing(b)}>Edit</Button>
              <Button variant="ghost" onClick={async () => { setErr(null); try { await saveRecord(f.uid, "budgets", b.id, { ...b, archived: !b.archived, updatedAt: nowMs() }); } catch { setErr("Couldn't update the budget."); } }}>{b.archived ? "Restore" : "Archive"}</Button>
              <Button variant="ghost" className="text-danger" onClick={() => setDeleting(b)}>Delete</Button></div>
          </Card></li>); })}</ul>)}
      {editing && <BudgetDialog budget={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDialog title="Delete this budget?" body="Only the budget is removed. Your recorded expenses are not affected." confirmLabel="Delete budget" onClose={() => setDeleting(null)} onConfirm={async () => { try { await removeRecord(f.uid, "budgets", deleting.id); setDeleting(null); } catch { setErr("Couldn't delete the budget."); setDeleting(null); } }} />}
    </div>
  );
}
