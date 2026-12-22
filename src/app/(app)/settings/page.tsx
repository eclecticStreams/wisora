"use client";
import { sendEmailVerification } from "firebase/auth";
import { useState } from "react";
import { Button, Card, Field, Input, Notice, Select } from "@/components/ui";
import { SelfTest } from "@/features/diagnostics/SelfTest";
import { AccountData } from "@/features/account/AccountData";
import { LogoutButton } from "@/features/offline/LogoutButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { updateProfile, profileSchema, type ProfileData } from "@/features/auth/profile";
import { applyTheme } from "@/features/auth/theme";
import { SUPPORTED_CURRENCIES } from "@/features/finance/money";
import { timezoneList } from "../onboarding/page";

export default function SettingsPage() {
  const { profile, user, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.fullName ?? "");
  const [currency, setCurrency] = useState(profile?.currency ?? "NGN");
  const [timezone, setTimezone] = useState(profile?.timezone ?? "Africa/Lagos");
  const [theme, setTheme] = useState<ProfileData["theme"]>(profile?.theme ?? "system");
  const [status, setStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile || !user) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const check = profileSchema.pick({ fullName: true }).safeParse({ fullName: name });
    if (!check.success) return setStatus({ tone: "error", text: "Enter your name (up to 80 characters)." });
    setBusy(true); setStatus(null);
    try {
      await updateProfile(user!.uid, { fullName: name.trim(), currency, timezone, theme });
      applyTheme(theme);
      await refreshProfile();
      setStatus({ tone: "success", text: "Settings saved." });
    } catch {
      setStatus({ tone: "error", text: "We couldn't save your settings. Check your connection and try again." });
    } finally { setBusy(false); }
  }

  async function resend() {
    try { await sendEmailVerification(user!); setStatus({ tone: "success", text: "Verification email sent." }); }
    catch { setStatus({ tone: "error", text: "Couldn't send the email right now. Try again shortly." }); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <Card>
        <form onSubmit={save} className="space-y-4" noValidate>
          <Field id="s-name" label="Name"><Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
          <Field id="s-cur" label="Preferred currency" hint="Applies to new records. Existing records keep their own currency.">
            <Select id="s-cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
          </Field>
          <Field id="s-tz" label="Timezone"><Select id="s-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>{timezoneList(timezone).map((z) => <option key={z}>{z}</option>)}</Select></Field>
          <Field id="s-theme" label="Theme">
            <Select id="s-theme" value={theme} onChange={(e) => setTheme(e.target.value as ProfileData["theme"])}>
              <option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option>
            </Select>
          </Field>
          {status && <Notice tone={status.tone}>{status.text}</Notice>}
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</Button>
        </form>
      </Card>
      <Card>
        <h2 className="font-semibold">Account</h2>
        <p className="mt-1 text-sm text-muted">{profile.email}</p>
        <p className="mt-2 text-sm">Email: {user.emailVerified ? <strong>verified</strong> : <><strong>not verified</strong> <button className="text-primary underline" onClick={resend}>Resend email</button></>}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <LogoutButton variant="secondary">Log out</LogoutButton>
        </div>
      </Card>
      <SelfTest />
      <AccountData />
    </div>
  );
}
