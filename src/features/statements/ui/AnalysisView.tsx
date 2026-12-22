import { Badge, Card } from "@/components/ui";
import { formatMoney } from "@/features/finance/money";
import type { Analysis } from "../analyze";

const BASIS = { statement: "From your statement", arithmetic: "Simple arithmetic", assumption: "Assumption" } as const;

export function AnalysisView({ a, currency }: { a: Analysis; currency: string }) {
  const money = (n: number) => formatMoney(n, currency);
  if (!a.coverage) return null;
  const maxCat = a.categories[0]?.totalMinor || 1;
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-semibold">Summary of the rows you're importing</h2>
        <ul className="mt-3 space-y-2">{a.summary.map((s) => <li key={s.text} className="text-sm"><Badge>{BASIS[s.basis]}</Badge> <span className="ml-1">{s.text}</span></li>)}</ul>
        {a.notes.map((n) => <p key={n} className="mt-2 text-xs text-muted">{n}</p>)}
      </Card>
      <Card>
        <h2 className="font-semibold">Month by month</h2>
        <div className="mt-2 overflow-x-auto"><table className="w-full min-w-80 text-left text-sm"><thead><tr className="text-xs text-muted"><th className="py-1 font-medium">Month</th><th className="font-medium">In</th><th className="font-medium">Out</th><th className="font-medium">Net</th></tr></thead>
          <tbody>{a.months.map((m) => <tr key={m.month} className="border-t border-border"><td className="py-2">{m.month}{a.highSpendMonths.includes(m.month) ? " · high spend" : ""}</td><td className="tabular-nums">{money(m.incomeMinor)}</td><td className="tabular-nums">{money(m.expenseMinor)}</td><td className="tabular-nums">{money(m.netMinor)}</td></tr>)}</tbody></table></div>
        {a.comparison && <p className="mt-3 text-sm">{a.comparison.latest} vs {a.comparison.previous}: spending {a.comparison.deltaExpenseMinor >= 0 ? "up" : "down"} {money(Math.abs(a.comparison.deltaExpenseMinor))}{a.comparison.topChanges.length ? `, mostly ${a.comparison.topChanges.map((c) => `${c.label} (${c.deltaMinor >= 0 ? "+" : "−"}${money(Math.abs(c.deltaMinor))})`).join(", ")}` : ""}.</p>}
      </Card>
      <Card>
        <h2 className="font-semibold">Where the money went</h2>
        <ul className="mt-3 space-y-2">{a.categories.map((c) => <li key={c.id || "none"}><div className="flex justify-between text-sm"><span>{c.label} <span className="text-muted">({c.sharePct}%)</span></span><span className="tabular-nums">{money(c.totalMinor)}</span></div><div className="mt-1 h-2 rounded-full bg-surface-2" aria-hidden><div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, (c.totalMinor / maxCat) * 100)}%` }} /></div></li>)}</ul>
        <p className="mt-2 text-xs text-muted">Categories are suggestions from the descriptions, plus any you changed below.</p>
      </Card>
      {a.recurring.length > 0 && <Card><h2 className="font-semibold">Recurring payments</h2><ul className="mt-2 space-y-1 text-sm">{a.recurring.map((r) => <li key={r.key}>{r.label} · about {money(r.medianMinor)} · {r.months} months · <span className="text-muted">{r.confidence === "likely" ? "likely recurring" : "possibly recurring"}</span></li>)}</ul></Card>}
      {(a.unusual.length > 0 || a.duplicates.length > 0) && <Card><h2 className="font-semibold">Worth a second look</h2>
        {a.unusual.length > 0 && <><p className="mt-2 text-xs font-semibold text-muted">Unusually large expenses compared with the rest</p><ul className="mt-1 space-y-1 text-sm">{a.unusual.map((u) => <li key={u.index}>{u.date} · {u.description || "No description"} · {money(u.amountMinor)}</li>)}</ul></>}
        {a.duplicates.length > 0 && <><p className="mt-3 text-xs font-semibold text-muted">Identical lines on the same day (could be real, could be a repeat)</p><ul className="mt-1 space-y-1 text-sm">{a.duplicates.map((d) => <li key={d.date + d.label + d.amountMinor}>{d.date} · {d.label || "No description"} · {money(d.amountMinor)} × {d.count}</li>)}</ul></>}</Card>}
      {a.opportunities.length > 0 && <Card><h2 className="font-semibold">Ideas to consider</h2><ul className="mt-2 space-y-3">{a.opportunities.map((o) => <li key={o.text} className="text-sm">{o.text}<span className="block text-xs text-muted">{o.basis}</span></li>)}</ul></Card>}
    </div>
  );
}
