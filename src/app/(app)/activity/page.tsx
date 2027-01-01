"use client";
import { useState } from "react";
import { Button, Card, EmptyState, Input, Select, Spinner, Badge } from "@/components/ui";
import { ActivityDialog } from "@/features/activities/ActivityDialog";
import { activityStats, newestFirst } from "@/features/activities/stats";
import { STATUSES, type Activity } from "@/features/activities/types";
import { formatMoney } from "@/features/finance/money";
import { useLife } from "@/features/life/LifeProvider";

export default function ActivityPage() {
  const { activities, today, loading, error } = useLife();
  const [editing, setEditing] = useState<Activity | "new" | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  if (loading) return <Spinner />;
  const needle = q.trim().toLowerCase();
  const list = activities.filter((a) => (!month || a.date.startsWith(month)) && (!category || a.category === category) && (!status || a.status === status)
    && (!needle || [a.title, a.category, a.subcategory, a.organisation, a.location, a.description].join(" ").toLowerCase().includes(needle))).sort(newestFirst);
  const s = activityStats(list);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3"><h1 className="text-3xl font-bold tracking-tight">Activity</h1><Button onClick={() => setEditing("new")}>Record</Button></div>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <div className="grid gap-2 sm:grid-cols-4">
        <Input type="search" aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Input type="month" aria-label="Month (clear for all time)" value={month} onChange={(e) => setMonth(e.target.value)} />
        <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{[...new Set(activities.map((a) => a.category))].sort().map((c) => <option key={c}>{c}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((x) => <option key={x}>{x}</option>)}</Select>
      </div>
      <p className="text-sm text-muted">{s.total} recorded · {s.completed} completed · {s.missed} missed · {s.planned} planned{s.completionRate !== null && ` · ${s.completionRate}% completed vs missed`}{s.minutes > 0 && ` · ${Math.round(s.minutes / 6) / 10} hours`}</p>
      {list.length === 0 ? <Card><EmptyState title="Nothing matches" body="Record an activity, or clear the filters." /></Card> : (
        <ul className="space-y-3">{list.map((a) => (
          <li key={a.id}><Card className="p-4"><div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted">{a.date}{a.time && ` · ${a.time}`} · {a.category}</p>
              <p className="font-semibold">{a.title}</p>
              <p className="text-sm text-muted">{[a.organisation, a.location, a.durationMin != null && `${a.durationMin} min`, a.costMinor != null && formatMoney(a.costMinor, a.currency)].filter(Boolean).join(" · ")}</p>
              {/^https?:\/\//i.test(a.link) && <a href={a.link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary">Open link</a>}
              <div><Badge>{a.status}</Badge></div>
            </div>
            <Button variant="ghost" onClick={() => setEditing(a)}>Edit</Button>
          </div></Card></li>))}</ul>)}
      {editing && <ActivityDialog activity={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
