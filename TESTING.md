# Testing
`npm test` runs Vitest (117 tests): money, ledger, budgets, savings, timezone/period maths, date keys, streaks, goal progress, sync layer, CSV export (quoting, formula injection), derived notifications, WCAG contrast of all design-token pairs in light and dark themes, and an axe-core scan (names, labels, headings, ARIA) of the landing, legal, 404, auth pages, form primitives and dialog.

Limits of what is verified: axe runs in jsdom, which has no layout engine, so it cannot judge visual contrast (covered by the token test), focus order, touch-target size, reflow or screen-reader announcements. Signed-in screens (they need Firebase) are not scanned.

Still needed: Firestore rules tests (Emulator), real-browser offline test, Playwright journeys, responsive checks at 320 to 1440px, manual assistive-technology testing. See BETA_CHECKLIST.md.

## Firestore rules tests (written, NOT yet run)
`tests-rules/firestore.rules.test.ts` has about 40 cases: signed-out and cross-user denial, default deny, profile immutability (tier, email, uid), account currency immutability and the deletion flag, transaction amount/currency/archived/transfer-shape/owner checks, budgets, savings goals, habits, habit-log id format and habit existence, and life goals.
Run: `npm run test:rules` (needs Java 11+ and network access to download the Firestore emulator on first run; it could not be downloaded in the environment that built this, so the tests have never executed). The first run is the first real verification of the rules. If a case fails, decide whether the rule or the test is wrong, and tell me what you see.
It is also a second CI job (`rules`) in `.github/workflows/ci.yml`.

Also covered: statement parsing, categorisation, analysis and import records (tests/statements.test.ts), an end-to-end run on `samples/sample-statement.csv` including running-balance reconciliation, Daily Compass ranking, and Minimum Viable Day streaks. Rules tests for notes, minimum fields, importId and a 20-row import batch are written but unexecuted.
