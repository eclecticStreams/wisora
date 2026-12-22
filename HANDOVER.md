# Handover: Phase 5 (launch readiness)
**Verified:** typecheck, 117 unit/a11y tests, production build.
**Built, unverified against live Firebase:** data export (JSON, CSV), account deletion, in-app notifications and preferences, Privacy/Terms drafts, error/404 pages, CI workflow.
**Verified findings fixed:** empty-state heading order (axe). Contrast of every token pair passes in both themes.
**Not done / not possible here:** push, email and SMS reminders (need Cloud Messaging, Functions and your keys); CSP; ESLint; error monitoring; responsive and screen-reader testing; Emulator rules tests; real-browser offline test.
**Legal:** Privacy and Terms are drafts with [bracketed] placeholders and need a Nigerian lawyer.
**Owner actions:** follow BETA_CHECKLIST.md top to bottom. The two highest-risk items are deploying/testing the Firestore rules and the manual offline test.
**Next:** closed-beta fixes from real testing, then push reminders, then the advanced modules (accountability, AI).

## Addendum: rules tests
The specification says not to start advanced AI, human accountability, the Knowledge Engine or monetisation until core modules are stable and tested. They are not yet verified against live Firebase, so none of those were started. Instead the Firestore rules tests were written (`tests-rules/`, `npm run test:rules`) and added to CI. The emulator could not be downloaded here, so they are unexecuted. Running them is the single most valuable next step.

## Addendum: updated feature list (MVP additions)
Built: Minimum Viable Day, Notes + Quick Capture, Daily Compass (now the Home screen), statement import and analysis. See FEATURE_STATUS.md for the full 26-section accounting.
Not built from the new list: PDF statements, AI Q&A on statements, natural-language Quick Capture, push reminders, and everything in releases 1.1 onward.
Security note: statement files are parsed in the browser and never uploaded or retained; only transactions you confirm are saved, tagged with an importId so the import can be undone.
Unverified: all of it against live Firebase and real bank files. Real statement layouts vary; expect to adjust column detection after your first real file.

## Addendum: release 1.1 (non-social)
Built: Friction Detector + Adaptive Recovery, daily/weekly/monthly Reviews, Life Load Balancer.
Deliberately not built: Human Accountability. It exposes one person's records to another, so every rule must be proven in the Firestore Emulator first (`npm run test:rules` has still not been run by anyone).
All logic is rule-based and uses only the user's own records; nothing is sent to any AI service. Wording is neutral by design. Thresholds (for example "two or more misses in a week", "under 55% follow-through") are my choices and should be tuned with real use.

## Addendum: lint
`npm run check` now runs lint, typecheck, tests and build. Two intentional lint suppressions (statement import memoisation, relative `location.assign`) and one rule disabled project-wide (`react/no-unescaped-entities`, apostrophes in JSX text). TypeScript is pinned to ~6.0 because typescript-eslint does not support 7.x; remove the pin when it does.

## Addendum: recurring items, weekly budgets, budget history
Recurring items never create records by themselves. Each occurrence is listed as due; Record writes a transaction with id `rec_<recurringId>_<date>`, so repeating it overwrites the same record. Resuming a paused item skips the paused period. Month-end days clamp (31st becomes 30th/28th). Bulk "Record all" checks balances one by one and reports any that would overdraw.
Not built: editable categories, receipts, profile photo, forecasts.
Unverified, like everything else against live Firebase: the new `recurring` rules (they look up the source and destination accounts).

## Addendum: self-test and setup guide
The in-app self-test (Settings) is the quickest way to verify a real deployment; its report contains no personal data. It exercises the notes collection only, so it proves rules are deployed and enforced but does not replace `npm run test:rules` (which covers every collection). The self-test code itself has no automated test beyond the report formatter, because it needs a live Firebase project.
The single most useful thing to do next is follow SETUP_GUIDE.md and send me the CI result and the self-test report.
