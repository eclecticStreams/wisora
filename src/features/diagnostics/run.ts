import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore";
import { getDb, isFirebaseConfigured } from "@/lib/firebase/client";
import type { CheckResult, CheckStatus } from "./report";

const code = (e: unknown) => (typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "");
const denied = (e: unknown) => code(e).includes("permission-denied");

/**
 * Live checks against the signed-in user's real Firebase project. The only data written is a temporary
 * note whose id starts with "selftest_"; every attempt is deleted again whether it worked or not.
 * Its main job is proving the security rules are actually deployed and enforced.
 */
export async function runSelfTest(uid: string): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  const add = (id: string, label: string, status: CheckStatus, detail: string) => out.push({ id, label, status, detail });
  const online = typeof navigator === "undefined" ? true : navigator.onLine;

  add("config", "Firebase is configured", isFirebaseConfigured ? "pass" : "fail", isFirebaseConfigured ? "The public Firebase settings are present." : "Missing NEXT_PUBLIC_FIREBASE_* values. See SETUP_GUIDE.md.");
  if (!isFirebaseConfigured) return out;

  try {
    if (typeof indexedDB === "undefined") throw new Error("not available");
    await new Promise<void>((res, rej) => { const r = indexedDB.open("wisora-selftest"); r.onsuccess = () => { r.result.close(); indexedDB.deleteDatabase("wisora-selftest"); res(); }; r.onerror = () => rej(r.error); });
    add("idb", "Browser storage (IndexedDB) works", "pass", "Needed for offline use.");
  } catch { add("idb", "Browser storage (IndexedDB) works", "fail", "Offline use will not work in this browser or mode (private windows often block it)."); }

  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    add("sw", "Offline page cache (service worker)", reg ? "pass" : "skip", reg ? "Registered." : "Not registered. This is normal when running the development server; it registers in the deployed (production) app.");
  } catch { add("sw", "Offline page cache (service worker)", "skip", "Could not check."); }

  try {
    const dbs = (indexedDB as unknown as { databases?: () => Promise<{ name?: string }[]> }).databases;
    if (!dbs) add("cache", "Data is cached on this device", "skip", "This browser cannot list its databases, so it could not be checked.");
    else { const list = await dbs.call(indexedDB); const has = list.some((d) => d.name?.startsWith("firestore/")); add("cache", "Data is cached on this device", has ? "pass" : "fail", has ? "Firestore's offline cache exists." : "No offline data cache found yet. Open a few screens while online, then run this again."); }
  } catch { add("cache", "Data is cached on this device", "skip", "Could not check."); }

  if (!online) { for (const [id, l] of [["profile", "You can read your own profile"], ["valid", "Valid data is accepted"], ["invalid", "Invalid data is rejected"], ["path", "Unknown paths are blocked"], ["other", "Other people's data is blocked"]] as const) add(id, l, "skip", "You are offline. These checks need a connection."); return out; }

  const db = getDb();
  try { const s = await getDoc(doc(db, "users", uid)); add("profile", "You can read your own profile", s.exists() ? "pass" : "fail", s.exists() ? "Allowed, as expected." : "Your profile document doesn't exist."); }
  catch (e) { add("profile", "You can read your own profile", "fail", `Blocked (${code(e) || "error"}). The rules may be deployed incorrectly.`); }

  const stamp = Date.now(), good = doc(db, "users", uid, "notes", `selftest_${stamp}`), bad = doc(db, "users", uid, "notes", `selftest_bad_${stamp}`), unknown = doc(db, "users", uid, "selftest_unknown", `x_${stamp}`);
  const note = (id: string, kind: string) => ({ id, ownerId: uid, kind, text: "Wisora self-test (safe to delete)", remindOn: null, done: false, createdAt: stamp, updatedAt: stamp });
  try {
    await setDoc(good, note(good.id, "note"));
    const back = await getDoc(good);
    await deleteDoc(good);
    add("valid", "Valid data is accepted", back.exists() ? "pass" : "fail", back.exists() ? "Created, read back and deleted a temporary note." : "Wrote the note but could not read it back.");
  } catch (e) { add("valid", "Valid data is accepted", "fail", `A correct note was refused (${code(e) || "error"}). The deployed rules don't match the app.`); await deleteDoc(good).catch(() => undefined); }

  for (const [id, label, ref, data, why] of [
    ["invalid", "Invalid data is rejected", bad, note(bad.id, "bogus"), "The rules accepted a note with an impossible type. Validation is NOT being enforced: deploy firestore.rules."],
    ["path", "Unknown paths are blocked", unknown, { a: 1 }, "The rules accepted a write to a path the app never uses. Default-deny is NOT in force: deploy firestore.rules."],
  ] as const) {
    try { await setDoc(ref, data); add(id, label, "fail", why); await deleteDoc(ref).catch(() => undefined); }
    catch (e) { add(id, label, denied(e) ? "pass" : "fail", denied(e) ? "Refused, as it should be." : `Failed for another reason (${code(e) || "error"}).`); }
  }

  try { await getDoc(doc(db, "users", `selftest-not-a-user-${stamp}`)); add("other", "Other people's data is blocked", "fail", "Reading another user's path was allowed. The rules are NOT protecting private data: deploy firestore.rules."); }
  catch (e) { add("other", "Other people's data is blocked", denied(e) ? "pass" : "fail", denied(e) ? "Refused, as it should be." : `Failed for another reason (${code(e) || "error"}).`); }
  return out;
}
