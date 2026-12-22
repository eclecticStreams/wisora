"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { formatDecimal, MoneyError, parseToMinor, SUPPORTED_CURRENCIES } from "../money";
import { newId, saveRecord } from "../data";
import { ACCOUNT_TYPES, type Account, type AccountType } from "../types";
import { useFinance } from "../FinanceProvider";

export function AccountDialog({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { uid, currency: pref } = useFinance();
  const [id] = useState(() => account?.id ?? newId());
  const [name, setName] = useState(account?.name ?? "");
  const [type, setType] = useState<AccountType>(account?.type ?? "bank");
  const [currency, setCurrency] = useState(account?.currency ?? pref);
  const [opening, setOpening] = useState(account ? formatDecimal(account.openingBalanceMinor, account.currency).replace(/,/g, "") : "0");
  const [allowNegative, setAllowNegative] = useState(account?.allowNegative ?? false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!name.trim() || name.trim().length > 60) return setErr("Enter an account name (up to 60 characters).");
    let openingBalanceMinor: number;
    try { openingBalanceMinor = parseToMinor(opening || "0", currency); } catch (x) { return setErr(x instanceof MoneyError ? x.message : "Enter a valid opening balance."); }
    setBusy(true);
    const now = nowMs();
    try {
      await saveRecord(uid, "accounts", id, {
        id, ownerId: uid, name: name.trim(), type, currency, openingBalanceMinor, archived: account?.archived ?? false,
        allowNegative, createdAt: account?.createdAt ?? now, updatedAt: now,
      });
      onClose();
    } catch { setErr("We couldn't save this account. Check your connection and try again."); setBusy(false); }
  }

  return (
    <Dialog title={account ? "Edit account" : "Add account"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <p className="text-sm text-muted">This is a record you keep in Wisora. It does not connect to or create a real bank or wallet account.</p>
        <Field id="a-name" label="Name" hint="For example GTBank, OPay or Cash."><Input id="a-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
        <Field id="a-type" label="Type"><Select id="a-type" value={type} onChange={(e) => setType(e.target.value as AccountType)}>{ACCOUNT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></Field>
        <Field id="a-cur" label="Currency" hint={account ? "Currency can't be changed after an account is created." : undefined}>
          <Select id="a-cur" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={!!account}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
        </Field>
        <Field id="a-open" label="Opening balance" hint="What this account held when you started tracking it. Editing it changes the account's balance.">
          <Input id="a-open" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} />
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} />Allow this balance to go below zero (for overdrafts or credit)</label>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save account"}</Button></div>
      </form>
    </Dialog>
  );
}
