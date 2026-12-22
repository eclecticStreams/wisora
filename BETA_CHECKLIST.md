# Beta readiness checklist
Status key: [x] verified here · [~] built but unverified · [ ] not done

## Owner setup (blocking): follow SETUP_GUIDE.md
- [ ] Settings → Self-test shows no failures (this also proves the deployed rules are enforced)

- [ ] Firebase project (separate dev and prod), Email/Password enabled, Firestore created, env vars set in Vercel
- [ ] Deploy `firestore.rules` and `firestore.indexes.json`; add the Vercel domain to Firebase Authorized domains
- [ ] Billing alerts and quotas set; Firebase App Check evaluated

## Must pass before real users
- [~] Firestore rules tested in the Emulator: tests are written (`npm run test:rules`, ~40 cases covering own-data only, cross-user denial, currency/archive/transfer checks, habitLogs id rule, deletion flag) but have NEVER been run. Run them first and fix failures before anything else
- [ ] Manual offline test: add transaction + habit log offline, reload, reconnect, confirm sync; force a rejected write and confirm the failed-operation message
- [ ] Manual journeys on a real phone: register, verify email, onboard, add account, income/expense/transfer, budget, savings contribution, habit streak across midnight, goal with linked savings, export, delete account
- [ ] Responsive pass at 320 / 375 / 430 / 768 / 1024 / 1440 px (not run: no browser here)
- [ ] Screen-reader and keyboard pass (VoiceOver/TalkBack, NVDA); focus order in dialogs
- [ ] Lawyer-reviewed Privacy Policy and Terms (placeholders in [brackets]); NDPA registration/DPO position confirmed
- [ ] Email verification and password-reset emails customised and tested

## Verified in this repository
- [x] 117 automated tests pass: money, ledger, budgets, savings, dates/timezones, streaks, goal progress, sync, export, notifications, colour contrast (both themes), axe structural scan of public pages and primitives
- [x] Strict TypeScript and production build pass
- [~] Rules written for every collection, never executed

## Reviews, friction and load: sanity-check with real use
- [ ] Miss a habit twice in a week: does the "lighter touch" card appear, and do the offered fixes (minimum, adjust, pause 7 days) really change the habit?
- [ ] Complete a weekly review, reload, reopen it from Past reviews
- [ ] Do the Life Load thresholds feel fair for you? Tell me which numbers to change

## Statement import: test with a real file before trusting it
- [ ] Download a real CSV/Excel statement from your own bank and import it (try `samples/sample-statement.csv` first to see the flow)
- [ ] Confirm date order, debit/credit columns, row count and the net effect match your statement's own totals
- [ ] Confirm re-importing the same file marks every row "Already imported", and Undo removes the whole import
- [ ] Confirm a 1,000-row import completes (rules limit lookups per batched write; imports are chunked at 20 for safety)
- [ ] Banks vary widely: send me a statement layout (with names and numbers removed) that doesn't read correctly

## Known gaps (not blockers for a closed beta, but disclose)
- No push/email/SMS reminders (in-app notifications only)
- No CSP header (needs browser testing with the inline theme script)
- No error-monitoring service (hook point in `app/error.tsx`)
- Array-based conflict risk for goal progress and habit schedule across devices
- Whole-transaction-history load for balances; add snapshots/pagination before large accounts
- Accountability, AI Coach, Help Me Decide, Knowledge Engine, subscriptions: not started
