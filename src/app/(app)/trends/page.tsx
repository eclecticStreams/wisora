"use client";
import { Bars } from "@/features/activities/Bars";
import { clientRevenue, followerTrends, semesters } from "@/features/activities/trends";
import { Card, Spinner } from "@/components/ui";
import { useLife } from "@/features/life/LifeProvider";

const pct = (v: number | null) => (v === null ? "not enough data" : `${v > 0 ? "+" : ""}${v}%`);

export default function TrendsPage() {
  const { activities, today, loading, error } = useLife();
  if (loading) return <Spinner />;
  const social = followerTrends(activities), school = semesters(activities), revenue = clientRevenue(activities, today.slice(0, 4));
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">Trends</h1>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <h2 className="text-xl font-bold">Social following</h2>
      {social.length === 0 && <p className="text-sm text-muted">Record a &quot;Social media&quot; activity with an account and follower count.</p>}
      {social.map((s) => <Card key={s.name} className="space-y-3 p-4">
        <p className="text-sm">Since {s.previous?.month ?? "last snapshot"}: <b>{pct(s.monthly)}</b> · Since {s.lastYear?.month ?? "last year"}: <b>{pct(s.yearly)}</b></p>
        <Bars title={s.name} data={s.points.slice(-12).map((p) => ({ label: p.month, value: p.value }))} />
      </Card>)}
      <h2 className="text-xl font-bold">Semesters</h2>
      {school.length === 0 ? <p className="text-sm text-muted">Record an &quot;Academic&quot; activity with a semester and GPA.</p> : <Card className="overflow-x-auto p-4"><table className="w-full text-sm">
        <thead><tr className="text-left text-muted"><th>Semester</th><th>GPA</th><th>Change</th><th>CGPA</th></tr></thead>
        <tbody>{school.map((r, i) => { const before = school[i - 1]?.gpa; return <tr key={r.semester} className="border-t border-border"><td className="py-2">{r.semester}</td><td>{r.gpa?.toFixed(2) ?? "—"}</td><td>{r.gpa !== undefined && before !== undefined ? `${r.gpa >= before ? "+" : ""}${(r.gpa - before).toFixed(2)}` : "—"}</td><td>{r.cgpa?.toFixed(2) ?? "—"}</td></tr>; })}</tbody>
      </table></Card>}
      <h2 className="text-xl font-bold">Client revenue, {today.slice(0, 4)}</h2>
      {revenue.length === 0 ? <p className="text-sm text-muted">Add revenue to a &quot;Creative work&quot; activity.</p> : <Card className="p-4"><ul className="text-sm">{revenue.map((r) => <li key={r.client + r.currency} className="flex justify-between gap-3 py-1"><span>{r.client}</span><b>{r.currency} {r.total.toLocaleString("en-NG", { maximumFractionDigits: 2 })}</b></li>)}</ul></Card>}
    </div>
  );
}
