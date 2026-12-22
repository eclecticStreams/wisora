"use client";
import { nowMs } from "@/lib/clock";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, Field, Input, Notice, Select } from "@/components/ui";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/config/categories";
import { newId, removeMany, saveMany } from "@/features/finance/data";
import { useFinance } from "@/features/finance/FinanceProvider";
import { formatMoney } from "@/features/finance/money";
import { analyse, type AnalysedRow } from "@/features/statements/analyze";
import { suggestCategory } from "@/features/statements/categorize";
import { assignIds, buildRecords, matchExisting } from "@/features/statements/import";
import { columnsUsable, detectColumns, detectDateFormat, detectHeader, extractRows, type ColumnMap, type DateFormat } from "@/features/statements/parse";
import { readStatementFile, UnsupportedFile } from "@/features/statements/readFile";
import { AnalysisView } from "@/features/statements/ui/AnalysisView";

const PAGE = 50, MAX_ROWS = 1000, CHUNK = 20;
const COLS: [keyof ColumnMap, string][] = [["date", "Date"], ["description", "Description"], ["debit", "Money out (debit)"], ["credit", "Money in (credit)"], ["amount", "Single amount column"], ["balance", "Balance (optional)"]];

export default function ImportPage() {
  const f = useFinance();
  const accounts = f.accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const account = accounts.find((a) => a.id === accountId);
  const currency = account?.currency ?? f.currency;
  const [fileName, setFileName] = useState("");
  const [grid, setGrid] = useState<string[][] | null>(null);
  const [headerIdx, setHeaderIdx] = useState(0);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [fmt, setFmt] = useState<DateFormat>("dmy");
  const [ambiguous, setAmbiguous] = useState(false);
  const [readErr, setReadErr] = useState<string | null>(null);
  const [noHeader, setNoHeader] = useState(false);
  const [include, setInclude] = useState<Record<number, boolean>>({});
  const [cats, setCats] = useState<Record<number, string>>({});
  const [q, setQ] = useState(""), [flagOnly, setFlagOnly] = useState(false), [shown, setShown] = useState(PAGE);
  const [ids, setIds] = useState<Map<number, string>>(new Map());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string; importId?: string } | null>(null);

  function setupColumns(g: string[][], idx: number) {
    const m = detectColumns(g[idx] ?? []);
    setMap(m); setHeaderIdx(idx);
    const d = detectDateFormat(g.slice(idx + 1, idx + 80).map((r) => r[m.date] ?? ""));
    setFmt(d.format); setAmbiguous(d.ambiguous);
  }

  async function onFile(file: File | undefined) {
    setReadErr(null); setResult(null); setGrid(null); setMap(null); setInclude({}); setCats({}); setConfirm(false); setShown(PAGE);
    if (!file) return;
    try {
      const g = await readStatementFile(file);
      if (g.length < 2) throw new UnsupportedFile("That file looks empty.");
      setFileName(file.name); setGrid(g);
      const h = detectHeader(g);
      setNoHeader(h < 0);
      setupColumns(g, Math.max(h, 0));
    } catch (e) { setReadErr(e instanceof UnsupportedFile ? e.message : "We couldn't read that file. Make sure it is a CSV or .xlsx export and try again."); }
  }

  // React Compiler isn't enabled here, so these manual memos are required for performance on large statements.
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const parsed = useMemo(() => (grid && map && columnsUsable(map) ? extractRows(grid, headerIdx, map, currency, fmt) : null), [grid, map, headerIdx, currency, fmt]);
  useEffect(() => { let on = true; if (parsed && accountId) assignIds(accountId, parsed.rows.map((r) => ({ ...r }))).then((m) => on && setIds(m)); return () => { on = false; }; }, [parsed, accountId]);

  const existingIds = useMemo(() => new Set(f.transactions.map((t) => t.id)), [f.transactions]);
  const manual = useMemo(() => (parsed ? matchExisting(parsed.rows, f.transactions.filter((t) => !t.importId), accountId, f.timezone) : new Set<number>()), [parsed, f.transactions, accountId, f.timezone]);
  const rows: (AnalysedRow & { flags: string[]; on: boolean })[] = useMemo(() => (parsed?.rows ?? []).map((r) => {
    const flags: string[] = [];
    if (ids.get(r.index) && existingIds.has(ids.get(r.index)!)) flags.push("Already imported");
    else if (manual.has(r.index)) flags.push("Matches a record you already have");
    return { ...r, category: cats[r.index] ?? suggestCategory(r.description, r.direction), flags, on: include[r.index] ?? flags.length === 0 };
  }), [parsed, ids, existingIds, manual, cats, include]);
  const selected = useMemo(() => rows.filter((r) => r.on), [rows]);
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const analysis = useMemo(() => analyse(selected, currency), [selected, currency]);
  const dupKeys = new Set(analysis.duplicates.map((d) => `${d.date}|${d.amountMinor}|${d.label}`));
  const unusual = new Set(analysis.unusual.map((u) => u.index));
  const net = selected.reduce((s, r) => s + (r.direction === "in" ? r.amountMinor : -r.amountMinor), 0);
  const visible = rows.filter((r) => (!q || r.description.toLowerCase().includes(q.toLowerCase())) && (!flagOnly || r.flags.length || unusual.has(r.index) || dupKeys.has(`${r.date}|${r.amountMinor}|${r.description}`)));

  async function doImport() {
    if (!account) return;
    setBusy(true); setResult(null);
    const importId = newId();
    const { records, errors } = buildRecords(selected, ids, account, f.uid, importId, f.timezone, nowMs());
    if (errors.length) { setResult({ tone: "error", text: `Nothing was imported. ${errors.slice(0, 3).join(" ")}` }); setBusy(false); return; }
    try {
      await saveMany(f.uid, "transactions", "Import statement", records, CHUNK);
      setResult({ tone: "success", importId, text: navigator.onLine ? `Imported ${records.length} transactions into ${account.name}. Watch the sync status for confirmation.` : `${records.length} transactions saved on this device. They will sync when you're back online.` });
      setGrid(null); setMap(null); setConfirm(false); setFileName("");
    } catch { setResult({ tone: "error", text: "The import was not accepted by the server, so nothing was added. Check your connection and try again." }); }
    finally { setBusy(false); }
  }

  const imports = useMemo(() => {
    const g = new Map<string, { n: number; from: number; to: number; account: string }>();
    for (const t of f.transactions) if (t.importId) { const v = g.get(t.importId) ?? { n: 0, from: t.occurredAt, to: t.occurredAt, account: t.accountId }; v.n++; v.from = Math.min(v.from, t.occurredAt); v.to = Math.max(v.to, t.occurredAt); g.set(t.importId, v); }
    return [...g.entries()];
  }, [f.transactions]);
  const undo = async (importId: string) => { setBusy(true); try { await removeMany(f.uid, "Undo import", f.transactions.filter((t) => t.importId === importId).map((t) => ({ name: "transactions" as const, id: t.id }))); setResult({ tone: "success", text: "Import undone. Those transactions were removed." }); } catch { setResult({ tone: "error", text: "Couldn't undo the import. Try again." }); } finally { setBusy(false); } };
  const fmtDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const header = grid?.[headerIdx] ?? [];

  if (!accounts.length) return <Card><EmptyState title="Add an account first" body="Imported transactions are added to one of your accounts." /><div className="mt-4"><Link href="/money/accounts" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">Add an account</Link></div></Card>;

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="text-lg font-semibold">Import a statement</h2>
        <p className="mt-1 text-sm text-muted">Upload a CSV or Excel (.xlsx) statement you downloaded from your bank. Wisora reads it in your browser. The file is not uploaded and not kept. Nothing is added to your records until you review the rows and confirm. This is not a bank connection.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field id="i-acc" label="Add these transactions to"><Select id="i-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</Select></Field>
          <Field id="i-file" label="Statement file" hint="CSV or .xlsx, up to 5 MB. PDF isn't supported yet."><Input id="i-file" type="file" accept=".csv,.txt,.xlsx" onChange={(e) => onFile(e.target.files?.[0])} className="py-2" /></Field>
        </div>
        {readErr && <div className="mt-3"><Notice tone="error">{readErr}</Notice></div>}
        {result && <div className="mt-3"><Notice tone={result.tone}>{result.text}{result.importId && <> <button className="underline" disabled={busy} onClick={() => undo(result.importId!)}>Undo this import</button></>}</Notice></div>}
      </Card>

      {grid && map && (
        <Card>
          <h2 className="font-semibold">Check how the columns were read</h2>
          {noHeader && <div className="mt-2"><Notice tone="error">We couldn't find the header row automatically. Choose it below.</Notice></div>}
          <p className="mt-1 text-sm text-muted">{fileName}: {parsed ? `${parsed.rows.length} transactions found` : "columns not set yet"}{parsed && parsed.skipped.length ? `, ${parsed.skipped.length} lines skipped (totals, notes or unreadable rows)` : ""}.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field id="m-h" label="Header row number"><Input id="m-h" inputMode="numeric" value={headerIdx + 1} onChange={(e) => { const n = Number(e.target.value) - 1; if (Number.isInteger(n) && n >= 0 && n < grid.length) setupColumns(grid, n); }} /></Field>
            <Field id="m-f" label="Date order" hint={ambiguous ? "Every date is valid both ways, so check this against your statement." : undefined}><Select id="m-f" value={fmt} onChange={(e) => setFmt(e.target.value as DateFormat)}><option value="dmy">Day / Month / Year</option><option value="mdy">Month / Day / Year</option><option value="ymd">Year / Month / Day</option></Select></Field>
            {COLS.map(([k, l]) => <Field key={k} id={`m-${k}`} label={l}><Select id={`m-${k}`} value={map[k]} onChange={(e) => setMap({ ...map, [k]: Number(e.target.value) })}><option value={-1}>Not in this file</option>{header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}</Select></Field>)}
          </div>
          {!columnsUsable(map) && <div className="mt-3"><Notice tone="error">Pick the date column and either the money in/out columns or a single amount column.</Notice></div>}
          {parsed && parsed.skipped.length > 0 && <details className="mt-3 text-sm"><summary className="cursor-pointer">See skipped lines</summary><ul className="mt-2 space-y-1 text-muted">{parsed.skipped.slice(0, 12).map((s) => <li key={s.index}>Line {s.index}: {s.reason}</li>)}{parsed.skipped.length > 12 && <li>…and {parsed.skipped.length - 12} more</li>}</ul></details>}
        </Card>
      )}

      {parsed && rows.length > 0 && (<>
        <AnalysisView a={analysis} currency={currency} />
        <Card>
          <h2 className="font-semibold">Review before importing</h2>
          <p className="mt-1 text-sm text-muted">Untick anything you don't want. Rows already in your records start unticked. Transfers between your own accounts should be unticked too, so they aren't counted as income or spending.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field id="r-q" label="Search"><Input id="r-q" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} /></Field>
            <label className="flex min-h-11 items-center gap-3 self-end text-sm"><input type="checkbox" className="size-5" checked={flagOnly} onChange={(e) => setFlagOnly(e.target.checked)} />Only rows worth a second look</label></div>
          <p className="mt-3 text-sm" aria-live="polite">{selected.length} of {rows.length} selected</p>
          <ul className="mt-2 divide-y divide-border">{visible.slice(0, shown).map((r) => {
            const cl = r.direction === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
            return (<li key={r.index} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
              <input type="checkbox" className="size-5 shrink-0" checked={r.on} onChange={(e) => setInclude({ ...include, [r.index]: e.target.checked })} aria-label={`Include line ${r.index}: ${r.description}`} />
              <span className="w-24 shrink-0 text-xs text-muted">{r.date}</span>
              <span className="min-w-0 flex-1 basis-40 truncate">{r.description || "No description"}</span>
              <span className="shrink-0 font-semibold tabular-nums"><span className="sr-only">{r.direction === "in" ? "Money in " : "Money out "}</span>{r.direction === "in" ? "+" : "−"}{formatMoney(r.amountMinor, currency)}</span>
              <Select aria-label={`Category for line ${r.index}`} value={r.category ?? ""} onChange={(e) => setCats({ ...cats, [r.index]: e.target.value })} className="!min-h-9 w-44 text-sm"><option value="">Uncategorised</option>{cl.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
              <span className="flex basis-full flex-wrap gap-1 pl-8">{r.flags.map((x) => <Badge key={x}>{x}</Badge>)}{unusual.has(r.index) && <Badge>Unusually large</Badge>}{dupKeys.has(`${r.date}|${r.amountMinor}|${r.description}`) && <Badge>Possible repeat</Badge>}</span>
            </li>); })}</ul>
          {visible.length > shown && <div className="mt-3 text-center"><Button variant="secondary" onClick={() => setShown((s) => s + PAGE)}>Show more</Button></div>}
        </Card>

        <Card className="border-primary">
          <h2 className="font-semibold">Confirm the import</h2>
          <p className="mt-1 text-sm">You are about to add <strong>{selected.length}</strong> transactions to <strong>{account?.name}</strong> ({selected.length ? `${selected.reduce((m, r) => (r.date < m ? r.date : m), "9999")} to ${selected.reduce((m, r) => (r.date > m ? r.date : m), "0000")}` : "none selected"}). Net effect on that account: <strong>{net >= 0 ? "+" : "−"}{formatMoney(Math.abs(net), currency)}</strong>.</p>
          <p className="mt-2 text-sm text-muted">If the account's opening balance already includes this period, importing will count it twice. You can edit the opening balance afterwards, and you can undo this import at any time.</p>
          {selected.length > MAX_ROWS && <div className="mt-3"><Notice tone="error">Import up to {MAX_ROWS.toLocaleString()} rows at a time. Untick some rows or split the file by date.</Notice></div>}
          <label className="mt-3 flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />I have reviewed these rows and want to add them to my records.</label>
          <div className="mt-3"><Button onClick={doImport} disabled={!confirm || busy || selected.length === 0 || selected.length > MAX_ROWS}>{busy ? "Importing…" : `Import ${selected.length} transactions`}</Button></div>
        </Card>
      </>)}
      {parsed && rows.length === 0 && <Notice tone="error">No transactions could be read with these settings. Check the columns and date order above.</Notice>}

      {imports.length > 0 && <Card><h2 className="font-semibold">Previous imports</h2><ul className="mt-2 divide-y divide-border">{imports.map(([id, v]) => (
        <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"><span>{v.n} transactions · {fmtDay(v.from)} to {fmtDay(v.to)} · {f.accounts.find((a) => a.id === v.account)?.name ?? "account"}</span><Button variant="ghost" className="text-danger" disabled={busy} onClick={() => undo(id)}>Undo</Button></li>))}</ul></Card>}
    </div>
  );
}
