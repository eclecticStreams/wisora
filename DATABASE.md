# Database
Phase 1 collection: `users/{uid}` (profile: fullName, email, currency, timezone, focusAreas, onboardingCompleted, theme, subscriptionTier, createdAt, updatedAt).

## Money (designed, Phase 2)
- Amounts are integer minor units (`amountMinor`), currency precision from `money.ts`. No floats.
- Authoritative balance = openingBalanceMinor + income − expense − transfers out + transfers in, over `status = posted` transactions (`ledger.ts: computeBalances`). Stored balances, if added, are caches reconciled against this.
- Transfers are one document with `accountId` and `destinationAccountId`, so both legs apply or neither does. They are excluded from income/expense.
- Currencies are never merged; totals are per currency. Negative balances are rejected unless an account has `allowNegative`.
- Idempotency: client-generated stable document IDs; retries overwrite the same document.
- Savings contributions will be transfers into a savings account (not income); goal progress will use one source: contribution transactions.

## Money as implemented (Phase 2)
Collections under `users/{uid}`: `accounts`, `transactions`, `budgets`, `savingsGoals`. Times are epoch milliseconds; money is integer minor units. Document IDs are client-generated UUIDs and equal the `id` field, so a retried save overwrites rather than duplicates.
- **Balances are derived, not stored.** `computeBalances` (src/features/finance/ledger.ts) is the single calculation; because nothing is cached, edits and deletes cannot leave a balance out of step, and a transfer is one document so it can never apply to one account only.
- **Savings contribution rule:** a posted transfer with `savingsGoalId`. Goal progress sums these only. Never income.
- **Budgets:** monthly (follows the calendar month in the user's timezone) or custom `[startAt, endAt)`. Spent = posted expenses in the budget's currency, window and category.
- **Rules enforce:** ownership, positive integer amounts, currency equals the account's currency, no archived accounts, transfer shape (different accounts, same currency, no category), allow-listed fields, immutable `ownerId`/`createdAt`, immutable account currency. Accounts are archived, not deleted.
- **Negative balances:** rejected by the client unless the account has `allowNegative`. Rules do not compute balances, so this check is client-side only (known gap).
- **Scaling limit:** all of a user's transactions are loaded to compute balances. Fine for thousands, not for very large histories; Phase 5 should add Function-maintained balance snapshots and paginated queries.

## Habits and Goals as implemented (Phase 3)
Collections under `users/{uid}`: `habits`, `habitLogs`, `lifeGoals` (savings goals from Phase 2 stay in `savingsGoals`).
- **Dates:** habits use calendar-day keys (`YYYY-MM-DD`) in the user's timezone, captured when logged. A 23:30 UTC log is "tomorrow" in Lagos; this is tested.
- **One log per habit per day:** `habitLogs` id is `${habitId}_${date}`; rules enforce that id, so a day cannot be completed twice. Quantified habits store a value; the day counts only when value >= target.
- **Schedules** are an append-only list of versions (`from`, frequency, weekdays, weeklyTarget). Editing a schedule adds a version from today, so past streaks are never rewritten. **Pauses** are inclusive ranges (`to: null` = ongoing); paused days are not occurrences.
- **Streak algorithm** (`habits/streaks.ts`): builds occurrences (scheduled days, or weeks for weekly targets). Open occurrences (today or the current week) are *pending*: they neither extend nor break a streak. Weekly target is capped by non-paused days that week. Consistency = completed / scheduled over the last 30 days, excluding pending.
- **Goals:** `lifeGoals` progress is one of: verified (linked savings goal, from recorded contributions), self-reported numeric (latest logged total), or milestones. These are never blended or presented as each other. A habit links to a goal via `habit.linkedGoalId` (single source of truth).
- **Limits:** progress entries are embedded in the goal document (max 400, one per day); all habit logs are loaded to compute stats.
