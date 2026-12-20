import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dismissFailure, getSyncState, pendingCount, reportDocPending, resetSyncForTests, retryFailure, runWrite, WRITE_WINDOW_MS } from "@/features/offline/sync";

const setOnline = (v: boolean) => vi.stubGlobal("navigator", { onLine: v });
const deferred = <T = void>() => { let resolve!: (v: T) => void, reject!: (e: unknown) => void; const promise = new Promise<T>((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { resetSyncForTests(); vi.useFakeTimers(); setOnline(true); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("runWrite", () => {
  it("online: resolves after the server acknowledges and clears pending", async () => {
    await runWrite("Save", async () => {});
    expect(getSyncState().inFlight).toBe(0);
    expect(getSyncState().lastSyncedAt).not.toBeNull();
  });
  it("online: a server rejection is thrown to the caller and not logged as a failed op", async () => {
    const err = Object.assign(new Error("no"), { code: "permission-denied" });
    await expect(runWrite("Save", () => Promise.reject(err))).rejects.toBe(err);
    await flush();
    expect(getSyncState().failures).toHaveLength(0);
    expect(pendingCount(getSyncState())).toBe(0);
  });
  it("offline: returns immediately as queued and stays pending until the server answers", async () => {
    setOnline(false);
    const d = deferred();
    await runWrite("Save transaction", () => d.promise); // must not hang
    expect(pendingCount(getSyncState())).toBe(1);
    d.resolve(); await flush();
    expect(pendingCount(getSyncState())).toBe(0);
    expect(getSyncState().failures).toHaveLength(0);
  });
  it("offline: a later rejection becomes a visible failed operation that can be retried", async () => {
    setOnline(false);
    const d = deferred(); let calls = 0;
    await runWrite("Save budget", () => { calls++; return calls === 1 ? d.promise : Promise.resolve(); });
    d.reject(Object.assign(new Error("x"), { code: "permission-denied" })); await flush();
    const [f] = getSyncState().failures;
    expect(f).toMatchObject({ label: "Save budget" });
    expect(f!.message).toMatch(/did not accept/);
    setOnline(true);
    await retryFailure(f!.id);
    expect(calls).toBe(2);
    expect(getSyncState().failures).toHaveLength(0);
  });
  it("online but slow: resolves as queued after the window, then tracks the outcome", async () => {
    const d = deferred();
    const p = runWrite("Save", () => d.promise);
    await vi.advanceTimersByTimeAsync(WRITE_WINDOW_MS + 1);
    await p; // resolved without the server answering
    expect(pendingCount(getSyncState())).toBe(1);
    d.reject(Object.assign(new Error("x"), { code: "unavailable" })); await flush();
    expect(getSyncState().failures[0]!.message).toMatch(/could not be reached/);
  });
  it("a synchronous throw inside the write is handled, not left pending", async () => {
    await expect(runWrite("Save", () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(getSyncState().inFlight).toBe(0);
  });
  it("failures can be dismissed", async () => {
    setOnline(false);
    await runWrite("Save", () => Promise.reject(new Error("x"))); await flush();
    dismissFailure(getSyncState().failures[0]!.id);
    expect(getSyncState().failures).toHaveLength(0);
  });
});

describe("document-level pending (survives restarts)", () => {
  it("sums pending documents across collections and takes the larger count", () => {
    reportDocPending("u:transactions", 2); reportDocPending("u:accounts", 1);
    expect(getSyncState().docPending).toBe(3);
    expect(pendingCount(getSyncState())).toBe(3);
    reportDocPending("u:transactions", 0);
    expect(getSyncState().docPending).toBe(1);
  });
});
