"use client";
import { nowMs } from "@/lib/clock";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card, EmptyState, Field, Input, Notice, Select } from "@/components/ui";
import { categoryLabel } from "@/config/categories";
import { budgetProgress } from "@/features/finance/budget";
import { dateInputToStart, fromDateInput, periodRange, toDateInput, type PeriodPreset } from "@/features/finance/dates";
import { useFinance } from "@/features/finance/FinanceProvider";
import { spendingByCategory, summarisePeriod } from "@/features/finance/ledger";
import { formatMoney } from "@/features/finance/money";
import { contributionsFor, goalProgress } from "@/features/finance/savings";
import { dueOccurrences } from "@/features/recurring/schedule";
import { TransactionDialog } from "@/features/finance/ui/TransactionDialog";
import { ProgressBar } from "@/features/finance/ui/ProgressBar";

export default function Overview() {
  const f = useFinance();
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [cFrom, setCFrom] = useState(""), [cTo, setCTo] = useState("");
  const [adding, setAdding] = useState(false);
  const now = nowMs();
  const custom = useMemo(() => {
    const a = dateInputToStart(cFrom, f.timezone), b = fromDateInput(cTo, f.timezone, true);
    return a !== null && b !== null && b > a ? { from: a, to: b } : undefined;
  }, [cFrom, cTo, f.timezone]);
  const [from, to] = periodRange(preset, now, f.timezone, custom);
  const currencies = [...new Set(f.accounts.map((a) => a.currency))];

  if (!f.accounts.length)
    return <Card><EmptyState title="Start with an account" body="Add the places you keep money, such as Cash, GTBank or OPay, then record income, spending and transfers by hand. Nothing is shown here until you add real records." /><div className="mt-4"><Link href="/money/accounts" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">Add your first account</Link></div></Card>;

  const recordedIds = new Set(f.transactions.map((t) => t.id));
  const dueCount = f.recurring.reduce((n, r) => n + dueOccurrences(r, recordedIds, toDateInput(now, f.timezone)).length, 0);
  const recent = [...f.transactions].sort((a, b) => b.occurredAt - a.occurredAt).slice(0, 5);
  const activeBudgets = f.budgets.filter((b) => !b.archived);
  const activeGoals = f.goals.filter((g) => g.status === "active");
  const acctName = (id: string) => f.accounts.find((a) => a.id === id)?.name ?? "Unknown";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field id="p" label="Period"><Select id="p" value={preset} onChange={(e) => setPreset(e.target.value as PeriodPreset)} className="min-w-44">
          <option value="week">This week</option><option value="month">This month</option><option value="lastMonth">Last month</option><option value="year">This year</option><option value="custom">Custom range</option></Select></Field>
        {preset === "custom" && <><Field id="cf" label="From"><Input id="cf" type="date" value={cFrom} onChange={(e) => setCFrom(e.target.value)} /></Field><Field id="ct" label="To (inclusive)"><Input id="ct" type="date" value={cTo} onChange={(e) => setCTo(e.target.value)} /></Field></>}
        <Button onClick={() => setAdding(true)} className="ml-auto">Add transaction</Button>
      </div>
      {dueCount > 0 && <Notice>{dueCount} recurring item{dueCount === 1 ? " is" : "s are"} due. <Link className="font-semibold text-primary underline" href="/money/recurring">Review and record</Link></Notice>}
      <p className="text-xs text-muted">Showing {toDateInput(from, f.timezone)} to {toDateInput(to - 1, f.timezone)}{preset === "custom" && !custom ? " (choose both dates)" : ""}.</p>

      {currencies.map((cur) => {
        const s = summarisePeriod(f.transactions, cur, from, to);
        const spend = Object.entries(spendingByCategory(f.transactions, cur, from, to)).sort((a, b) => b[1] - a[1]);
        const maxSpend = spend[0]?.[1] ?? 1;
        return (
          <Card key={cur}>
            <h2 className="text-lg font-semibold">{cur}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[["Total tracked", f.totals[cur] ?? 0], ["Income", s.incomeMinor], ["Expenses", s.expenseMinor], ["Net cash flow", s.netMinor]].map(([k, v]) => (
                <div key={k as string}><dt className="text-xs text-muted">{k}</dt><dd className="text-xl font-bold tabular-nums">{formatMoney(v as number, cur)}</dd></div>))}
            </dl>
            <p className="mt-2 text-xs text-muted">Transfers between your own accounts are not counted as income or expenses.</p>
            <h3 className="mt-5 text-sm font-semibold">Spending by category</h3>
            {spend.length === 0 ? <p className="mt-1 text-sm text-muted">No expenses recorded in this period.</p> : (
              <ul className="mt-2 space-y-2">{spend.map(([id, amt]) => (
                <li key={id}><div className="flex justify-between text-sm"><span>{categoryLabel(id === "uncategorised" ? undefined : id)}</span><span className="tabular-nums">{formatMoney(amt, cur)}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-surface-2" aria-hidden><div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, (amt / maxSpend) * 100)}%` }} /></div></li>))}</ul>)}
          </Card>
        );
      })}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between"><h2 className="font-semibold">Budgets</h2><Link href="/money/budgets" className="text-sm text-primary underline">Manage</Link></div>
          {activeBudgets.length === 0 ? <p className="mt-2 text-sm text-muted">No budgets yet.</p> : <ul className="mt-3 space-y-4">{activeBudgets.slice(0, 4).map((b) => {
            const p = budgetProgress(b, f.transactions, now, f.timezone);
            return <li key={b.id}><div className="flex justify-between text-sm"><span>{b.name}</span><span className="tabular-nums">{formatMoney(p.spentMinor, b.currency)} of {formatMoney(b.amountMinor, b.currency)}</span></div><ProgressBar percent={p.percent} tone={p.state} label={`${b.name} budget used`} /><p className="mt-1 text-xs text-muted">{p.state === "over" ? `Over by ${formatMoney(-p.remainingMinor, b.currency)}` : `${formatMoney(p.remainingMinor, b.currency)} left`}</p></li>; })}</ul>}
        </Card>
        <Card>
          <div className="flex items-center justify-between"><h2 className="font-semibold">Savings goals</h2><Link href="/money/savings" className="text-sm text-primary underline">Manage</Link></div>
          {activeGoals.length === 0 ? <p className="mt-2 text-sm text-muted">No savings goals yet.</p> : <ul className="mt-3 space-y-4">{activeGoals.slice(0, 4).map((g) => {
            const p = goalProgress(g, contributionsFor(g.id, f.transactions), now);
            return <li key={g.id}><div className="flex justify-between text-sm"><span>{g.name}</span><span className="tabular-nums">{p.percent}%</span></div><ProgressBar percent={p.percent} tone="ok" label={`${g.name} progress`} /><p className="mt-1 text-xs text-muted">{formatMoney(p.contributedMinor, g.currency)} recorded of {formatMoney(g.targetMinor, g.currency)}</p></li>; })}</ul>}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between"><h2 className="font-semibold">Recent transactions</h2><Link href="/money/transactions" className="text-sm text-primary underline">See all</Link></div>
        {recent.length === 0 ? <p className="mt-2 text-sm text-muted">No transactions yet.</p> : <ul className="mt-2 divide-y divide-border">{recent.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><div className="min-w-0"><p className="truncate font-medium">{t.description || (t.type === "transfer" ? "Transfer" : categoryLabel(t.categoryId))}</p><p className="text-xs text-muted">{toDateInput(t.occurredAt, f.timezone)} · {t.type === "transfer" ? `${acctName(t.accountId)} → ${acctName(t.destinationAccountId ?? "")}` : acctName(t.accountId)}</p></div>
            <span className="shrink-0 font-semibold tabular-nums">{t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}{formatMoney(t.amountMinor, t.currency)}</span></li>))}</ul>}
      </Card>
      {adding && <TransactionDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
