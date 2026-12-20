"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { fromDateInput, toDateInput } from "../dates";
import { newId, saveRecord } from "../data";
import { formatDecimal, MoneyError, parseToMinor } from "../money";
import type { SavingsGoal } from "../types";
import { useFinance } from "../FinanceProvider";

export function GoalDialog({ goal, onClose }: { goal?: SavingsGoal; onClose: () => void }) {
  const { uid, timezone, accounts } = useFinance();
  const usable = accounts.filter((a) => !a.archived);
  const [id] = useState(() => goal?.id ?? newId());
  const [name, setName] = useState(goal?.name ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [accountId, setAccountId] = useState(goal?.accountId ?? usable.find((a) => a.type === "savings")?.id ?? usable[0]?.id ?? "");
  const account = accounts.find((a) => a.id === accountId);
  const [target, setTarget] = useState(goal ? formatDecimal(goal.targetMinor, goal.currency).replace(/,/g, "") : "");
  const [deadline, setDeadline] = useState(goal?.deadlineAt ? toDateInput(goal.deadlineAt, timezone) : "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!name.trim()) return setErr("Give the goal a name.");
    if (!account) return setErr("Choose the account where this saving is tracked.");
    let targetMinor: number;
    try { targetMinor = parseToMinor(target, account.currency); } catch (x) { return setErr(x instanceof MoneyError ? x.message : "Enter a valid target."); }
    if (targetMinor <= 0) return setErr("The target must be more than zero.");
    const deadlineAt = deadline ? fromDateInput(deadline, timezone) : null;
    if (deadline && deadlineAt === null) return setErr("Choose a valid deadline.");
    setBusy(true); const now = nowMs();
    try {
      await saveRecord(uid, "savingsGoals", id, { id, ownerId: uid, name: name.trim(), description: description.trim(), targetMinor, currency: account.currency, deadlineAt, accountId, status: goal?.status ?? "active", createdAt: goal?.createdAt ?? now, updatedAt: now });
      onClose();
    } catch { setErr("We couldn't save this goal. Try again."); setBusy(false); }
  }

  if (!usable.length) return <Dialog title="Add savings goal" onClose={onClose}><p className="text-sm">Add an account first. Savings are tracked in one of your accounts.</p></Dialog>;
  return (
    <Dialog title={goal ? "Edit savings goal" : "Add savings goal"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field id="g-name" label="Goal name"><Input id="g-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
        <Field id="g-desc" label="Description (optional)"><Input id="g-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} /></Field>
        <Field id="g-acc" label="Account where it's saved" hint="Contributions are transfers into this account. The goal's currency follows it.">
          <Select id="g-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)} disabled={!!goal}>{usable.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</Select>
        </Field>
        <Field id="g-tgt" label={`Target amount (${account?.currency ?? ""})`}><Input id="g-tgt" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
        <Field id="g-dl" label="Deadline (optional)"><Input id="g-dl" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save goal"}</Button></div>
      </form>
    </Dialog>
  );
}
