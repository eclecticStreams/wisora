# Architecture
Next.js 16 (App Router) + React 19 + strict TypeScript 7 + Tailwind 4. Firebase Auth and Firestore via the client SDK.

- `src/app`: route groups `(auth)` (login, register, reset), `(app)` (protected: home, onboarding, settings, module placeholders), landing at `/`.
- `src/features/finance`: pure domain logic (`money.ts`, `ledger.ts`), no Firebase imports, fully unit tested.
- `src/features/auth`: provider, profile persistence (zod-validated), forms.
- `src/features/offline`: service worker registration (queue/sync engine is Phase 4).
- `src/components/ui|layout`: tokens-driven primitives and responsive shell. Tokens live in `globals.css` (light/dark, brand blue/navy from the logo).
- `src/lib/firebase`: single initialisation point; `isFirebaseConfigured` gates everything.

Decisions (reversible): client SDK first for profile data; privileged money writes will move to Cloud Functions/transactions in Phase 2. Unfinished modules are shown with a phase badge and no fake data. Quick Add is omitted until it can create real records.

## Offline (Phase 4)
Firestore persistent multi-tab cache is the offline store and write queue. `features/offline/sync.ts` (pure, tested) wraps every write (`runWrite`) so saves never hang offline and server rejections become visible failed operations. See OFFLINE_SYNC.md for the conflict policy and limitations.
