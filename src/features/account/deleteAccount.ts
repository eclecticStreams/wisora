import { EmailAuthProvider, GoogleAuthProvider, deleteUser, reauthenticateWithCredential, reauthenticateWithPopup, type User } from "firebase/auth";
import { collection, deleteDoc, doc, getDocs, updateDoc, waitForPendingWrites, writeBatch } from "firebase/firestore";
import { getDb, wipeLocalData } from "@/lib/firebase/client";

const COLLECTIONS = ["transactions", "habitLogs", "habits", "budgets", "savingsGoals", "lifeGoals", "notes", "obstacles", "reviews", "recurring", "activities", "accounts"] as const;

/**
 * Permanently deletes the signed-in user's records and sign-in account. Requires a connection and a
 * fresh sign-in. Order: re-authenticate -> flush pending writes -> mark profile `deleting` (rules then
 * permit deletes) -> delete every record in atomic chunks -> delete profile -> delete the auth user.
 * Every step is awaited against the server, never queued. If it fails part-way the flag is cleared
 * and the user can safely run it again (it is idempotent).
 */
export async function deleteAccountEverything(user: User, password?: string): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw Object.assign(new Error("offline"), { code: "auth/network-request-failed" });
  if (user.providerData.some((p) => p.providerId === "password")) {
    if (!user.email || !password) throw Object.assign(new Error("password"), { code: "auth/invalid-credential" });
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } else await reauthenticateWithPopup(user, new GoogleAuthProvider());

  const db = getDb();
  const uid = user.uid;
  await waitForPendingWrites(db);
  const profileRef = doc(db, "users", uid);
  await updateDoc(profileRef, { deleting: true });
  try {
    for (const name of COLLECTIONS) {
      const snap = await getDocs(collection(db, "users", uid, name));
      for (let i = 0; i < snap.docs.length; i += 450) {
        const batch = writeBatch(db);
        snap.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    await deleteDoc(profileRef);
  } catch (e) {
    await updateDoc(profileRef, { deleting: false }).catch(() => undefined);
    throw e;
  }
  await deleteUser(user);
  await wipeLocalData();
}
