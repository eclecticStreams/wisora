# Offline and sync (Phase 4)

## Architecture decision
The spec asks for IndexedDB, a dedicated operation queue and a reliable sync engine. Wisora uses **Firestore's persistent local cache** (IndexedDB, shared across tabs) as the store and write queue, instead of a second hand-built queue that would duplicate it. Firestore already persists unsent writes, keeps them in order, replays them on reconnect and serves reads from the device. On top of that, `src/features/offline/sync.ts` adds what Firestore lacks: instant offline saves, visible sync status, and failed-operation handling with retry. If you later need a custom queue (for example for non-Firestore backends), `runWrite` is the single seam to replace.

## What works offline
- Reads of anything already loaded or previously synced (accounts, transactions, budgets, savings, habits, logs, goals, profile), served from the cache.
- Creating, editing, deleting and archiving all records, and logging habits. Forms save instantly; nothing waits for the server.
- Opening screens you have visited before (service worker caches page shells and static assets).
- Balances, streaks, budgets and goals recompute locally from the cached records.

## What does not work offline
Registration, login, password reset, email verification, and anything not yet cached. Data export and deletion are not built.

## Write flow (`runWrite`)
1. Online and the server answers within 4 s: the save resolves; a rejection is thrown so the form shows the error.
2. Offline, or slower than 4 s: the save resolves as "queued". The change is visible immediately from the local cache.
3. When the server later answers: success clears the pending count; rejection (for example a security rule) is recorded as a **failed operation** with Try again and Dismiss. Firestore rolls the local copy back to the last saved version.
Status pill: Synced / Syncing n… / Offline · n waiting / n not saved. Pending count is the larger of this session's in-flight writes and documents Firestore flags as having pending writes (the latter survives an app restart).

## Idempotency and ordering
Every record has a client-generated UUID that is also its document ID, and habit logs use `habitId_date`. Replaying or retrying a write overwrites the same document, so it cannot be applied twice. Firestore replays queued writes in the order they were made. Transfers are a single document, so they apply to both accounts or neither. Deleting a habit and its logs is one atomic batch.

## Conflict policy
Last write wins per document, decided by the order writes reach the server. Per entity:
| Entity | Behaviour |
|---|---|
| Transactions, accounts, budgets, savings goals, habits | Whole-document last-write-wins. Two devices editing the same record offline: the later arrival overwrites the other. |
| Habit logs | One doc per habit per day: both devices logging the same day converge to one entry (last write wins). |
| Goal progress, milestones, habit pauses/schedule | Stored as arrays inside one document, so concurrent offline edits on two devices can lose one device's change. Known limitation; fix is per-item documents or array operations. |
| Balances | Derived from transactions, never stored, so they cannot drift. |
| Profile/settings | Last write wins. |

## Logout and shared devices
Logging out signs out, clears the cached data from IndexedDB and reloads. If changes are unsynced, or you are offline, a confirmation explains that unsynced changes would be lost. The service worker caches only static page shells and assets, never user data.

## Known limitations (be honest with users)
- Not tested in a real browser or against live Firebase; offline behaviour is verified only through unit tests of the sync layer.
- A write queued before the app was closed and rejected on a later session is rolled back silently (the failed-operation record exists only for the session that made the write).
- Pending *deletes* are not counted in the pending total after a restart (the document is already gone from the cache).
- If IndexedDB is unavailable (some private modes), Firestore falls back to memory and offline persistence is lost on close.
- Multi-tab persistence relies on browser support; unsupported browsers fall back to single-tab behaviour.
- No background sync: queued changes sync when the app is open and online.
- Cached page shells can be stale until the next online visit.
