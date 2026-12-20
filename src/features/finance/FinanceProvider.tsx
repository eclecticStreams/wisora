"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { subscribeCol } from "./data";
import { computeBalances, totalsByCurrency } from "./ledger";
import type { Account, Budget, SavingsGoal, Transaction } from "./types";
import type { Recurring } from "@/features/recurring/types";

interface FinanceState {
  accounts: Account[]; transactions: Transaction[]; budgets: Budget[]; goals: SavingsGoal[]; recurring: Recurring[];
  balances: Map<string, number>; totals: Record<string, number>;
  loading: boolean; error: string | null; ledgerError: string | null;
  uid: string; timezone: string; currency: string;
}
const Ctx = createContext<FinanceState | null>(null);
export const useFinance = () => { const v = useContext(Ctx); if (!v) throw new Error("useFinance outside FinanceProvider"); return v; };

export function FinanceProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const uid = user!.uid;
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [budgets, setBudgets] = useState<Budget[] | null>(null);
  const [goals, setGoals] = useState<SavingsGoal[] | null>(null);
  const [recurring, setRecurring] = useState<Recurring[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fail = () => setError("We couldn't load your money records. Check your connection and refresh.");
    const subs = [
      subscribeCol<Account>(uid, "accounts", setAccounts, fail),
      subscribeCol<Transaction>(uid, "transactions", setTransactions, fail),
      subscribeCol<Budget>(uid, "budgets", setBudgets, fail),
      subscribeCol<SavingsGoal>(uid, "savingsGoals", setGoals, fail),
      subscribeCol<Recurring>(uid, "recurring", setRecurring, fail),
    ];
    return () => subs.forEach((u) => u()); // always clean up listeners
  }, [uid]);

  const value = useMemo<FinanceState>(() => {
    const a = accounts ?? [], t = transactions ?? [];
    let balances = new Map<string, number>(), totals: Record<string, number> = {}, ledgerError: string | null = null;
    try { balances = computeBalances(a, t); totals = totalsByCurrency(a, balances); }
    catch (e) { ledgerError = e instanceof Error ? e.message : "Your records could not be reconciled."; }
    return {
      accounts: a, transactions: t, budgets: budgets ?? [], goals: goals ?? [], recurring: recurring ?? [], balances, totals, ledgerError,
      loading: accounts === null || transactions === null || budgets === null || goals === null || recurring === null, error,
      uid, timezone: profile?.timezone ?? "Africa/Lagos", currency: profile?.currency ?? "NGN",
    };
  }, [accounts, transactions, budgets, goals, recurring, error, uid, profile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
