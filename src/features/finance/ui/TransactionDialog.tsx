"use client";
import { nowMs } from "@/lib/clock";
import { useMemo, useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog, ConfirmDialog } from "@/components/ui/Dialog";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/config/categories";
import { fromDateInput, toDateInput } from "../dates";
import { newId, removeRecord, saveRecord } from "../data";
import { validateTransaction, wouldOverdraw } from "../ledger";
import { formatDecimal, MoneyError, parseToMinor } from "../money";
import type { Transaction } from "../types";
import { useFinance } from "../FinanceProvider";

interface Props { transaction?: Transaction; preset?: { type?: Transaction["type"]; goalId?: string }; onClose: () => void }

export function TransactionDialog({ transaction: tx, preset, onClose }: Props) {
  const { uid, accounts, goals, transactions, timezone } = useFinance();
  const active = accounts.filter((a) => !a.archived);
  const [id] = useState(() => tx?.id ?? newId()); // stable id => retries cannot duplicate
  const presetGoal = goals.find((g) => g.id === preset?.goalId);
  const [type, setType] = useState<Transaction["type"]>(tx?.type ?? preset?.type ?? "expense");
  const [accountId, setAccountId] = useState(tx?.accountId ?? active.find((a) => a.id !== presetGoal?.accountId)?.id ?? active[0]?.id ?? "");
  const [destId, setDestId] = useState(tx?.destinationAccountId ?? presetGoal?.accountId ?? "");
  const [goalId, setGoalId] = useState(tx?.savingsGoalId ?? presetGoal?.id ?? "");
  const [categoryId, setCategoryId] = useState(tx?.categoryId ?? "");
  const [amount, setAmount] = useState(tx ? formatDecimal(tx.amountMinor, tx.currency).replace(/,/g, "") : "");
  const [date, setDate] = useState(toDateInput(tx?.occurredAt ?? nowMs(), timezone));
  const [description, setDescription] = useState(tx?.description ?? "");
  const [notes, setNotes] = useState(tx?.notes ?? "");
  const [scope, setScope] = useState<string>(tx?.scope ?? "");
  const [method, setMethod] = useState(tx?.paymentMethod ?? "");
  const [err, setErr] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const source = accounts.find((a) => a.id === accountId);
  const currency = source?.currency ?? "NGN";
  const cats = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const goalOptions = useMemo(() => goals.filter((g) => g.status === "active" && g.currency === currency), [goals, currency]);

  function pickGoal(v: string) {
    setGoalId(v);
    const g = goals.find((x) => x.id === v);
    if (g) setDestId(g.accountId);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr([]);
    let amountMinor: number;
    try { amountMinor = parseToMinor(amount, currency); } catch (x) { return setErr([x instanceof MoneyError ? x.message : "Enter a valid amount."]); }
    const occurredAt = fromDateInput(date, timezone);
    if (occurredAt === null) return setErr(["Choose a valid date."]);
    const now = nowMs();
    const record: Transaction = {
      id, ownerId: uid, type, amountMinor, currency, accountId, occurredAt, description: description.trim(), notes: notes.trim(),
      status: "posted", createdAt: tx?.createdAt ?? now, updatedAt: now,
      ...(type === "transfer" ? { destinationAccountId: destId, ...(goalId ? { savingsGoalId: goalId } : {}) } : categoryId && categoryId !== "custom:" ? { categoryId: categoryId.trim() } : {}),
      ...(scope === "personal" || scope === "business" ? { scope } : {}),
      ...(method.trim() ? { paymentMethod: method.trim() } : {}),
      ...(tx?.importId ? { importId: tx.importId } : {}), // editing must not lose the import reference
    };
    const v = validateTransaction(record, accounts, uid);
    if (!v.ok) return setErr(v.errors);
    if (wouldOverdraw(record, accounts, transactions)) return setErr([`This would take ${source?.name} below zero. Turn on “Allow negative balance” for that account, or check the amount.`]);
    setBusy(true);
    try { await saveRecord(uid, "transactions", id, record); onClose(); }
    catch { setErr(["We couldn't save this. Check your connection and try again."]); setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    try { await removeRecord(uid, "transactions", id); onClose(); }
    catch { setErr(["We couldn't delete this. Try again."]); setBusy(false); setConfirmDelete(false); }
  }

  if (confirmDelete) return <ConfirmDialog title="Delete this transaction?" body="This removes it from your records and reverses its effect on your balances. This can't be undone." confirmLabel="Delete" onConfirm={remove} onClose={() => setConfirmDelete(false)} busy={busy} />;
  if (!active.length) return <Dialog title="Add transaction" onClose={onClose}><p className="text-sm">Add an account first. It can be as simple as “Cash”.</p></Dialog>;

  return (
    <Dialog title={tx ? "Edit transaction" : preset?.goalId ? "Add to savings goal" : "Add transaction"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <div role="group" aria-label="Type" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
          {(["expense", "income", "transfer"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={type === t} onClick={() => { setType(t); setCategoryId(""); }}
              className={`min-h-10 rounded-lg text-sm font-semibold capitalize ${type === t ? "bg-surface shadow-card" : "text-muted"}`}>{t}</button>
          ))}
        </div>
        <Field id="t-amt" label={`Amount (${currency})`}><Input id="t-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
        <Field id="t-acc" label={type === "transfer" ? "From account" : "Account"}>
          <Select id="t-acc" value={accountId} onChange={(e) => { setAccountId(e.target.value); setGoalId(""); }}>{active.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</Select>
        </Field>
        {type === "transfer" && (<>
          {goalOptions.length > 0 && (
            <Field id="t-goal" label="Savings goal (optional)" hint="Counts as a contribution to the goal. It is not income.">
              <Select id="t-goal" value={goalId} onChange={(e) => pickGoal(e.target.value)}><option value="">None</option>{goalOptions.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
            </Field>)}
          <Field id="t-dest" label="To account">
            <Select id="t-dest" value={destId} onChange={(e) => setDestId(e.target.value)} disabled={!!goalId}>
              <option value="">Choose…</option>{active.filter((a) => a.id !== accountId && a.currency === currency).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
        </>)}
        {type !== "transfer" && (
          <Field id="t-cat" label="Category"><Select id="t-cat" value={categoryId.startsWith("custom:") ? "custom:" : categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">Uncategorised</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}<option value="custom:">Custom…</option></Select></Field>)}
        {type !== "transfer" && categoryId.startsWith("custom:") && (<>
          <Field id="t-custom" label="Custom category name"><Input id="t-custom" list="t-customs" value={categoryId.slice(7)} maxLength={40} onChange={(e) => setCategoryId(`custom:${e.target.value}`)} /></Field>
          <datalist id="t-customs">{[...new Set(transactions.filter((t) => t.type === type && t.categoryId?.startsWith("custom:")).map((t) => t.categoryId!.slice(7)))].map((c) => <option key={c} value={c} />)}</datalist>
        </>)}
        <Field id="t-scope" label="Personal or business"><Select id="t-scope" value={scope} onChange={(e) => setScope(e.target.value)}><option value="">Not set</option><option value="personal">Personal</option><option value="business">Business</option></Select></Field>
        <Field id="t-method" label="Payment method"><Input id="t-method" list="t-methods" value={method} maxLength={40} onChange={(e) => setMethod(e.target.value)} /></Field>
        <datalist id="t-methods">{["Cash", "Bank transfer", "Debit card", "POS", "Mobile money"].map((m) => <option key={m} value={m} />)}</datalist>
        <Field id="t-date" label="Date"><Input id="t-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field id="t-desc" label="Description"><Input id="t-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} /></Field>
        <Field id="t-notes" label="Notes (private)"><Input id="t-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} /></Field>
        {err.length > 0 && <Notice tone="error"><ul className="list-disc pl-4">{err.map((m) => <li key={m}>{m}</li>)}</ul></Notice>}
        <div className="flex flex-wrap justify-between gap-3">
          {tx ? <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)} className="text-danger">Delete</Button> : <span />}
          <div className="flex gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
        </div>
      </form>
    </Dialog>
  );
}
