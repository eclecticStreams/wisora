"use client";
import { nowMs } from "@/lib/clock";
import { useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, Notice } from "@/components/ui";
import { saveRecord } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { formatMoney } from "@/features/finance/money";
import { useAuth } from "@/features/auth/AuthProvider";
import { useLife } from "@/features/life/LifeProvider";
import { periodRange, periodStart, recommend, shiftPeriod, snapshot } from "@/features/review/snapshot";
import type { Review, ReviewKind } from "@/features/review/types";

const KINDS: [ReviewKind, string][] = [["day", "Daily"], ["week", "Weekly"], ["month", "Monthly"]];
const PROMPTS: [keyof Pick<Review, "wentWell" | "didntGoWell" | "obstacles" | "change">, string][] = [["wentWell", "What went well?"], ["didntGoWell", "What did not go as planned?"], ["obstacles", "What obstacles appeared?"], ["change", "What should change?"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const label = (k: ReviewKind, start: string) => { const { from, to } = periodRange(k, start); return k === "day" ? from : k === "week" ? `${from} to ${to}` : `${MONTHS[Number(from.slice(5, 7)) - 1]} ${from.slice(0, 4)}`; };

function Form({ review, kind, start }: { review?: Review; kind: ReviewKind; start: string }) {
  const { uid } = useLife();
  const [v, setV] = useState({ wentWell: review?.wentWell ?? "", didntGoWell: review?.didntGoWell ?? "", obstacles: review?.obstacles ?? "", change: review?.change ?? "" });
  const [status, setStatus] = useState<string | null>(null);
  async function save() {
    setStatus(null); const id = `${kind}_${start}`, now = nowMs();
    try { await saveRecord(uid, "reviews", id, { id, ownerId: uid, kind, period: start, ...v, createdAt: review?.createdAt ?? now, updatedAt: now }); setStatus("Saved."); }
    catch { setStatus("Couldn't save. Try again."); }
  }
  return (
    <Card><h2 className="font-semibold">Your reflection</h2>
      <div className="mt-3 space-y-4">{PROMPTS.map(([k, q]) => (
        <div key={k}><label htmlFor={`rv-${k}`} className="text-sm font-medium">{q}</label>
          <textarea id={`rv-${k}`} rows={3} maxLength={2000} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-base text-text" /></div>))}</div>
      <div className="mt-4 flex items-center gap-3"><Button onClick={save}>Save review</Button>{status && <span role="status" className="text-sm text-muted">{status}</span>}</div>
    </Card>
  );
}

export default function ReviewPage() {
  const life = useLife(), fin = useFinance(), { profile } = useAuth();
  const [kind, setKind] = useState<ReviewKind>("week");
  const [start, setStart] = useState(periodStart("week", life.today));
  const current = periodStart(kind, life.today);
  const input = useMemo(() => ({ habits: life.habits, logs: life.logs, lifeGoals: life.goals, savings: fin.goals, transactions: fin.transactions, accounts: fin.accounts, today: life.today, timezone: life.timezone, currency: profile?.currency ?? "NGN" }),
    [life.habits, life.logs, life.goals, fin.goals, fin.transactions, fin.accounts, life.today, life.timezone, profile?.currency]);
  const snap = useMemo(() => snapshot(input, kind, start), [input, kind, start]);
  const recs = useMemo(() => recommend(snap, input, kind), [snap, input, kind]);
  const review = life.reviews.find((r) => r.id === `${kind}_${start}`);
  const past = [...life.reviews].sort((a, b) => b.period.localeCompare(a.period)).slice(0, 8);
  const pick = (k: ReviewKind) => { setKind(k); setStart(periodStart(k, life.today)); };

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">Review</h1>
      <div role="group" aria-label="Review type" className="flex flex-wrap gap-2">{KINDS.map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => pick(k)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${kind === k ? "bg-primary text-on-primary" : "bg-surface-2 text-muted"}`}>{l}</button>)}</div>
      <div className="flex items-center justify-between gap-2"><Button variant="secondary" onClick={() => setStart(shiftPeriod(kind, start, -1))} aria-label="Previous period">‹ Earlier</Button>
        <p className="text-center font-semibold" aria-live="polite">{label(kind, start)}{start === current ? " (now)" : ""}</p>
        <Button variant="secondary" onClick={() => setStart(shiftPeriod(kind, start, 1))} disabled={start >= current} aria-label="Next period">Later ›</Button></div>
      {start === current && <Notice>This period is still in progress, so the numbers below are partial.</Notice>}

      <Card><h2 className="font-semibold">What your records show</h2>
        {!snap.money && snap.habits.length === 0 && snap.goals.length === 0 && snap.savings.length === 0 ? <div className="mt-2"><EmptyState title="Nothing recorded in this period" body="Habit logs, transactions and goal progress for this period will appear here." /></div> : (
          <div className="mt-3 space-y-4">
            {snap.money && <div><p className="text-xs font-semibold text-muted">Money ({snap.money.currency})</p><p className="text-sm">In {formatMoney(snap.money.incomeMinor, snap.money.currency)}, out {formatMoney(snap.money.expenseMinor, snap.money.currency)}, net {formatMoney(snap.money.netMinor, snap.money.currency)} across {snap.money.count} transactions. Transfers are excluded.</p></div>}
            {snap.savings.length > 0 && <div><p className="text-xs font-semibold text-muted">Savings contributions</p><ul className="text-sm">{snap.savings.map((s) => <li key={s.id}>{s.name}: {formatMoney(s.contributedMinor, s.currency)}</li>)}</ul></div>}
            {snap.habits.length > 0 && <div><p className="text-xs font-semibold text-muted">Habits</p><ul className="mt-1 space-y-2">{snap.habits.map((h) => (<li key={h.id}><div className="flex justify-between text-sm"><span>{h.name}</span><span className="tabular-nums">{h.done} of {h.scheduled}{h.atMinimum ? ` (${h.atMinimum} at minimum)` : ""} · {h.rate}%</span></div><div className="mt-1 h-2 rounded-full bg-surface-2" aria-hidden><div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, h.rate)}%` }} /></div></li>))}</ul></div>}
            {snap.goals.length > 0 && <div><p className="text-xs font-semibold text-muted">Goal progress logged</p><ul className="text-sm">{snap.goals.map((g) => <li key={g.id}>{g.name}: now at {g.latest}{g.unit ? " " + g.unit : ""} ({g.entries} update{g.entries === 1 ? "" : "s"})</li>)}</ul></div>}
          </div>)}
      </Card>

      <Card><h2 className="font-semibold">Things to consider</h2><p className="mt-1 text-xs text-muted">Worked out from the numbers above. They are prompts, not instructions.</p><ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{recs.map((r) => <li key={r}>{r}</li>)}</ul></Card>
      <Form key={`${kind}_${start}`} review={review} kind={kind} start={start} />

      {past.length > 0 && <Card><h2 className="font-semibold">Past reviews</h2><ul className="mt-2 divide-y divide-border">{past.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="min-w-0"><Badge>{r.kind}</Badge> <span className="ml-1">{label(r.kind, r.period)}</span><span className="block truncate text-muted">{r.wentWell || r.change || r.didntGoWell || r.obstacles}</span></span>
          <Button variant="ghost" onClick={() => { setKind(r.kind); setStart(r.period); }}>Open</Button></li>))}</ul></Card>}
    </div>
  );
}
