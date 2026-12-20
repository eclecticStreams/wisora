# Feature status against the Complete Feature List (26 sections)
Key: ✅ built (tested in code, not yet against live Firebase) · 🟡 partly built · ❌ not built

1. **Accounts and personalisation** — ✅ email/password, login, reset, verification email, profile, currency, timezone, export, deletion · 🟡 Google sign-in (built, off until you enable it), notification settings (in-app only), onboarding (short and skippable, not deeply customisable) · ❌ profile photo, AI personalisation preferences
2. **Personal finance** — ✅ recurring items (each occurrence comes due and is recorded only when you confirm it; skip, pause, edit), accounts, opening balances, income/expense/transfer, categories, notes, search/filter/sort, history, monthly and custom budgets with warnings, savings goals, multi-currency kept separate · 🟡 reports (overview and analytics) · ❌ receipt attachments, editable categories
3. **Statement upload and analysis** — ✅ CSV and Excel (.xlsx) read in the browser (not uploaded or stored); column and date-format detection with manual override; mandatory review and confirmation; nothing saved silently; duplicate and already-imported detection; suggested categories you can change; monthly income/expense, savings rate, spending by category, recurring payments, unusual and possibly repeated transactions, high-spend months, month comparison, ideas to reduce spending, financial summary with each line labelled statement / arithmetic / assumption; undo any import · 🟡 visual reports (bars and tables) · ❌ PDF statements, older .xls, asking questions about a statement (needs an AI backend), automatic transfer detection, AI-written recommendations
4. **Budgets and planning** — ✅ monthly/custom budgets, category limits, progress, in-app alerts, savings targets with required weekly/monthly amount · ✅ weekly budgets, monthly/weekly budget history since creation (judged on the current amount) · ❌ forecasts, budget recommendations from spending
5. **Habits** — ✅ create/edit/archive/delete, daily/selected-day/weekly schedules, completion, notes, streaks, consistency, calendar, minimum versions, link to goals, gentle recovery suggestions · ❌ reminders, weekly/monthly habit reports
6. **Goals** — ✅ types, targets, deadlines, milestones, priority, progress history, linked habits, verified savings progress, pause/complete/archive · ❌ progress reminders, "no longer relevant" detection
7. **Daily Compass** — ✅ where you are, ranked priorities with reasons, recommended actions, Smallest Next Step, in-place completion, dismiss or postpone · 🟡 daily progress summary · ❌ suggested adjustments from progress
8. **Quick Capture** — ✅ one button on every screen for expense, income, transfer, savings contribution, habit completion, new habit, new goal, notes, ideas, decisions, reminders · ❌ natural-language entry (listed as a future enhancement)
9. **Minimum Viable Day** — ✅ per-habit minimum (amount or wording), counts toward the streak, tracked separately, offered in Today and Quick Capture
10. **Friction Detector and Adaptive Recovery** — ✅ finds missed or quiet habits and unrealistic targets from your own logs; asks what got in the way (stored, one answer per habit per week); offers fixes that change the habit (minimum version, adjust, pause 7 days); no-catch-up restart for returning habits; obstacle counts in Analytics · 🟡 "adjust reminders" (no reminders exist), "replace" a habit (archive and add a new one)
11. **Life Load Balancer** — ✅ compares planned habit load with the last four weeks of follow-through, counts high-priority goals and deadlines in two weeks, shows pause candidates with one-tap pause · 🟡 "competing priorities" and "overloaded schedule" are inferred from counts, not from a calendar
12. **Personal review and reports** — ✅ daily, weekly and monthly reviews with the four reflection questions, a progress panel from your records (money, habits, goals, savings), rule-based things to consider, past reviews · ❌ downloadable reports
13. **Human accountability** — ❌ 14. **AI Accountability Partner** — ❌ 15. **AI Coach** — ❌ 16. **Help Me Decide** — ❌ 17. **Decision Journal** — ❌ (decisions can be saved as simple notes)
18. **Personal patterns** — 🟡 one day-of-week habit pattern, shown only when data supports it
19. **Knowledge Engine** — ❌ 20. **AI memory** — ❌
21. **Analytics** — 🟡 habits, goals, three-month money table; no downloadable reports
22. **Notifications** — 🟡 in-app only, derived from your records, with category preferences · ❌ push, email, SMS
23. **Offline-first PWA** — ✅ installable files, offline reads and writes, queue and sync, status states, retry, duplicate-safe writes · needs real-browser verification
24. **Digital wellbeing** — ❌ (future, native Android) · 25. **Admin and system management** — ❌ · 26. **Subscriptions** — ❌

## Release 1.1 progress
Friction Detector ✅ · Adaptive Recovery ✅ · Life Load Balancer ✅ · weekly reviews ✅ · **Human accountability ❌ (deliberately not started: it shares one user's data with another, so the security rules must be proven in the emulator first)**.

## MVP list from the release plan
Authentication ✅ · manual finance ✅ · statement upload and analysis ✅ (CSV/Excel) · habits ✅ · goals ✅ · Daily Compass ✅ · Quick Capture ✅ · Minimum Viable Day ✅ · basic analytics ✅ · offline ✅ · notifications 🟡 (in-app only).
