/**
 * Sync status + write tracking. No Firebase imports, so it is unit-testable.
 *
 * Why this exists: Firestore's persistent cache already stores writes on the device and replays
 * them in order when the connection returns, but `setDoc()` only resolves once the SERVER
 * acknowledges. Offline, that never happens, so a form awaiting it would hang. `runWrite`:
 *   - online + quick answer  -> resolves, or THROWS if the server rejects (form can show the error)
 *   - offline, or slow (> WRITE_WINDOW_MS) -> resolves immediately as "queued"; the outcome is
 *     tracked, and a later rejection becomes a visible failed operation the user can retry.
 */
export interface FailedOp { id: string; label: string; message: string; at: number; retry: () => Promise<void> }
export interface SyncState { online: boolean; inFlight: number; docPending: number; failures: FailedOp[]; lastSyncedAt: number | null }

export const WRITE_WINDOW_MS = 4000;
const INITIAL: SyncState = { online: true, inFlight: 0, docPending: 0, failures: [], lastSyncedAt: null };
let state: SyncState = INITIAL;
const listeners = new Set<() => void>();
const docPendingByKey = new Map<string, number>();

const emit = (patch: Partial<SyncState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const subscribeSync = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getSyncState = (): SyncState => state;
export const getServerSyncState = (): SyncState => INITIAL;
export const isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine);
/** Writes the device still holds for the server: the larger of this session's in-flight writes and documents flagged pending by Firestore (which survives an app restart). */
export const pendingCount = (s: SyncState) => Math.max(s.inFlight, s.docPending);

export function startConnectivityTracking(): () => void {
  if (typeof window === "undefined") return () => {};
  const up = () => emit({ online: true }), down = () => emit({ online: false });
  emit({ online: navigator.onLine });
  window.addEventListener("online", up); window.addEventListener("offline", down);
  return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
}

/** Called from snapshot listeners with how many documents in a collection still have unsent local writes. */
export function reportDocPending(key: string, n: number) {
  if (n === 0) docPendingByKey.delete(key); else docPendingByKey.set(key, n);
  let sum = 0; docPendingByKey.forEach((v) => (sum += v));
  if (sum !== state.docPending) emit({ docPending: sum });
}
export function clearDocPending(key: string) { reportDocPending(key, 0); }

export function describeError(e: unknown): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  if (code.includes("permission-denied")) return "The server did not accept this change. It may break a rule, such as using an archived account.";
  if (code.includes("unavailable") || code.includes("network")) return "The server could not be reached.";
  if (code.includes("not-found")) return "A record this change depends on no longer exists.";
  return "The change could not be saved.";
}

export async function runWrite(label: string, fn: () => Promise<void>): Promise<void> {
  emit({ inFlight: state.inFlight + 1 });
  let late = false;
  const settled = Promise.resolve().then(fn).then(() => ({ ok: true as const }), (e: unknown) => ({ ok: false as const, e }));
  void settled.then((r) => {
    const patch: Partial<SyncState> = { inFlight: Math.max(0, state.inFlight - 1) };
    if (r.ok) patch.lastSyncedAt = Date.now();
    else if (late) patch.failures = [...state.failures, { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, label, message: describeError(r.e), at: Date.now(), retry: () => runWrite(label, fn) }];
    emit(patch);
  });
  if (!isOnline()) { late = true; return; }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const first = await Promise.race([settled, new Promise<null>((res) => { timer = setTimeout(() => res(null), WRITE_WINDOW_MS); })]);
  clearTimeout(timer);
  if (first === null) { late = true; return; }
  if (!first.ok) throw first.e;
}

export const dismissFailure = (id: string) => emit({ failures: state.failures.filter((f) => f.id !== id) });
export async function retryFailure(id: string): Promise<void> {
  const f = state.failures.find((x) => x.id === id);
  if (!f) return;
  dismissFailure(id);
  try { await f.retry(); }
  catch (e) { emit({ failures: [...state.failures, { ...f, id: `${Date.now()}-r`, message: describeError(e), at: Date.now() }] }); }
}
export function resetSyncForTests() { state = INITIAL; docPendingByKey.clear(); listeners.clear(); }
