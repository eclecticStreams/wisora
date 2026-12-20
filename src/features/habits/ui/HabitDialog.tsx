"use client";
import { nowMs } from "@/lib/clock";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { newId, saveRecord } from "@/features/finance/data";
import { useLife } from "@/features/life/LifeProvider";
import { isDateKey } from "../keys";
import { scheduleAt } from "../streaks";
import { HABIT_CATEGORIES, type Frequency, type Habit, type ScheduleVersion } from "../types";

const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;

export function HabitDialog({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { uid, today, goals } = useLife();
  const [id] = useState(() => habit?.id ?? newId());
  const cur = habit ? scheduleAt(habit, today) ?? habit.schedule[habit.schedule.length - 1] : undefined;
  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [category, setCategory] = useState(habit?.category ?? "Other");
  const [frequency, setFrequency] = useState<Frequency>(cur?.frequency ?? "daily");
  const [weekdays, setWeekdays] = useState<number[]>(cur?.weekdays.length ? cur.weekdays : [1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(String(cur?.weeklyTarget ?? 3));
  const [quantified, setQuantified] = useState(habit?.target != null);
  const [target, setTarget] = useState(habit?.target != null ? String(habit.target) : "");
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [minLabel, setMinLabel] = useState(habit?.target == null ? habit?.minimum?.label ?? "" : "");
  const [minTarget, setMinTarget] = useState(habit?.target != null && habit.minimum?.target != null ? String(habit.minimum.target) : "");
  const [startDate, setStartDate] = useState(habit?.startDate ?? today);
  const [endDate, setEndDate] = useState(habit?.endDate ?? "");
  const [goalId, setGoalId] = useState(habit?.linkedGoalId ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!name.trim()) return setErr("Give the habit a name.");
    if (!isDateKey(startDate)) return setErr("Choose a valid start date.");
    if (endDate && (!isDateKey(endDate) || endDate < startDate)) return setErr("The end date must be on or after the start date.");
    if (frequency === "weekdays" && weekdays.length === 0) return setErr("Pick at least one day of the week.");
    const wt = Number(weeklyTarget);
    if (frequency === "weekly" && (!Number.isInteger(wt) || wt < 1 || wt > 7)) return setErr("Weekly target must be a whole number from 1 to 7.");
    const t = quantified ? Number(target) : null;
    if (quantified && (!Number.isFinite(t) || t! <= 0)) return setErr("Enter a target greater than zero, or turn off the quantity.");

    let minimum: Habit["minimum"] = null;
    if (quantified && minTarget.trim()) {
      const m = Number(minTarget);
      if (!Number.isFinite(m) || m <= 0 || m >= t!) return setErr("The minimum must be more than zero and less than your full target.");
      minimum = { label: `${m}${unit.trim() ? " " + unit.trim() : ""}`, target: m };
    } else if (!quantified && minLabel.trim()) minimum = { label: minLabel.trim().slice(0, 60), target: null };
    const next: ScheduleVersion = { from: habit ? today : startDate, frequency, weekdays: frequency === "weekdays" ? [...weekdays].sort() : [], weeklyTarget: frequency === "weekly" ? wt : 1 };
    let schedule = habit?.schedule ?? [];
    const last = schedule[schedule.length - 1];
    const same = last && last.frequency === next.frequency && last.weeklyTarget === next.weeklyTarget && JSON.stringify(last.weekdays) === JSON.stringify(next.weekdays);
    if (!habit) schedule = [{ ...next, from: startDate }];
    else if (!same) schedule = [...schedule.filter((v) => v.from !== today), next]; // history before today is preserved
    setBusy(true); const now = nowMs();
    try {
      await saveRecord(uid, "habits", id, {
        id, ownerId: uid, name: name.trim(), description: description.trim(), category, target: t, unit: quantified ? unit.trim() : "",
        startDate, endDate: endDate || null, schedule, pauses: habit?.pauses ?? [], status: habit?.status ?? "active",
        linkedGoalId: goalId || null, minimum, createdAt: habit?.createdAt ?? now, updatedAt: now,
      });
      onClose();
    } catch { setErr("We couldn't save this habit. Check your connection and try again."); setBusy(false); }
  }

  return (
    <Dialog title={habit ? "Edit habit" : "Add habit"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field id="h-name" label="Habit"><Input id="h-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Read for 30 minutes" /></Field>
        <Field id="h-desc" label="Why it matters (optional)"><Input id="h-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} /></Field>
        <Field id="h-cat" label="Category"><Select id="h-cat" value={category} onChange={(e) => setCategory(e.target.value)}>{HABIT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field id="h-freq" label="How often" hint={habit ? "Schedule changes apply from today. Earlier days keep the schedule they had." : undefined}>
          <Select id="h-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}><option value="daily">Every day</option><option value="weekdays">Selected days</option><option value="weekly">A number of times each week</option></Select>
        </Field>
        {frequency === "weekdays" && (
          <fieldset><legend className="text-sm font-medium">Days</legend>
            <div className="mt-2 flex flex-wrap gap-2">{DAYS.map(([n, l]) => (
              <label key={n} className={`flex min-h-11 min-w-12 cursor-pointer items-center justify-center rounded-xl border px-3 text-sm font-medium ${weekdays.includes(n) ? "border-primary bg-surface-2" : "border-border"}`}>
                <input type="checkbox" className="sr-only" checked={weekdays.includes(n)} onChange={() => setWeekdays((w) => (w.includes(n) ? w.filter((x) => x !== n) : [...w, n]))} />{weekdays.includes(n) ? "✓ " : ""}{l}</label>))}</div></fieldset>)}
        {frequency === "weekly" && <Field id="h-wt" label="Times per week"><Input id="h-wt" inputMode="numeric" value={weeklyTarget} onChange={(e) => setWeeklyTarget(e.target.value)} /></Field>}
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5" checked={quantified} onChange={(e) => setQuantified(e.target.checked)} />Track an amount each time (minutes, pages, glasses…)</label>
        {quantified && <div className="grid grid-cols-2 gap-3"><Field id="h-tg" label="Daily target"><Input id="h-tg" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field><Field id="h-un" label="Unit"><Input id="h-un" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={30} placeholder="minutes" /></Field></div>}
        {quantified
          ? <Field id="h-min" label="Minimum amount for a hard day (optional)" hint="A smaller amount that still counts, so one rough day doesn't break your streak."><Input id="h-min" inputMode="decimal" value={minTarget} onChange={(e) => setMinTarget(e.target.value)} /></Field>
          : <Field id="h-min" label="Minimum version for a hard day (optional)" hint="For example “Read 2 pages”. It still counts, so one rough day doesn't break your streak."><Input id="h-min" value={minLabel} onChange={(e) => setMinLabel(e.target.value)} maxLength={60} /></Field>}
        <div className="grid grid-cols-2 gap-3"><Field id="h-sd" label="Start date"><Input id="h-sd" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={!!habit} /></Field><Field id="h-ed" label="End date (optional)"><Input id="h-ed" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field></div>
        <Field id="h-goal" label="Linked goal (optional)"><Select id="h-goal" value={goalId} onChange={(e) => setGoalId(e.target.value)}><option value="">None</option>{goals.filter((g) => g.status === "active" || g.id === goalId).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save habit"}</Button></div>
      </form>
    </Dialog>
  );
}
