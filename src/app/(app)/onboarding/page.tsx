"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, Card, Field, Notice, Select } from "@/components/ui";
import { Logo } from "@/components/ui/Logo";
import { useAuth } from "@/features/auth/AuthProvider";
import { updateProfile, type ProfileData } from "@/features/auth/profile";
import { SUPPORTED_CURRENCIES } from "@/features/finance/money";

const AREAS: { id: ProfileData["focusAreas"][number]; label: string }[] = [
  { id: "money", label: "Understand my money" },
  { id: "habits", label: "Build better habits" },
  { id: "goals", label: "Reach my goals" },
  { id: "decisions", label: "Make clearer decisions" },
];

export function timezoneList(current: string): string[] {
  const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  const list = fn ? fn("timeZone") : ["Africa/Lagos"];
  return list.includes(current) ? list : [current, ...list];
}

export default function OnboardingPage() {
  const { profile, user, refreshProfile } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [focus, setFocus] = useState<ProfileData["focusAreas"]>([]);
  const [currency, setCurrency] = useState(profile?.currency ?? "NGN");
  const [timezone, setTimezone] = useState(profile?.timezone ?? "Africa/Lagos");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const zones = useMemo(() => timezoneList(timezone), [timezone]);

  async function finish() {
    if (!user) return;
    setBusy(true); setError(null);
    try {
      await updateProfile(user.uid, { focusAreas: focus, currency, timezone, onboardingCompleted: true });
      await refreshProfile();
      router.replace("/home");
    } catch {
      setError("We couldn't save your choices. Check your connection and try again.");
      setBusy(false);
    }
  }

  const toggle = (id: (typeof AREAS)[number]["id"]) => setFocus((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <Logo />
      <Card>
        <p className="text-xs font-medium text-muted" aria-live="polite">Step {step + 1} of 3</p>
        {step === 0 && (
          <div className="mt-2 space-y-4">
            <h1 className="text-2xl font-bold tracking-tight">Welcome{profile ? `, ${profile.fullName.split(" ")[0]}` : ""}</h1>
            <fieldset>
              <legend className="text-sm text-muted">What would you like to improve? Optional, pick any.</legend>
              <div className="mt-3 space-y-2">
                {AREAS.map((a) => (
                  <label key={a.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3">
                    <input type="checkbox" className="size-5" checked={focus.includes(a.id)} onChange={() => toggle(a.id)} />{a.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        {step === 1 && (
          <div className="mt-2 space-y-4">
            <h1 className="text-2xl font-bold tracking-tight">Currency and timezone</h1>
            <Field id="currency" label="Preferred currency" hint="You can change this later in Settings.">
              <Select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
            </Field>
            <Field id="tz" label="Timezone" hint="Used for habit days and reminders.">
              <Select id="tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>{zones.map((z) => <option key={z}>{z}</option>)}</Select>
            </Field>
          </div>
        )}
        {step === 2 && (
          <div className="mt-2 space-y-3">
            <h1 className="text-2xl font-bold tracking-tight">How Wisora treats your information</h1>
            <ul className="list-disc space-y-2 pl-5 text-sm">
              <li>Money in Wisora is a record you keep by hand. It is not connected to any bank or wallet.</li>
              <li>We will never ask for your BVN, NIN, bank account numbers or card details.</li>
              <li>Your data is private to your account. Sharing with anyone else is off unless you turn it on.</li>
              <li>Balances you see are your own records and may differ from real balances.</li>
            </ul>
          </div>
        )}
        {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
        <div className="mt-6 flex justify-between gap-3">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || busy}>Back</Button>
          {step < 2 ? <Button onClick={() => setStep((s) => s + 1)}>{step === 0 && focus.length === 0 ? "Skip" : "Continue"}</Button>
            : <Button onClick={finish} disabled={busy}>{busy ? "Saving…" : "Go to my home"}</Button>}
        </div>
      </Card>
    </main>
  );
}
