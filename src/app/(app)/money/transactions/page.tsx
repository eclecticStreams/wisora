"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Button, Card, EmptyState, Field, Input, Select, Spinner } from "@/components/ui";
import { ALL_CATEGORIES, categoryLabel } from "@/config/categories";
import { dateInputToStart, fromDateInput, toDateInput } from "@/features/finance/dates";
import { useFinance } from "@/features/finance/FinanceProvider";
import { formatMoney } from "@/features/finance/money";
import type { Transaction } from "@/features/finance/types";
import { TransactionDialog } from "@/features/finance/ui/TransactionDialog";

const PAGE = 25;

function List() {
  const f = useFinance();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [account, setAccount] = useState(params.get("account") ?? "");
  const [cat, setCat] = useState("");
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [shown, setShown] = useState(PAGE);
  const [dialog, setDialog] = useState<Transaction | "new" | null>(null);
  const acctName = (id?: string) => f.accounts.find((a) => a.id === id)?.name ?? "Unknown";

  const rows = useMemo(() => {
    const a = from ? dateInputToStart(from, f.timezone) : null, b = to ? fromDateInput(to, f.timezone, true) : null;
    const needle = q.trim().toLowerCase();
    const out = f.transactions.filter((t) =>
      (!type || t.type === type) && (!account || t.accountId === account || t.destinationAccountId === account) && (!cat || t.categoryId === cat) &&
      (a === null || t.occurredAt >= a) && (b === null || t.occurredAt < b) &&
      (!needle || `${t.description} ${t.notes} ${categoryLabel(t.categoryId)} ${acctName(t.accountId)}`.toLowerCase().includes(needle)));
    const by: Record<string, (x: Transaction, y: Transaction) => number> = {
      newest: (x, y) => y.occurredAt - x.occurredAt, oldest: (x, y) => x.occurredAt - y.occurredAt,
      high: (x, y) => y.amountMinor - x.amountMinor, low: (x, y) => x.amountMinor - y.amountMinor };
    return out.sort(by[sort]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.transactions, f.accounts, f.timezone, q, type, account, cat, from, to, sort]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setDialog("new")}>Add transaction</Button></div>
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field id="f-q" label="Search"><Input id="f-q" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Description, notes…" /></Field>
          <Field id="f-t" label="Type"><Select id="f-t" value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></Select></Field>
          <Field id="f-a" label="Account"><Select id="f-a" value={account} onChange={(e) => setAccount(e.target.value)}><option value="">All</option>{f.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field id="f-c" label="Category"><Select id="f-c" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{ALL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
          <Field id="f-f" label="From"><Input id="f-f" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field id="f-to" label="To (inclusive)"><Input id="f-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Field id="f-s" label="Sort"><Select id="f-s" value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="high">Highest amount</option><option value="low">Lowest amount</option></Select></Field>
        </div>
      </Card>
      {rows.length === 0 ? <Card><EmptyState title={f.transactions.length ? "No matches" : "No transactions yet"} body={f.transactions.length ? "Try changing or clearing your filters." : "Record income, expenses and transfers as they happen."} /></Card> : (<>
        <p className="text-sm text-muted" aria-live="polite">{rows.length} transaction{rows.length === 1 ? "" : "s"}</p>
        <Card className="p-0"><ul className="divide-y divide-border">{rows.slice(0, shown).map((t) => (
          <li key={t.id}><button onClick={() => setDialog(t)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface-2">
            <span className="min-w-0"><span className="block truncate text-sm font-medium">{t.description || (t.type === "transfer" ? "Transfer" : categoryLabel(t.categoryId))}</span>
              <span className="block text-xs text-muted">{toDateInput(t.occurredAt, f.timezone)} · {t.type === "transfer" ? `${acctName(t.accountId)} → ${acctName(t.destinationAccountId)}` : `${acctName(t.accountId)} · ${categoryLabel(t.categoryId)}`}</span></span>
            <span className="shrink-0 text-sm font-semibold tabular-nums"><span className="sr-only">{t.type}: </span>{t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}{formatMoney(t.amountMinor, t.currency)}</span></button></li>))}</ul></Card>
        {rows.length > shown && <div className="text-center"><Button variant="secondary" onClick={() => setShown((s) => s + PAGE)}>Show more</Button></div>}
      </>)}
      {dialog && <TransactionDialog key={dialog === "new" ? "new" : dialog.id} transaction={dialog === "new" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}
export default function TransactionsPage() { return <Suspense fallback={<Spinner />}><List /></Suspense>; }
