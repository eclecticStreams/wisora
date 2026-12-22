/* Wisora service worker v2: app shell for offline use.
 * - /_next/static/*  : cache-first (content-hashed, immutable)
 * - page navigations : network-first; each successful page is cached so previously visited
 *                      screens open offline; falls back to /offline.html for pages never visited
 * User data is NOT cached here: it lives in Firestore's own IndexedDB cache. Cross-origin
 * requests (Firebase, Google) and non-GET requests are never touched.
 * Pages are static shells with no user content, so caching them is safe on shared devices;
 * logout additionally reloads from the network. */
const VERSION = "wisora-shell-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll([OFFLINE_URL, "/logo-mark.png", "/manifest.webmanifest"])));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await fetch(req);
        if (res.ok && res.type === "basic" && !res.redirected) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match(OFFLINE_URL)) || Response.error();
      }
    })());
  }
});
