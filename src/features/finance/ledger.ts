/**
 * Authoritative ledger calculations.
 *
 * STRATEGY (documented in DATABASE.md):
 *   balance(account) = openingBalanceMinor
 *                    + sum(income where accountId = account)
 *                    - sum(expense where accountId = account)
 *                    - sum(transfer where accountId = account)          // source leg
 *                    + sum(transfer where destinationAccountId = account) // destination leg
 * Only transactions with status "posted" count. Stored account balances, if any,
 * are caches that must reconcile to this function.
 * Income/expense reporting excludes transfers entirely.
 */
import { addMinor, assertSafeMinor, MoneyError, subMinor, type CurrencyCode } from "./money";

export type TransactionType = "income" | "expense" | "transfer";
export type TransactionStatus = "posted" | "scheduled" | "void";

export interface AccountRecord {
  id: string;
  ownerId: string;
  currency: CurrencyCode;
  openingBalanceMinor: number;
  archived?: boolean;
  allowNegative?: boolean;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  amountMinor: number;
  currency: CurrencyCode;
  accountId: string;
  destinationAccountId?: string;
  categoryId?: string;
  occurredAt: number; // epoch ms
  status?: TransactionStatus;
}

const counts = (t: TransactionRecord) => (t.status ?? "posted") === "posted";

export function computeBalances(
  accounts: AccountRecord[],
  transactions: TransactionRecord[],
): Map<string, number> {
  const balances = new Map<string, number>();
  for (const a of accounts) balances.set(a.id, assertSafeMinor(a.openingBalanceMinor, "opening balance"));

  for (const t of transactions) {
    if (!counts(t)) continue;
    const apply = (accountId: string, delta: number) => {
      const current = balances.get(accountId);
      if (current === undefined) throw new MoneyError(`Transaction ${t.id} references unknown account ${accountId}`);
      balances.set(accountId, delta >= 0 ? addMinor(current, delta) : subMinor(current, -delta));
    };
    if (t.type === "income") apply(t.accountId, t.amountMinor);
    else if (t.type === "expense") apply(t.accountId, -t.amountMinor);
    else {
      if (!t.destinationAccountId) throw new MoneyError(`Transfer ${t.id} has no destination account`);
      apply(t.accountId, -t.amountMinor);
      apply(t.destinationAccountId, t.amountMinor);
    }
  }
  return balances;
}

/** Combined totals, one per currency. Currencies are never merged. */
export function totalsByCurrency(
  accounts: AccountRecord[],
  balances: Map<string, number>,
  { includeArchived = false } = {},
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of accounts) {
    if (a.archived && !includeArchived) continue;
    out[a.currency] = addMinor(out[a.currency] ?? 0, balances.get(a.id) ?? 0);
  }
  return out;
}

export interface PeriodSummary {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

/** Income, expense and net for one currency in [from, to). Transfers are excluded. */
export function summarisePeriod(
  transactions: TransactionRecord[],
  currency: CurrencyCode,
  from: number,
  to: number,
): PeriodSummary {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    if (!counts(t) || t.currency !== currency || t.type === "transfer") continue;
    if (t.occurredAt < from || t.occurredAt >= to) continue;
    if (t.type === "income") income = addMinor(income, t.amountMinor);
    else expense = addMinor(expense, t.amountMinor);
  }
  return { incomeMinor: income, expenseMinor: expense, netMinor: subMinor(income, expense) };
}

/** Spending per category for one currency in [from, to); expenses only. */
export function spendingByCategory(
  transactions: TransactionRecord[],
  currency: CurrencyCode,
  from: number,
  to: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of transactions) {
    if (!counts(t) || t.type !== "expense" || t.currency !== currency) continue;
    if (t.occurredAt < from || t.occurredAt >= to) continue;
    const key = t.categoryId ?? "uncategorised";
    out[key] = addMinor(out[key] ?? 0, t.amountMinor);
  }
  return out;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

/** Structural validation. The server/rules layer must repeat this; the client is never trusted. */
export function validateTransaction(
  t: TransactionRecord,
  accounts: AccountRecord[],
  currentUserId: string,
): ValidationResult {
  const errors: string[] = [];
  const byId = new Map(accounts.map((a) => [a.id, a]));
  if (t.ownerId !== currentUserId) errors.push("Transaction owner does not match the signed-in user.");
  if (!Number.isSafeInteger(t.amountMinor) || t.amountMinor <= 0) errors.push("Amount must be a positive whole number of minor units.");

  const source = byId.get(t.accountId);
  if (!source) errors.push("Source account not found.");
  else {
    if (source.ownerId !== currentUserId) errors.push("Account belongs to another user.");
    if (source.archived) errors.push("Archived accounts cannot receive new transactions.");
    if (source.currency !== t.currency) errors.push("Transaction currency must match the account currency.");
  }

  if (t.type === "transfer") {
    const dest = t.destinationAccountId ? byId.get(t.destinationAccountId) : undefined;
    if (!dest) errors.push("Transfers need a destination account.");
    else {
      if (dest.ownerId !== currentUserId) errors.push("Destination account belongs to another user.");
      if (dest.archived) errors.push("Destination account is archived.");
      if (dest.currency !== t.currency) errors.push("Transfers between different currencies are not supported.");
      if (dest.id === t.accountId) errors.push("Source and destination must be different accounts.");
    }
    if (t.categoryId) errors.push("Transfers cannot have a category.");
  } else if (t.destinationAccountId) {
    errors.push("Only transfers can have a destination account.");
  }
  return { ok: errors.length === 0, errors };
}

/** True when applying the transaction would leave a non-negative-only account below zero. */
export function wouldOverdraw(
  t: TransactionRecord,
  accounts: AccountRecord[],
  existing: TransactionRecord[],
): boolean {
  if (t.type === "income") return false;
  const source = accounts.find((a) => a.id === t.accountId);
  if (!source || source.allowNegative) return false;
  const balances = computeBalances(accounts, existing.filter((e) => e.id !== t.id));
  return subMinor(balances.get(source.id) ?? 0, t.amountMinor) < 0;
}
