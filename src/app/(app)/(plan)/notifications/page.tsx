"use client";
import { nowMs } from "@/lib/clock";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, EmptyState, Notice } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { updateProfile } from "@/features/auth/profile";
import { useFinance } from "@/features/finance/FinanceProvider";
import { useLife } from "@/features/life/LifeProvider";
import { DEFAULT_PREFS, deriveNotifications, type Prefs } from "@/features/notifications/derive";

const LABELS: [keyof Prefs, string, string][] = [["habits", "Habits", "Habits still open today"], ["budgets", "Budgets", "Nearing or over a budget"], ["goals", "Goals", "Deadlines within a week or passed"]];

export default function NotificationsPage() {
  const { profile, user, refreshProfile } = useAuth();
  const life = useLife(), fin = useFinance();
  const saved = profile?.notificationPrefs ?? DEFAULT_PREFS;
  const [prefs, setPrefs] = useState<Prefs>(saved);
  const [status, setStatus] = useState<string | null>(null);
  const items = deriveNotifications({ habits: life.habits, logs: life.logs, budgets: fin.budgets, savings: fin.goals, lifeGoals: life.goals, transactions: fin.transactions, today: life.today, now: nowMs(), timezone: life.timezone, prefs: saved });

  async function save() {
    setStatus(null);
    try { await updateProfile(user!.uid, { notificationPrefs: prefs }); await refreshProfile(); setStatus("Saved."); } catch { setStatus("Couldn't save. Try again."); }
  }
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
      <Notice>These appear inside Wisora when you open it, worked out from your own records. Wisora does not send push, email or SMS reminders yet.</Notice>
      {items.length === 0 ? <Card><EmptyState title="You're all caught up" body="Nothing needs your attention right now." /></Card> : (
        <ul className="space-y-3">{items.map((n) => (
          <li key={n.id}><Card className="p-4"><p className="font-semibold">{n.title}</p><p className="mt-0.5 text-sm text-muted">{n.body}</p><Link href={n.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">Open</Link></Card></li>))}</ul>)}
      <Card>
        <h2 className="font-semibold">What to show</h2>
        <div className="mt-3 space-y-2">{LABELS.map(([k, l, d]) => (
          <label key={k} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5" checked={prefs[k]} onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))} /><span><span className="font-medium">{l}</span> <span className="text-muted">· {d}</span></span></label>))}</div>
        <div className="mt-3 flex items-center gap-3"><Button onClick={save}>Save</Button>{status && <span role="status" className="text-sm text-muted">{status}</span>}</div>
      </Card>
    </div>
  );
}
