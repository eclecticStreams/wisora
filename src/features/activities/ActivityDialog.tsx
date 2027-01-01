"use client";
import { useState, type FormEvent } from "react";
import { Button, Field, Input, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/features/auth/AuthProvider";
import { newId, removeRecord, saveRecord } from "@/features/finance/data";
import { formatDecimal, parseToMinor, SUPPORTED_CURRENCIES } from "@/features/finance/money";
import { useLife } from "@/features/life/LifeProvider";
import { nowMs } from "@/lib/clock";
import { MODULES } from "./modules";
import { CATEGORIES, SUBCATEGORIES, STATUSES, type Activity, type ActivityStatus } from "./types";

export function ActivityDialog({ activity: a, onClose }: { activity?: Activity; onClose: () => void }) {
  const { uid, today, activities, goals } = useLife();
  const { profile } = useAuth();
  const [id] = useState(() => a?.id ?? newId()); // stable, so a retry cannot duplicate
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [category, setCategory] = useState(a?.category ?? "");
  const fields = MODULES[category.trim()] ?? [];
  const categories = [...new Set([...CATEGORIES, ...activities.map((x) => x.category)])];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null);
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "").trim();
    let costMinor: number | null = null;
    try { if (s("cost")) costMinor = parseToMinor(s("cost"), s("currency")); }
    catch { return setErr("Enter the cost as a number, for example 2500."); }
    if (costMinor !== null && costMinor < 0) return setErr("Cost cannot be negative.");
    const details = Object.fromEntries((MODULES[s("category")] ?? []).filter((x) => s(`d_${x.key}`) !== "").map((x) => [x.key, x.type === "number" ? Number(s(`d_${x.key}`)) : s(`d_${x.key}`)]));
    const now = nowMs();
    try {
      await saveRecord(uid, "activities", id, { id, ownerId: uid, title: s("title"), category: s("category"), subcategory: s("subcategory"),
        date: s("date"), time: s("time"), organisation: s("organisation"), location: s("location"), description: s("description"), link: s("link"),
        durationMin: s("duration") ? Math.round(Number(s("duration"))) : null, costMinor, currency: s("currency"),
        status: s("status") as ActivityStatus, details, goalId: s("goalId"), createdAt: a?.createdAt ?? now, updatedAt: now });
      onClose();
    } catch { setErr("Couldn't save that. Try again."); }
  }

  const text = (name: string, label: string, value = "", max = 120, extra: object = {}) =>
    <Field id={`act-${name}`} label={label}><Input id={`act-${name}`} name={name} defaultValue={value} maxLength={max} {...extra} /></Field>;

  return (
    <Dialog title={a ? "Edit activity" : "Record activity"} onClose={onClose}>
      <form onSubmit={submit} onInvalidCapture={(e) => { const d = e.currentTarget.querySelector("details"); if (d) d.open = true; }} className="space-y-3">
        {text("title", "What was it?", a?.title, 120, { required: true, pattern: ".*\\S.*" })}
        {text("category", "Category", a?.category, 60, { required: true, pattern: ".*\\S.*", list: "act-categories", onChange: (e: { target: { value: string } }) => setCategory(e.target.value) })}
        <datalist id="act-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        {text("date", "Date", a?.date ?? today, 10, { type: "date", required: true })}
        <Field id="act-status" label="Status"><Select id="act-status" name="status" defaultValue={a?.status ?? "completed"}>{STATUSES.map((x) => <option key={x} value={x}>{x[0]!.toUpperCase() + x.slice(1)}</option>)}</Select></Field>
        {fields.map((x) => { const id = `act-d_${x.key}`, v = String(a?.details?.[x.key] ?? ""); return (
          <Field key={`${category}-${x.key}`} id={id} label={x.label}>{x.options
            ? <Select id={id} name={`d_${x.key}`} defaultValue={v}><option value="">Not set</option>{x.options.map((p) => <option key={p}>{p}</option>)}</Select>
            : <Input id={id} name={`d_${x.key}`} defaultValue={v} type={x.type ?? "text"} min={x.type === "number" ? 0 : undefined} step={x.type === "number" ? "any" : undefined} maxLength={1000} />}</Field>); })}
        <Field id="act-goal" label="Goal this supports"><Select id="act-goal" name="goalId" defaultValue={a?.goalId ?? ""}><option value="">None</option>{goals.filter((g) => g.status !== "archived" || g.id === a?.goalId).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        <details open={!!a}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">More details</summary>
          <div className="space-y-3">
            {text("subcategory", "Subcategory", a?.subcategory, 60, { list: "act-subs" })}
            <datalist id="act-subs">{(SUBCATEGORIES[category.trim()] ?? []).map((c) => <option key={c} value={c} />)}</datalist>
            {text("organisation", "Organisation or project", a?.organisation)}
            {text("time", "Time", a?.time, 5, { type: "time" })}
            {text("duration", "Duration (minutes)", a?.durationMin?.toString(), 6, { type: "number", min: 0, max: 100000 })}
            {text("location", "Location", a?.location)}
            {text("cost", "Cost (does not add a Money transaction)", a?.costMinor != null ? formatDecimal(a.costMinor, a.currency) : "", 15, { inputMode: "decimal" })}
            <Field id="act-currency" label="Currency"><Select id="act-currency" name="currency" defaultValue={a?.currency ?? profile?.currency ?? "NGN"}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            {text("link", "Link", a?.link, 500, { type: "url" })}
            {text("description", "Notes", a?.description, 2000)}
          </div>
        </details>
        {err && <p role="alert" className="text-sm font-medium text-danger">{err}</p>}
        <div className="flex justify-between gap-3">
          {a ? <Button type="button" variant="ghost" onClick={async () => { if (!confirm) return setConfirm(true); try { await removeRecord(uid, "activities", a.id); onClose(); } catch { setErr("Couldn't delete that."); } }}>{confirm ? "Tap again to delete" : "Delete"}</Button> : <span />}
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Dialog>
  );
}
