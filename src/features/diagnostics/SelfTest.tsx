"use client";
import { useState } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { hasFailures, formatReport, type CheckResult } from "./report";
import { runSelfTest } from "./run";

const WORD = { pass: "Pass", fail: "Fail", skip: "Skipped" } as const;

export function SelfTest() {
  const { user } = useAuth();
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  if (!user) return null;

  async function run() {
    setBusy(true); setCopied(null);
    try { setResults(await runSelfTest(user!.uid)); }
    catch { setResults([{ id: "x", label: "Self-test", status: "fail", detail: "The test itself could not run. Check your connection and try again." }]); }
    finally { setBusy(false); }
  }
  async function copy() {
    const text = formatReport(results!, { when: new Date().toISOString(), env: process.env.NODE_ENV, agent: navigator.userAgent, online: navigator.onLine });
    try { await navigator.clipboard.writeText(text); setCopied("Copied. Paste it into your chat with me."); } catch { setCopied("Couldn't copy automatically. Select the results and copy them by hand."); }
  }
  return (
    <Card>
      <h2 className="font-semibold">Self-test</h2>
      <p className="mt-1 text-sm text-muted">Checks that your Firebase project is set up safely: that your private data is protected, that bad data is refused, and that offline storage works. It creates and immediately deletes one temporary note, and changes nothing else.</p>
      <div className="mt-3"><Button variant="secondary" onClick={run} disabled={busy}>{busy ? "Testing…" : "Run self-test"}</Button></div>
      {results && (<>
        <div className="mt-3"><Notice tone={hasFailures(results) ? "error" : "success"}>{hasFailures(results) ? "Some checks failed. Do not rely on this setup for real data until they pass." : "All checks that could run passed."}</Notice></div>
        <ul className="mt-3 divide-y divide-border">{results.map((r) => (
          <li key={r.id} className="py-2.5 text-sm"><span className="font-semibold">{WORD[r.status]}:</span> {r.label}<span className="block text-xs text-muted">{r.detail}</span></li>))}</ul>
        <div className="mt-3 flex flex-wrap items-center gap-3"><Button variant="secondary" onClick={copy}>Copy report</Button>{copied && <span role="status" className="text-sm text-muted">{copied}</span>}</div>
      </>)}
    </Card>
  );
}
