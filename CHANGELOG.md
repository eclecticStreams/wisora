# Changelog
## 0.1.0
Foundation: design tokens, landing, auth forms, onboarding, protected shell, settings, Firestore rules, PWA shell, money/ledger domain library with tests.

## 0.2.0
Money: accounts, transactions (income, expense, transfer), search/filter/sort, budgets, savings goals with pace, period dashboard, Firestore rules for all money collections. 32 unit tests.

## 0.3.0
Habits (daily, selected days, weekly targets, quantities, pauses, schedule versions, streaks, consistency, calendar, recovery tips), Goals (numeric, milestones, verified savings link, linked habits), Analytics (habits, goals, three-month money table). 58 unit tests.

## 0.4.0
Offline: Firestore persistent multi-tab cache, tracked writes (instant offline saves, failed-operation retry), sync status pill and offline banner, atomic habit delete, logout wipes cached data with unsynced-change warning, service worker v2 caching visited pages. 66 unit tests.

## 0.5.0
Data export (JSON, CSV with formula-injection protection), account deletion (re-auth, two-phase rules flag, atomic batches), in-app notifications with preferences, Privacy/Terms drafts, error and 404 pages, CI workflow, contrast and axe tests, empty-state heading fix. 117 tests.

## 0.5.1
Firestore rules test suite (emulator-based, unexecuted), `npm run test:rules`, CI job for rules.

## 0.6.0
WISPS additions from the updated feature list: Minimum Viable Day, Notes and Quick Capture (global button), Daily Compass (replaces Home), statement import and analysis (CSV/XLSX, review, confirm, undo), FEATURE_STATUS.md. 174 unit tests; rules tests extended.

## 0.7.0
Release 1.1 (non-social parts): Friction Detector and Adaptive Recovery, Personal Reviews, Life Load Balancer; Compass asks what got in the way; analytics shows obstacle counts. 199 unit tests; rules tests extended.

## 0.7.1
ESLint added (Next.js core-web-vitals + TypeScript rules) and made part of `npm run check`. Fixed what it found: analysis recomputed on every render in statement import (now memoised), a component defined inside Home's render (remounted each render), Date.now() called during render (now via `lib/clock`), effects that set state on mount. TypeScript pinned to 6.0 because typescript-eslint does not support 7.x yet. Still 199 tests.

## 0.8.0
Recurring items (due-and-confirm, never automatic), weekly budgets, budget history, Compass and Money banners for due items. Recurring items use deterministic transaction ids so recording twice cannot duplicate. 215 unit tests; rules tests extended.

## 0.8.1
In-app Self-test (Settings): live checks that the deployed security rules are enforced (valid write accepted, invalid write refused, unknown path refused, other users' data refused), offline storage works, and a copyable report with no personal data. SETUP_GUIDE.md: step-by-step Firebase, GitHub Actions and Vercel setup for non-developers. 218 unit tests.

## 0.8.2
SETUP_GUIDE.md Part 3 corrected: the project has about 160 files, over GitHub's browser-upload limit of about 100, so it now recommends GitHub Desktop and gives a batch-upload alternative, with the hidden .github folder caveat.
