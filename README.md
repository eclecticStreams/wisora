# Wisora

Decide better. Act easier. Live better. A Nigeria-first personal operating system (PWA): manual money tracking, habits and goals. Wisora never connects to banks or wallets and never asks for BVN, NIN or card details.

## Status
Built: foundation, Money, Habits, Goals, Analytics, offline support, export/deletion, in-app notifications, draft legal pages. Not built: push reminders, accountability, AI Coach, Help Me Decide, Knowledge Engine, subscriptions. Nothing has been run against a live Firebase project: read BETA_CHECKLIST.md first.

## Setup
**New to this? Follow `SETUP_GUIDE.md`**: it needs no command line and ends with an in-app self-test that proves your data is protected.

Quick version for developers:
1. `npm install`
2. Create a Firebase project, add a Web app, enable Authentication (Email/Password), create a Firestore database.
3. `cp .env.example .env.local` and fill the `NEXT_PUBLIC_FIREBASE_*` values.
4. Deploy rules: `npx firebase-tools deploy --only firestore:rules,firestore:indexes` (you must run this yourself; nothing is connected by default).
5. `npm run dev`

Google sign-in: enable the provider in Firebase, add your domain to Authorized domains, test, then set `NEXT_PUBLIC_ENABLE_GOOGLE_SIGNIN=true`.

## Commands
`npm run dev` · `npm run typecheck` · `npm test` · `npm run build` · `npm run check` (all three gates)

See ARCHITECTURE.md, DATABASE.md, SECURITY.md, TESTING.md, DEPLOYMENT.md, OFFLINE_SYNC.md, ROADMAP.md.
