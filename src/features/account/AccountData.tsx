"use client";
import { useState } from "react";
import { Button, Card, Field, Input, Notice } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/features/auth/AuthProvider";
import { friendlyAuthError } from "@/features/auth/errors";
import type { Account, Transaction } from "@/features/finance/types";
import { deleteAccountEverything } from "./deleteAccount";
import { download, exportJson, loadAllData, transactionsToCsv } from "./export";

export function AccountData() {
  const { user, profile } = useAuth();
  const [busy, setBusy] = useState<"json" | "csv" | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [working, setWorking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!user || !profile) return null;
  const usesPassword = user.providerData.some((p) => p.providerId === "password");
  const stamp = new Date().toISOString().slice(0, 10);

  async function run(kind: "json" | "csv") {
    setBusy(kind); setMsg(null);
    try {
      if (kind === "json") download(`wisora-export-${stamp}.json`, await exportJson(user!.uid, { fullName: profile!.fullName, email: profile!.email, currency: profile!.currency, timezone: profile!.timezone }), "application/json");
      else { const d = await loadAllData(user!.uid); download(`wisora-transactions-${stamp}.csv`, transactionsToCsv(d.transactions as Transaction[], d.accounts as Account[], profile!.timezone), "text/csv"); }
      setMsg({ tone: "success", text: "Your export was created. Keep it somewhere safe: it contains your financial records." });
    } catch { setMsg({ tone: "error", text: "We couldn't create the export. Check your connection and try again." }); }
    finally { setBusy(null); }
  }

  async function confirmDelete(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setWorking(true);
    try { await deleteAccountEverything(user!, password); // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload on purpose, the app has no basePath
      window.location.assign("/?deleted=1"); }
    catch (x) { setErr(friendlyAuthError(x)); setWorking(false); }
  }

  return (
    <>
      <Card>
        <h2 className="font-semibold">Your data</h2>
        <p className="mt-1 text-sm text-muted">Download everything you have recorded. The JSON file is complete; the CSV lists your transactions for spreadsheets.</p>
        <div className="mt-3 flex flex-wrap gap-3"><Button variant="secondary" onClick={() => run("json")} disabled={!!busy}>{busy === "json" ? "Preparing…" : "Export all data (JSON)"}</Button><Button variant="secondary" onClick={() => run("csv")} disabled={!!busy}>{busy === "csv" ? "Preparing…" : "Export transactions (CSV)"}</Button></div>
        {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      </Card>
      <Card>
        <h2 className="font-semibold text-danger">Delete account</h2>
        <p className="mt-1 text-sm text-muted">Permanently removes your account and every record in it. This can't be undone. Export your data first if you want a copy.</p>
        <Button variant="secondary" className="mt-3 text-danger" onClick={() => { setDeleting(true); setErr(null); }}>Delete my account…</Button>
      </Card>
      {deleting && (
        <Dialog title="Delete your account?" onClose={() => !working && setDeleting(false)}>
          <form onSubmit={confirmDelete} className="space-y-4" noValidate>
            <p className="text-sm">This permanently deletes your profile, accounts, transactions, budgets, savings goals, habits and goals from Wisora. It requires an internet connection.</p>
            {usesPassword && <Field id="d-pw" label="Confirm with your password"><Input id="d-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>}
            {!usesPassword && <p className="text-sm text-muted">You'll be asked to sign in with Google again to confirm.</p>}
            <Field id="d-t" label="Type DELETE to confirm"><Input id="d-t" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" /></Field>
            {err && <Notice tone="error">{err}</Notice>}
            <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={() => setDeleting(false)} disabled={working}>Cancel</Button>
              <Button type="submit" className="bg-danger text-on-primary hover:bg-danger" disabled={working || typed !== "DELETE" || (usesPassword && !password)}>{working ? "Deleting…" : "Delete everything"}</Button></div>
          </form>
        </Dialog>)}
    </>
  );
}
