"use client";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { useAuth } from "@/features/auth/AuthProvider";
import { pendingCount } from "./sync";
import { useSyncState } from "./useSync";

/** Logging out clears this device's cached data, so warn first if unsynced changes (or no connection) would make that costly. */
export function LogoutButton({ variant = "ghost", className, children }: { variant?: "primary" | "secondary" | "ghost"; className?: string; children: ReactNode }) {
  const { logout } = useAuth();
  const s = useSyncState();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = pendingCount(s) + s.failures.length;
  const risky = pending > 0 || !s.online;
  const go = async () => { setBusy(true); await logout(); };
  return (
    <>
      <Button variant={variant} className={className} onClick={() => (risky ? setConfirm(true) : go())}>{children}</Button>
      {confirm && <ConfirmDialog title="Log out now?" confirmLabel="Log out anyway" busy={busy} onClose={() => setConfirm(false)} onConfirm={go}
        body={pending > 0
          ? `${pending} change${pending === 1 ? " has" : "s have"} not synced yet. Logging out removes this device's saved data, so they would be lost. Reconnect and wait for "Synced" first.`
          : "You're offline. You won't be able to log back in until you reconnect. Your data is safe on our servers."} />}
    </>
  );
}
