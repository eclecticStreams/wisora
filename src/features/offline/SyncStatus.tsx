"use client";
import { useState } from "react";
import { AlertTriangle, Check, CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { dismissFailure, pendingCount, retryFailure } from "./sync";
import { useSyncState } from "./useSync";

/** Compact status pill + details dialog. State is always conveyed in words, never colour alone. */
export function SyncStatus() {
  const s = useSyncState();
  const [open, setOpen] = useState(false);
  const pending = pendingCount(s);
  const view = s.failures.length > 0 ? { Icon: AlertTriangle, text: `${s.failures.length} not saved` }
    : !s.online ? { Icon: CloudOff, text: pending ? `Offline · ${pending} waiting` : "Offline" }
    : pending > 0 ? { Icon: RefreshCw, text: `Syncing ${pending}…` }
    : { Icon: Check, text: "Synced" };
  return (
    <>
      <div role="status" aria-live="polite">
        <button onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-muted hover:bg-surface-2">
          <view.Icon className="size-4" aria-hidden /><span>{view.text}</span><span className="sr-only">. Open sync details</span>
        </button>
      </div>
      {open && (
        <Dialog title="Sync status" onClose={() => setOpen(false)}>
          <div className="space-y-4 text-sm">
            <p><strong>Connection:</strong> {s.online ? "Online" : "Offline"}. {s.online ? "" : "Changes you make are saved on this device and sent when you reconnect."}</p>
            <p><strong>Waiting to sync:</strong> {pending}{pending === 0 && s.lastSyncedAt ? ` · last synced ${new Date(s.lastSyncedAt).toLocaleTimeString()}` : ""}</p>
            {s.failures.length > 0 && (
              <div><p className="font-semibold">Changes that could not be saved</p>
                <ul className="mt-2 space-y-3">{s.failures.map((f) => (
                  <li key={f.id} className="rounded-xl border border-border p-3"><p className="font-medium">{f.label}</p><p className="text-muted">{f.message} The record on this device has been rolled back to the saved version.</p>
                    <div className="mt-2 flex gap-2"><Button variant="secondary" onClick={() => retryFailure(f.id)}>Try again</Button><Button variant="ghost" onClick={() => dismissFailure(f.id)}>Dismiss</Button></div></li>))}</ul></div>)}
            <p className="text-xs text-muted">If a change disappears after reconnecting, the server did not accept it. Check the record and enter it again.</p>
          </div>
        </Dialog>)}
    </>
  );
}

export function OfflineBanner() {
  const s = useSyncState();
  if (s.online) return null;
  return <div role="status" className="border-b border-border bg-surface-2 px-4 py-2 text-center text-sm">You're offline. You can keep working: changes are saved on this device and will sync when you're back online.</div>;
}
