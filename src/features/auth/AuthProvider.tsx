"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { getFirebaseAuth, isFirebaseConfigured, wipeLocalData } from "@/lib/firebase/client";
import { createProfile, loadProfile, type UserProfile } from "./profile";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}
const Ctx = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [profileError, setProfileError] = useState<string | null>(null);

  const fetchProfile = useCallback(async (u: User) => {
    try {
      let p = await loadProfile(u.uid);
      if (!p) {
        let pending = "";
        try { pending = sessionStorage.getItem("wisora-pending-name") ?? ""; sessionStorage.removeItem("wisora-pending-name"); } catch { /* optional */ }
        await createProfile(u.uid, u.email, u.displayName || pending);
        p = await loadProfile(u.uid);
      }
      setProfile(p);
      setProfileError(null);
    } catch {
      setProfileError("We could not load your profile. Check your connection and try again.");
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(getFirebaseAuth(), async (u) => {
      setUser(u);
      if (u) await fetchProfile(u);
      else setProfile(null);
      setLoading(false);
    });
  }, [fetchProfile]);

  const value = useMemo<AuthState>(
    () => ({
      user, profile, loading, profileError,
      refreshProfile: async () => { if (user) await fetchProfile(user); },
      // Sign out, then remove this user's cached data from the device (shared-device privacy) and reload clean.
      logout: async () => { await signOut(getFirebaseAuth()); await wipeLocalData(); // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload on purpose, the app has no basePath
        window.location.assign("/login"); },
    }),
    [user, profile, loading, profileError, fetchProfile],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
