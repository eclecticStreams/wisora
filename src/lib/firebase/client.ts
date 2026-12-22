import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { clearIndexedDbPersistence, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, terminate, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** True only when the required public Firebase values are present. Never assume a connection. */
export const isFirebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

export const googleSignInEnabled = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_SIGNIN === "true";

function app(): FirebaseApp {
  if (!isFirebaseConfigured) throw new Error("Firebase is not configured. See .env.example and README.md.");
  return getApps().length ? getApp() : initializeApp(config);
}
export const getFirebaseAuth = (): Auth => getAuth(app());
let db: Firestore | undefined;
/**
 * Firestore with an on-device (IndexedDB) cache shared across tabs: reads work offline and writes are
 * queued and replayed in order on reconnect. If it was already initialised (hot reload) or IndexedDB
 * is unavailable, falls back to the default instance.
 */
export function getDb(): Firestore {
  if (db) return db;
  const a = app();
  try { db = initializeFirestore(a, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch { db = getFirestore(a); }
  return db;
}

/** Removes the cached copy of the user's data from this device (used on logout). Best effort. */
export async function wipeLocalData(): Promise<void> {
  if (!db) return;
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch { /* cache may be in use or unavailable */ }
  db = undefined;
}
