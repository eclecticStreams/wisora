"use client";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/config/categories";
import { newId, saveRecord } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { validateTransaction } from "@/features/finance/ledger";
import { formatDecimal, MoneyError, parseToMinor } from "@/features/finance/money";
import { isDateKey } from "@/features/habits/keys";
import { useLife } from "@/features/life/LifeProvider";
import { buildRecord } from "../schedule";
import { FREQUENCIES, type Freq, type Recurring } from "../types";

export function RecurringDialog({ item, onClose }: { item?: Recurring; onClose: () => void }) {
  const { uid, accounts, timezone } = useFinance();
  const { today } = useLife();
  const active = accounts.filter((a) => !a.archived);
  const [id] = useState(() => item?.id ?? newId());
  const [type, setType] = useState<Recurring["type"]>(item?.type ?? "expense");
  const [accountId, setAccountId] = useState(item?.accountId ?? active[0]?.id ?? "");
  const [destId, setDestId] = useState(item?.destinationAccountId ?? "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? "");
  const [amount, setAmount] = useState(item ? formatDecimal(item.amountMinor, item.currency).replace(/,/g, "") : "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [frequency, setFrequency] = useState<Freq>(item?.frequency ?? "monthly");
  const [startDate, setStartDate] = useState(item?.startDate ?? today);
  const [endDate, setEndDate] = useState(item?.endDate ?? "");
  const [err, setErr] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const source = accounts.find((a) => a.id === accountId);
  const currency = source?.currency ?? "NGN";
  const cats = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr([]);
    let amountMinor: number;
    try { amountMinor = parseToMinor(amount, currency); } catch (x) { return setErr([x instanceof MoneyError ? x.message : "Enter a valid amount."]); }
    if (!isDateKey(startDate) || (endDate && (!isDateKey(endDate) || endDate < startDate))) return setErr(["Check the dates: the end can't be before the start."]);
    if (!description.trim()) return setErr(["Give it a short description, for example “Rent” or “Salary”."]);
    const now = Date.now();
    const rec: Recurring = {
      id, ownerId: uid, type, amountMinor, currency, accountId, description: description.trim(), notes: item?.notes ?? "", frequency, startDate, endDate: endDate || null,
      skipThrough: item?.skipThrough ?? null, active: item?.active ?? true, createdAt: item?.createdAt ?? now, updatedAt: now,
      ...(type === "transfer" ? { destinationAccountId: destId } : categoryId ? { categoryId } : {}),
    };
    const v = validateTransaction(buildRecord(rec, startDate, uid, timezone, now), accounts, uid); // same checks a real transaction gets
    if (!v.ok) return setErr(v.errors);
    setBusy(true);
    try { await saveRecord(uid, "recurring", id, rec); onClose(); } catch { setErr(["We couldn't save this. Check your connection and try again."]); setBusy(false); }
  }

  if (!active.length) return <Dialog title="Add recurring item" onClose={onClose}><p className="text-sm">Add an account first.</p></Dialog>;
  return (
    <Dialog title={item ? "Edit recurring item" : "Add recurring item"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <p className="text-sm text-muted">Wisora never records these by itself. Each time one comes due, you review it and tap Record.</p>
        <div role="group" aria-label="Type" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
          {(["expense", "income", "transfer"] as const).map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => { setType(t); setCategoryId(""); }} className={`min-h-10 rounded-lg text-sm font-semibold capitalize ${type === t ? "bg-surface shadow-card" : "text-muted"}`}>{t}</button>)}</div>
        <Field id="rc-d" label="Description"><Input id="rc-d" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Rent" /></Field>
        <Field id="rc-a" label={`Amount (${currency})`}><Input id="rc-a" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field id="rc-acc" label={type === "transfer" ? "From account" : "Account"}><Select id="rc-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)} disabled={!!item}>{active.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</Select></Field>
        {type === "transfer" ? <Field id="rc-dest" label="To account"><Select id="rc-dest" value={destId} onChange={(e) => setDestId(e.target.value)}><option value="">Choose…</option>{active.filter((a) => a.id !== accountId && a.currency === currency).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          : <Field id="rc-c" label="Category"><Select id="rc-c" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">Uncategorised</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>}
        <Field id="rc-f" label="Repeats"><Select id="rc-f" value={frequency} onChange={(e) => setFrequency(e.target.value as Freq)}>{FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3"><Field id="rc-s" label="First date"><Input id="rc-s" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field><Field id="rc-e" label="Last date (optional)"><Input id="rc-e" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field></div>
        {err.length > 0 && <Notice tone="error"><ul className="list-disc pl-4">{err.map((m) => <li key={m}>{m}</li>)}</ul></Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
      </form>
    </Dialog>
  );
}
