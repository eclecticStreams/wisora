"use client";
import { InstallPrompt } from "@/features/pwa/InstallPrompt";
import { nowMs } from "@/lib/clock";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { buildCompass, type CompassAction } from "@/features/compass/build";
import { useCompassHidden } from "@/features/compass/useHidden";
import { saveRecord } from "@/features/finance/data";
import { ActivityOverview } from "@/features/activities/ActivityOverview";
import { useFinance } from "@/features/finance/FinanceProvider";
import { logId } from "@/features/habits/types";
import { useLife } from "@/features/life/LifeProvider";

const linkCls = "inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover";

export default function HomePage() {
  const { profile } = useAuth();
  const life = useLife(), fin = useFinance();
  const { hidden, hide, clear, count } = useCompassHidden(life.uid, life.today);
  const [err, setErr] = useState<string | null>(null);
  const first = profile?.fullName.split(" ")[0] ?? "";
  const c = useMemo(() => buildCompass({
    habits: life.habits, logs: life.logs, notes: life.notes, obstacles: life.obstacles, recurring: fin.recurring, budgets: fin.budgets, savings: fin.goals, lifeGoals: life.goals,
    transactions: fin.transactions, accounts: fin.accounts, today: life.today, now: nowMs(), timezone: life.timezone, currency: profile?.currency ?? "NGN", hidden,
  }), [life.habits, life.logs, life.notes, life.obstacles, fin.recurring, life.goals, life.today, life.timezone, fin.budgets, fin.goals, fin.transactions, fin.accounts, profile?.currency, hidden]);

  async function complete(a: CompassAction, minimum: boolean) {
    setErr(null);
    if (!a.habitId) return;
    const id = logId(a.habitId, life.today), now = nowMs();
    try { await saveRecord(life.uid, "habitLogs", id, { id, ownerId: life.uid, habitId: a.habitId, date: life.today, value: null, note: "", ...(minimum ? { minimum: true } : {}), createdAt: now, updatedAt: now }); }
    catch { setErr("Couldn't save that. Check your connection and try again."); }
  }

  const actionButtons = (a: CompassAction) => (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {a.habitId && a.yesNo ? <>
        <Button onClick={() => complete(a, false)}>Mark done</Button>
        {a.canMinimum && <Button variant="secondary" onClick={() => complete(a, true)}>Do the minimum</Button>}
      </> : a.href && <Link href={a.href} className={linkCls}>{a.habitId ? "Log it" : "Open"}</Link>}
      <Button variant="ghost" onClick={() => hide(a.id, 1)}>Not today</Button>
      <Button variant="ghost" onClick={() => hide(a.id, 3)}>Later</Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{first ? `Hello, ${first}` : "Hello"}</h1>
        <p className="mt-1 text-muted">Your Daily Compass for {life.today}: where you are, what matters, and the easiest next step.</p>
      </header>
      {err && <Notice tone="error">{err}</Notice>}

      {c.empty ? (
        <Card>
          <h2 className="font-semibold">Start with one small thing</h2>
          <p className="mt-1 text-sm text-muted">Nothing is recorded yet, so there is nothing to show. Pick one to begin, or use the + button any time.</p>
          <div className="mt-4 flex flex-wrap gap-3"><Link href="/money/accounts" className={linkCls}>Add an account</Link><Link href="/habits" className={linkCls}>Add a habit</Link><Link href="/goals" className={linkCls}>Add a goal</Link></div>
        </Card>
      ) : (<>
        <Card className="border-primary">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Smallest next step</p>
          {c.smallest ? (<><h2 className="mt-1 text-lg font-semibold">{c.smallest.title}</h2><p className="text-sm text-muted">{c.smallest.why}</p>{actionButtons(c.smallest)}</>)
            : <><h2 className="mt-1 text-lg font-semibold">You're caught up</h2><p className="text-sm text-muted">Nothing needs you right now. Rest counts too.</p></>}
        </Card>

        <section aria-labelledby="where"><h2 id="where" className="text-lg font-semibold">Where you are right now</h2>
          <Card className="mt-2"><dl className="grid gap-3 sm:grid-cols-2">{c.where.map((w) => <div key={w.label}><dt className="text-xs text-muted">{w.label}</dt><dd className="font-semibold">{w.value}</dd></div>)}</dl>
            <p className="mt-3 text-xs text-muted">Figures come from what you have recorded. Balances are your own records and may differ from real accounts.</p></Card></section>

        <section aria-labelledby="matters"><h2 id="matters" className="text-lg font-semibold">What matters most today</h2>
          {c.priorities.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing is pressing. {count > 0 && "Some suggestions are hidden."}</p> : (
            <ol className="mt-2 space-y-3">{c.priorities.map((a, i) => (
              <li key={a.id}><Card className="p-4"><div className="flex gap-3"><span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold">{i + 1}</span>
                <div className="min-w-0 flex-1"><p className="font-semibold">{a.title}</p><p className="text-sm text-muted">{a.why}</p>{actionButtons(a)}</div></div></Card></li>))}</ol>)}
          {count > 0 && <p className="mt-3 text-sm text-muted">{count} suggestion{count === 1 ? " is" : "s are"} hidden on this device. <button className="text-primary underline" onClick={clear}>Show them again</button></p>}
        </section>

        <p className="text-sm text-muted">Today's habits: {c.habits.total ? `${c.habits.done} of ${c.habits.total} done.` : "none due."} <Link className="text-primary underline" href="/habits">Open Habits</Link></p>
      </>)}
      <InstallPrompt />
      <ActivityOverview />
    </div>
  );
}
