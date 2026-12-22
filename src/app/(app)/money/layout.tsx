"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Notice, Spinner } from "@/components/ui";
import { useFinance } from "@/features/finance/FinanceProvider";

const TABS = [["/money", "Overview"], ["/money/transactions", "Transactions"], ["/money/accounts", "Accounts"], ["/money/budgets", "Budgets"], ["/money/recurring", "Recurring"], ["/money/savings", "Savings"], ["/money/import", "Import"]] as const;

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { loading, error, ledgerError } = useFinance();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Money</h1>
        <p className="mt-1 text-sm text-muted">Your own records. Wisora is not a bank or wallet and never connects to one, so balances may differ from your real accounts.</p>
      </div>
      <nav aria-label="Money sections" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold ${path === href ? "bg-primary text-on-primary" : "bg-surface-2 text-muted hover:text-text"}`}>{label}</Link>
        ))}
      </nav>
      {error && <Notice tone="error">{error}</Notice>}
      {ledgerError && <Notice tone="error">Some records don't add up: {ledgerError}. Balances are hidden until this is fixed.</Notice>}
      {loading && !error ? <Spinner label="Loading your records" /> : children}
    </div>
  );
}
export default function MoneyLayout({ children }: { children: ReactNode }) {
  return <Frame>{children}</Frame>;
}
