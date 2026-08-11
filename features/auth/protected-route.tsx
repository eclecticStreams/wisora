"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-context";
export function ProtectedRoute({ children }: Readonly<{ children: React.ReactNode }>) { const { user, loading } = useAuth(); const router = useRouter(); useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]); if (loading) return <div className="state-page" role="status">Loading your PersonalOS…</div>; return user ? children : <div className="state-page">Redirecting to sign in…</div>; }
