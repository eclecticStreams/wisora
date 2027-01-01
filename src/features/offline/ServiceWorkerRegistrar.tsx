"use client";
import "@/features/pwa/install";
import { useEffect } from "react";

/** Registers the app-shell service worker in production only. It never caches API or Firestore traffic. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => { /* app works without it */ });
  }, []);
  return null;
}
