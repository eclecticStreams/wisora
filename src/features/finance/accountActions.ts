import { saveRecord } from "./data";
import type { Account } from "./types";

/** Archiving hides an account from new entries but keeps its history and balance intact. */
export const updateAccountArchived = (uid: string, a: Account, archived: boolean) =>
  saveRecord(uid, "accounts", a.id, { ...a, archived, updatedAt: Date.now() });
