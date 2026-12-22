"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { useFinance } from "@/features/finance/FinanceProvider";
import { updateAccountArchived } from "@/features/finance/accountActions";
import { formatMoney } from "@/features/finance/money";
import { ACCOUNT_TYPES, type Account } from "@/features/finance/types";
import { AccountDialog } from "@/features/finance/ui/AccountDialog";

export default function AccountsPage() {
  const f = useFinance();
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const list = f.accounts.filter((a) => showArchived || !a.archived);

  async function toggleArchive(a: Account) {
    setErr(null);
    try { await updateAccountArchived(f.uid, a, !a.archived); } catch { setErr("Couldn't update the account. Try again."); }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />Show archived</label>
        <Button onClick={() => setEditing("new")}>Add account</Button>
      </div>
      {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
      {list.length === 0 ? <Card><EmptyState title="No accounts yet" body="One account is enough. Many people start with Cash." /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2">{list.map((a) => (
          <li key={a.id}><Card>
            <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{a.name}</h2><p className="text-xs text-muted">{ACCOUNT_TYPES.find((t) => t.id === a.type)?.label} · {a.currency}</p></div>{a.archived && <Badge>Archived</Badge>}</div>
            <p className="mt-3 text-2xl font-bold tabular-nums">{f.ledgerError ? "—" : formatMoney(f.balances.get(a.id) ?? 0, a.currency)}</p>
            <p className="text-xs text-muted">Opening balance {formatMoney(a.openingBalanceMinor, a.currency)} plus your recorded transactions.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/money/transactions?account=${a.id}`} className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-2">History</Link>
              <Button variant="secondary" onClick={() => setEditing(a)}>Edit</Button>
              <Button variant="ghost" onClick={() => toggleArchive(a)}>{a.archived ? "Restore" : "Archive"}</Button>
            </div>
          </Card></li>))}</ul>)}
      {editing && <AccountDialog account={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
