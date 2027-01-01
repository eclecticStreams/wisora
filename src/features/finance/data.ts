import { collection, deleteDoc, doc, onSnapshot, setDoc, writeBatch } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { clearDocPending, reportDocPending, runWrite } from "@/features/offline/sync";

export type Col = "accounts" | "transactions" | "budgets" | "savingsGoals" | "habits" | "habitLogs" | "lifeGoals" | "notes" | "obstacles" | "reviews" | "recurring" | "activities";
const NOUN: Record<Col, string> = { accounts: "account", transactions: "transaction", budgets: "budget", savingsGoals: "savings goal", habits: "habit", habitLogs: "habit entry", lifeGoals: "goal", notes: "note", obstacles: "answer", reviews: "review", recurring: "recurring item", activities: "activity" };

/** Live listener. Served from the device cache when offline; also reports documents still waiting to sync. */
export function subscribeCol<T>(uid: string, name: Col, onData: (rows: T[]) => void, onError: (e: Error) => void) {
  const key = `${uid}:${name}`;
  const unsub = onSnapshot(collection(getDb(), "users", uid, name), { includeMetadataChanges: true }, (snap) => {
    reportDocPending(key, snap.docs.filter((d) => d.metadata.hasPendingWrites).length);
    onData(snap.docs.map((d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id }) as T));
  }, onError);
  return () => { unsub(); clearDocPending(key); };
}

/**
 * Writes use a client-generated stable id, so retrying the same save overwrites the same document
 * instead of creating a duplicate (idempotent). They go through runWrite: instant when offline,
 * rejected writes surface as failed operations (see offline/sync.ts).
 */
export const saveRecord = (uid: string, name: Col, id: string, data: object) =>
  runWrite(`Save ${NOUN[name]}`, () => setDoc(doc(getDb(), "users", uid, name, id), data));
export const removeRecord = (uid: string, name: Col, id: string) =>
  runWrite(`Delete ${NOUN[name]}`, () => deleteDoc(doc(getDb(), "users", uid, name, id)));

/** Deletes several documents atomically (all or none), in chunks under Firestore's 500-write batch limit. */
export function removeMany(uid: string, label: string, items: { name: Col; id: string }[]) {
  return runWrite(label, async () => {
    for (let i = 0; i < items.length; i += 450) {
      const batch = writeBatch(getDb());
      for (const it of items.slice(i, i + 450)) batch.delete(doc(getDb(), "users", uid, it.name, it.id));
      await batch.commit();
    }
  });
}
/** Writes many documents in chunks. `chunk` stays small for transactions because each write's security rule looks up its account. */
export function saveMany(uid: string, name: Col, label: string, records: { id: string }[], chunk = 450) {
  return runWrite(label, async () => {
    for (let i = 0; i < records.length; i += chunk) {
      const batch = writeBatch(getDb());
      for (const r of records.slice(i, i + chunk)) batch.set(doc(getDb(), "users", uid, name, r.id), r);
      await batch.commit();
    }
  });
}
export const newId = () => crypto.randomUUID();
