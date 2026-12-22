"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GoogleAuthProvider, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile as updateAuthProfile } from "firebase/auth";
import { z } from "zod";
import { Button, Card, Field, Input, Notice } from "@/components/ui";
import { Logo } from "@/components/ui/Logo";
import { getFirebaseAuth, googleSignInEnabled, isFirebaseConfigured } from "@/lib/firebase/client";
import { useAuth } from "./AuthProvider";
import { friendlyAuthError } from "./errors";

type Mode = "login" | "register" | "reset";
const email = z.string().trim().email("Enter a valid email address.");
const schemas = {
  login: z.object({ email, password: z.string().min(1, "Enter your password.") }),
  register: z.object({ name: z.string().trim().min(1, "Enter your name.").max(80), email, password: z.string().min(8, "Use at least 8 characters.") }),
  reset: z.object({ email }),
};
const COPY = {
  login: { title: "Welcome back", cta: "Log in" },
  register: { title: "Create your Wisora account", cta: "Create account" },
  reset: { title: "Reset your password", cta: "Send reset link" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && profile) router.replace(profile.onboardingCompleted ? "/home" : "/onboarding");
  }, [loading, user, profile, router]);

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null); setMessage(null);
    const parsed = schemas[mode].safeParse(values);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({}); setBusy(true);
    try {
      const auth = getFirebaseAuth();
      if (mode === "login") await signInWithEmailAndPassword(auth, values.email.trim(), values.password);
      else if (mode === "register") {
        try { sessionStorage.setItem("wisora-pending-name", values.name.trim()); } catch { /* optional */ }
        const cred = await createUserWithEmailAndPassword(auth, values.email.trim(), values.password);
        await updateAuthProfile(cred.user, { displayName: values.name.trim() });
        await sendEmailVerification(cred.user).catch(() => undefined);
      } else {
        await sendPasswordResetEmail(auth, values.email.trim());
        setMessage("If an account exists for that email, a reset link is on its way.");
      }
    } catch (err) {
      setFormError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setFormError(null); setBusy(true);
    try { await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()); }
    catch (err) { setFormError(friendlyAuthError(err)); }
    finally { setBusy(false); }
  }

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link href="/" aria-label="Wisora home"><Logo /></Link>
      <Card>
        <h1 className="text-2xl font-bold tracking-tight">{COPY[mode].title}</h1>
        {mode === "register" && <p className="mt-1 text-sm text-muted">Wisora is a manual tracker. We never ask for bank details, BVN or NIN.</p>}
        {!isFirebaseConfigured && <div className="mt-4"><Notice tone="error">Firebase is not configured for this deployment yet, so sign-in is unavailable. See README.md for setup.</Notice></div>}
        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          {mode === "register" && (
            <Field id="name" label="Your name" error={errors.name}>
              <Input id="name" autoComplete="name" value={values.name} onChange={set("name")} aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-err" : undefined} />
            </Field>
          )}
          <Field id="email" label="Email" error={errors.email}>
            <Input id="email" type="email" inputMode="email" autoComplete="email" value={values.email} onChange={set("email")} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-err" : undefined} />
          </Field>
          {mode !== "reset" && (
            <Field id="password" label="Password" error={errors.password} hint={mode === "register" ? "At least 8 characters." : undefined}>
              <Input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={values.password} onChange={set("password")} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-err" : undefined} />
            </Field>
          )}
          {formError && <Notice tone="error">{formError}</Notice>}
          {message && <Notice tone="success">{message}</Notice>}
          <Button type="submit" className="w-full" disabled={busy || !isFirebaseConfigured}>{busy ? "Please wait…" : COPY[mode].cta}</Button>
        </form>
        {googleSignInEnabled && mode !== "reset" && (
          <Button variant="secondary" className="mt-3 w-full" onClick={google} disabled={busy || !isFirebaseConfigured}>Continue with Google</Button>
        )}
        {mode === "register" && <p className="mt-3 text-xs text-muted">By creating an account you agree to the <Link className="underline" href="/terms">Terms</Link> and <Link className="underline" href="/privacy">Privacy Policy</Link>.</p>}
        <nav className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {mode !== "login" && <Link className="text-primary underline" href="/login">Log in</Link>}
          {mode !== "register" && <Link className="text-primary underline" href="/register">Create an account</Link>}
          {mode === "login" && <Link className="text-primary underline" href="/reset">Forgot password?</Link>}
        </nav>
      </Card>
    </main>
  );
}
