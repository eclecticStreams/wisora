import { addMinor } from "./money";
import type { TransactionRecord } from "./ledger";
import type { SavingsGoal } from "./types";

const WEEK = 7 * 24 * 3600 * 1000;
const MONTH = 30.4375 * 24 * 3600 * 1000;

export interface GoalProgress {
  contributedMinor: number; remainingMinor: number; percent: number;
  weeklyMinor: number | null; monthlyMinor: number | null; // null when no deadline or deadline passed/reached
  overdue: boolean; reached: boolean;
}

/**
 * AUTHORITATIVE CONTRIBUTION RULE: a contribution is a posted *transfer* whose
 * savingsGoalId equals the goal. It is never income, and it moves money between
 * the user's own accounts, so it cannot be counted twice in income/expense totals.
 */
export function contributionsFor(goalId: string, txs: TransactionRecord[] & { savingsGoalId?: string }[]): number {
  let sum = 0;
  for (const t of txs as (TransactionRecord & { savingsGoalId?: string })[]) {
    if ((t.status ?? "posted") === "posted" && t.type === "transfer" && t.savingsGoalId === goalId) sum = addMinor(sum, t.amountMinor);
  }
  return sum;
}

export function goalProgress(goal: SavingsGoal, contributedMinor: number, now: number): GoalProgress {
  const remaining = Math.max(0, goal.targetMinor - contributedMinor);
  const reached = contributedMinor >= goal.targetMinor;
  const percent = Math.min(100, Math.floor((contributedMinor / goal.targetMinor) * 100));
  const left = goal.deadlineAt === null ? null : goal.deadlineAt - now;
  const overdue = !reached && left !== null && left <= 0;
  const canPace = !reached && left !== null && left > 0;
  return {
    contributedMinor, remainingMinor: remaining, percent, reached, overdue,
    weeklyMinor: canPace ? Math.ceil(remaining / Math.max(1, left! / WEEK)) : null,
    monthlyMinor: canPace ? Math.ceil(remaining / Math.max(1, left! / MONTH)) : null,
  };
}
