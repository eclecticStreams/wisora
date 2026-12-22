import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { z } from "zod";
import { getDb } from "@/lib/firebase/client";
import { runWrite } from "@/features/offline/sync";
import { SUPPORTED_CURRENCIES } from "@/features/finance/money";

export const profileSchema = z.object({
  fullName: z.string().trim().min(1).max(80),
  currency: z.string().refine((c) => SUPPORTED_CURRENCIES.includes(c), "Unsupported currency"),
  timezone: z.string().min(1).max(64),
  focusAreas: z.array(z.enum(["money", "habits", "goals", "decisions"])).max(4),
  onboardingCompleted: z.boolean(),
  theme: z.enum(["system", "light", "dark"]),
  notificationPrefs: z.object({ habits: z.boolean(), budgets: z.boolean(), goals: z.boolean() }).optional(),
});
export type ProfileData = z.infer<typeof profileSchema>;
export interface UserProfile extends ProfileData {
  uid: string;
  email: string | null;
  subscriptionTier: "free";
  /** In-app notification categories. Missing = all on. */
  notificationPrefs?: { habits: boolean; budgets: boolean; goals: boolean };
  /** Set only during account deletion; rules then allow the owner to delete their records. */
  deleting?: boolean;
}

export const detectTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos";

export async function loadProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(getDb(), "users", uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

export async function createProfile(uid: string, email: string | null, fullName: string): Promise<void> {
  const data: UserProfile = {
    uid, email, fullName: fullName.trim() || "Friend", currency: "NGN", timezone: detectTimezone(),
    focusAreas: [], onboardingCompleted: false, theme: "system", subscriptionTier: "free",
  };
  await setDoc(doc(getDb(), "users", uid), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function updateProfile(uid: string, patch: Partial<ProfileData>): Promise<void> {
  const parsed = profileSchema.partial().parse(patch);
  await runWrite("Save profile", () => updateDoc(doc(getDb(), "users", uid), { ...parsed, updatedAt: serverTimestamp() }));
}
