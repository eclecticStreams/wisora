/** Holds the browser's install event. Imported by the root layout's registrar so an early event isn't missed. */
export interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
export type InstallMode = "hidden" | "prompt" | "ios";

const KEY = "wisora:install-dismissed";
let event: InstallEvent | null = null;
let closed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); event = e as InstallEvent; emit(); });
  window.addEventListener("appinstalled", () => { event = null; closed = true; emit(); });
}

export const subscribeInstall = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function installMode(): InstallMode {
  if (closed || window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "hidden";
  try { if (localStorage.getItem(KEY)) return "hidden"; } catch { /* storage blocked: still offer */ }
  if (event) return "prompt";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "hidden";
}

export function dismissInstall() {
  closed = true;
  try { localStorage.setItem(KEY, "1"); } catch { /* lasts for this visit only */ }
  emit();
}

export async function promptInstall() {
  const e = event;
  if (!e) return;
  event = null; // the browser allows each event to be used once
  await e.prompt();
  if ((await e.userChoice).outcome === "dismissed") dismissInstall(); else emit();
}
