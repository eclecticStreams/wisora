"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { EXPENSE_CATEGORIES } from "@/config/categories";
import { dateInputToStart, fromDateInput, toDateInput } from "../dates";
import { newId, saveRecord } from "../data";
import { formatDecimal, MoneyError, parseToMinor, SUPPORTED_CURRENCIES } from "../money";
import type { Budget } from "../types";
import { useFinance } from "../FinanceProvider";

export function BudgetDialog({ budget, onClose }: { budget?: Budget; onClose: () => void }) {
  const { uid, timezone, currency: pref, accounts } = useFinance();
  const [id] = useState(() => budget?.id ?? newId());
  const [name, setName] = useState(budget?.name ?? "");
  const [categoryId, setCategoryId] = useState(budget?.categoryId ?? "");
  const [currency, setCurrency] = useState(budget?.currency ?? accounts[0]?.currency ?? pref);
  const [amount, setAmount] = useState(budget ? formatDecimal(budget.amountMinor, budget.currency).replace(/,/g, "") : "");
  const [period, setPeriod] = useState<Budget["period"]>(budget?.period ?? "monthly");
  const [start, setStart] = useState(budget?.startAt ? toDateInput(budget.startAt, timezone) : "");
  const [end, setEnd] = useState(budget?.endAt ? toDateInput(budget.endAt - 1, timezone) : ""); // inclusive in the UI
  const [warn, setWarn] = useState(String(budget?.warnPct ?? 80));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!name.trim()) return setErr("Give the budget a name.");
    let amountMinor: number;
    try { amountMinor = parseToMinor(amount, currency); } catch (x) { return setErr(x instanceof MoneyError ? x.message : "Enter a valid amount."); }
    if (amountMinor <= 0) return setErr("The budget amount must be more than zero.");
    const warnPct = Number(warn);
    if (!Number.isInteger(warnPct) || warnPct < 1 || warnPct > 100) return setErr("Warning threshold must be a whole number from 1 to 100.");
    let startAt: number | null = null, endAt: number | null = null;
    if (period === "custom") {
      startAt = dateInputToStart(start, timezone);
      endAt = fromDateInput(end, timezone, true);
      if (startAt === null || endAt === null || endAt <= startAt) return setErr("Choose a start date and an end date that is on or after it.");
    }
    setBusy(true); const now = nowMs();
    try {
      await saveRecord(uid, "budgets", id, { id, ownerId: uid, name: name.trim(), categoryId: categoryId || null, amountMinor, currency, period, startAt, endAt, warnPct, archived: budget?.archived ?? false, createdAt: budget?.createdAt ?? now, updatedAt: now });
      onClose();
    } catch { setErr("We couldn't save this budget. Try again."); setBusy(false); }
  }

  return (
    <Dialog title={budget ? "Edit budget" : "Add budget"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field id="b-name" label="Name"><Input id="b-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
        <Field id="b-cat" label="Category" hint="A budget is a plan. Spending is measured from your recorded expenses."><Select id="b-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">All expenses</option>{EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field id="b-amt" label="Budget amount"><Input id="b-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field id="b-cur" label="Currency"><Select id="b-cur" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={!!budget}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        </div>
        <Field id="b-per" label="Period"><Select id="b-per" value={period} onChange={(e) => setPeriod(e.target.value as Budget["period"])}><option value="monthly">Monthly (repeats each calendar month)</option><option value="weekly">Weekly (repeats Monday to Sunday)</option><option value="custom">Custom dates</option></Select></Field>
        {period === "custom" && <div className="grid grid-cols-2 gap-3"><Field id="b-s" label="Start"><Input id="b-s" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field><Field id="b-e" label="End (inclusive)"><Input id="b-e" type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></Field></div>}
        <Field id="b-w" label="Warn me at (% spent)"><Input id="b-w" inputMode="numeric" value={warn} onChange={(e) => setWarn(e.target.value)} /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save budget"}</Button></div>
      </form>
    </Dialog>
  );
}
