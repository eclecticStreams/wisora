import type { AccountRecord, TransactionRecord } from "./ledger";

export type AccountType = "bank" | "wallet" | "cash" | "savings" | "investment" | "other";
export const ACCOUNT_TYPES: { id: AccountType; label: string }[] = [
  { id: "bank", label: "Bank account" }, { id: "wallet", label: "Digital wallet" }, { id: "cash", label: "Cash" },
  { id: "savings", label: "Savings" }, { id: "investment", label: "Investment" }, { id: "other", label: "Other" },
];

export interface Account extends AccountRecord {
  name: string;
  type: AccountType;
  archived: boolean;
  allowNegative: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Transaction extends TransactionRecord {
  scope?: "personal" | "business"; paymentMethod?: string;
  description: string;
  notes: string;
  savingsGoalId?: string;
  /** Set on transactions created by a statement import, so the whole import can be undone. */
  importId?: string;
  status: "posted";
  createdAt: number;
  updatedAt: number;
}

export interface Budget {
  id: string; ownerId: string; name: string;
  categoryId: string | null; // null = all expenses
  amountMinor: number; currency: string;
  period: "monthly" | "weekly" | "custom";
  startAt: number | null; endAt: number | null; // custom only; [startAt, endAt)
  warnPct: number; archived: boolean; createdAt: number; updatedAt: number;
}

export interface SavingsGoal {
  id: string; ownerId: string; name: string; description: string;
  targetMinor: number; currency: string; deadlineAt: number | null;
  accountId: string; status: "active" | "completed" | "archived";
  createdAt: number; updatedAt: number;
}
