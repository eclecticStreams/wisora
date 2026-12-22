"use client";
import { useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, Notice } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { removeRecord, saveMany, saveRecord } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { validateTransaction, wouldOverdraw } from "@/features/finance/ledger";
import { formatMoney } from "@/features/finance/money";
import type { Transaction } from "@/features/finance/types";
import { addDays } from "@/features/habits/keys";
import { useLife } from "@/features/life/LifeProvider";
import { buildRecord, dueOccurrences, nextOccurrence } from "@/features/recurring/schedule";
import { FREQUENCIES, type Recurring } from "@/features/recurring/types";
import { RecurringDialog } from "@/features/recurring/ui/RecurringDialog";
import { nowMs } from "@/lib/clock";

export default function RecurringPage() {
  const f = useFinance();
  const { today } = useLife();
  const [editing, setEditing] = useState<Recurring | "new" | null>(null);
  const [deleting, setDeleting] = useState<Recurring | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const recorded = useMemo(() => new Set(f.transactions.map((t) => t.id)), [f.transactions]);
  const due = useMemo(() => f.recurring.flatMap((r) => dueOccurrences(r, recorded, today).map((date) => ({ r, date }))).sort((a, b) => a.date.localeCompare(b.date)), [f.recurring, recorded, today]);
  const acct = (id?: string) => f.accounts.find((a) => a.id === id)?.name ?? "Unknown account";

  async function record(items: { r: Recurring; date: string }[]) {
    setMsg(null); setBusy(true);
    const accepted: Transaction[] = [], problems: string[] = [];
    for (const { r, date } of items) { // oldest first so each sees the balance the earlier ones leave
      const t = buildRecord(r, date, f.uid, f.timezone, nowMs());
      const v = validateTransaction(t, f.accounts, f.uid);
      if (!v.ok) problems.push(`${r.description} on ${date}: ${v.errors[0]}`);
      else if (wouldOverdraw(t, f.accounts, [...f.transactions, ...accepted])) problems.push(`${r.description} on ${date}: would take ${acct(r.accountId)} below zero`);
      else accepted.push(t);
    }
    try {
      if (accepted.length) await saveMany(f.uid, "transactions", "Record recurring items", accepted, 20);
      setMsg({ tone: problems.length ? "error" : "success", text: `${accepted.length ? `Recorded ${accepted.length}. ` : ""}${problems.length ? `Not recorded: ${problems.join("; ")}.` : ""}` });
    } catch { setMsg({ tone: "error", text: "The server did not accept that. Nothing was recorded." }); }
    finally { setBusy(false); }
  }
  const patch = async (r: Recurring, change: Partial<Recurring>) => { setMsg(null); try { await saveRecord(f.uid, "recurring", r.id, { ...r, ...change, updatedAt: nowMs() }); } catch { setMsg({ tone: "error", text: "Couldn't update that. Try again." }); } };
  const skip = (r: Recurring, date: string) => patch(r, { skipThrough: r.skipThrough && r.skipThrough > date ? r.skipThrough : date });
  const toggle = (r: Recurring) => patch(r, r.active ? { active: false } : { active: true, skipThrough: (() => { const y = addDays(today, -1); return r.skipThrough && r.skipThrough > y ? r.skipThrough : y; })() });
  const amountText = (r: Recurring) => `${r.type === "income" ? "+" : r.type === "expense" ? "−" : ""}${formatMoney(r.amountMinor, r.currency)}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><p className="max-w-xl text-sm text-muted">Things that repeat, like salary, rent or a subscription. They are never recorded automatically: each one that comes due waits here for you to confirm it.</p><Button onClick={() => setEditing("new")}>Add recurring item</Button></div>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {due.length > 0 && (
        <Card className="border-primary"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Due now ({due.length})</h2><Button onClick={() => record(due)} disabled={busy}>Record all {due.length}</Button></div>
          <ul className="mt-2 divide-y divide-border">{due.map(({ r, date }) => {
            const earlier = due.some((x) => x.r.id === r.id && x.date < date);
            return (<li key={r.id + date} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="min-w-0"><span className="font-medium">{r.description}</span><span className="block text-xs text-muted">{date} · {r.type === "transfer" ? `${acct(r.accountId)} → ${acct(r.destinationAccountId)}` : acct(r.accountId)}</span></span>
              <span className="flex items-center gap-2"><span className="font-semibold tabular-nums">{amountText(r)}</span><Button variant="secondary" onClick={() => record([{ r, date }])} disabled={busy}>Record</Button><Button variant="ghost" onClick={() => skip(r, date)} disabled={busy}>{earlier ? "Skip this and earlier" : "Skip"}</Button></span></li>); })}</ul></Card>)}

      {f.recurring.length === 0 ? <Card><EmptyState title="Nothing recurring yet" body="Add anything that repeats on a schedule, and Wisora will remind you when it comes due." /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2">{f.recurring.map((r) => {
          const next = nextOccurrence(r, today), freq = FREQUENCIES.find(([v]) => v === r.frequency)?.[1];
          return (<li key={r.id}><Card><div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{r.description}</h2><p className="text-xs text-muted">{freq} · {r.type === "transfer" ? `${acct(r.accountId)} → ${acct(r.destinationAccountId)}` : acct(r.accountId)}</p></div>{!r.active && <Badge>Paused</Badge>}</div>
            <p className="mt-2 text-xl font-bold tabular-nums">{amountText(r)}</p>
            <p className="text-xs text-muted">{r.active ? (next ? `Next: ${next}` : "No more dates") : "Paused: nothing will come due until you resume"}{r.endDate ? ` · ends ${r.endDate}` : ""}</p>
            <div className="mt-3 flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setEditing(r)}>Edit</Button><Button variant="ghost" onClick={() => toggle(r)}>{r.active ? "Pause" : "Resume"}</Button><Button variant="ghost" className="text-danger" onClick={() => setDeleting(r)}>Delete</Button></div></Card></li>); })}</ul>)}
      {editing && <RecurringDialog item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDialog title="Delete this recurring item?" body="Transactions you already recorded from it stay in your history. Nothing else changes." confirmLabel="Delete" onClose={() => setDeleting(null)}
        onConfirm={async () => { try { await removeRecord(f.uid, "recurring", deleting.id); } catch { setMsg({ tone: "error", text: "Couldn't delete it." }); } setDeleting(null); }} />}
    </div>
  );
}
