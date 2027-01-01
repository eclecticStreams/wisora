"use client";
import Link from "next/link";
import { Card } from "@/components/ui";
import { addMonths } from "@/features/habits/keys";
import { useLife } from "@/features/life/LifeProvider";
import { insights } from "./insights";
import { buildReport } from "./report";
import { newestFirst } from "./stats";
import type { Activity } from "./types";

const List = ({ title, rows }: { title: string; rows: Activity[] }) => rows.length === 0 ? null : (
  <div><h3 className="text-sm font-semibold">{title}</h3><ul className="text-sm text-muted">{rows.map((a) => <li key={a.id}>{a.date} · {a.title}</li>)}</ul></div>
);

export function ActivityOverview() {
  const { activities, today } = useLife();
  const months = [-5, -4, -3, -2, -1, 0].map((i) => addMonths(`${today.slice(0, 7)}-01`, i).slice(0, 7));
  const counts = months.map((m) => activities.filter((a) => a.status === "completed" && a.date.startsWith(m)).length);
  const max = Math.max(1, ...counts);
  const r = new Map(buildReport(activities, today.slice(0, 7)));
  const notes = insights(r, new Map(buildReport(activities, months[4]!)));
  const sorted = [...activities].sort(newestFirst);
  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold">This month</h2><Link href="/reports" className="text-sm font-semibold text-primary">Full report</Link></div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {["Activities completed", "Creative works completed", "Events attended", "Events missed", "Applications submitted", "Football matches played"].map((k) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="text-2xl font-bold">{r.get(k) ?? 0}</dd></div>)}
      </dl>
      <div role="img" aria-label={`Completed activities by month: ${months.map((m, i) => `${m} ${counts[i]}`).join(", ")}`} className="flex h-32 items-end gap-2">
        {months.map((m, i) => <div key={m} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs text-muted"><span>{counts[i]}</span><div className="w-full rounded-t bg-primary" style={{ height: `${(counts[i]! / max) * 70}%` }} /><span>{m.slice(5)}</span></div>)}
      </div>
      {notes.slice(0, 2).map((n) => <p key={n.fact} className="text-sm"><span className="font-semibold">Recorded: </span>{n.fact} <span className="text-muted">Suggestion: {n.suggestion}</span></p>)}
      <List title="Today" rows={sorted.filter((a) => a.date === today)} />
      <List title="Coming up" rows={sorted.filter((a) => a.status === "planned" && a.date >= today).reverse().slice(0, 3)} />
      <List title="Recent achievements" rows={sorted.filter((a) => a.category === "Achievement" && a.status === "completed").slice(0, 3)} />
    </Card>
  );
}
