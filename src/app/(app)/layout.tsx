"use client";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Notice, Spinner } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { FinanceProvider } from "@/features/finance/FinanceProvider";
import { LifeProvider } from "@/features/life/LifeProvider";
import { applyTheme } from "@/features/auth/theme";
import { isFirebaseConfigured } from "@/lib/firebase/client";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, profile, loading, profileError, refreshProfile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || !isFirebaseConfigured) return;
    if (!user) router.replace("/login");
    else if (profile && !profile.onboardingCompleted && pathname !== "/onboarding") router.replace("/onboarding");
  }, [loading, user, profile, pathname, router]);

  useEffect(() => { if (profile) applyTheme(profile.theme); }, [profile]);

  if (!isFirebaseConfigured)
    return <main id="main" className="mx-auto max-w-md p-6"><Notice tone="error">Firebase is not configured, so the signed-in app is unavailable. Follow the setup steps in README.md.</Notice></main>;
  if (loading || !user) return <Spinner label="Checking your session" />;
  if (profileError)
    return <main id="main" className="mx-auto max-w-md space-y-3 p-6"><Notice tone="error">{profileError}</Notice><Button onClick={() => refreshProfile()}>Try again</Button></main>;
  if (!profile) return <Spinner label="Loading your profile" />;
  if (!profile.onboardingCompleted) return <>{children}</>;
  // Providers live here so Quick Capture and Today can read money, habits, goals and notes from any screen.
  return <FinanceProvider><LifeProvider><AppShell>{children}</AppShell></LifeProvider></FinanceProvider>;
}
