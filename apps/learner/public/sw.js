/*
 * Cohort Learn service worker (§21.3).
 * - App shell and static chunks: cache first.
 * - Pages: network first, falling back to the cached copy, then /offline.
 * - Learning API reads (tracks, outlines, units): network first with cached fallback.
 * - CACHE_URLS message: pre-cache the current module's lesson pages (same origin only; the page
 *   itself reads the lessons from the API with the learner's token, and those reads are kept).
 * - CLEAR_USER_DATA message: on sign-out or when the session ends.
 * Exams and code submissions are never cached: they need a connection.
 */
const VERSION = "v6";
const SHELL = `shell-${VERSION}`;
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const DATA = `data-${VERSION}`;

// Kobi files used by the offline page and the header logo, so they render with no connection.
const PRECACHE = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/kobi/resting-128.webp", "/kobi/resting-256.webp", "/kobi/avatar-32.webp", "/kobi/avatar-64.webp"];

async function cachePageAssets(html) {
  const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1]);
  const statics = await caches.open(STATIC);
  await Promise.all(
    [...new Set(assets)].map(async (a) => {
      if (await statics.match(a)) return;
      try {
        const r = await fetch(a);
        if (r.ok) await statics.put(a, r);
      } catch (e) {
        /* skip */
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await shell.addAll(PRECACHE);
      // The offline page must also render offline: cache its scripts and styles.
      const offline = await shell.match("/offline");
      if (offline) await cachePageAssets(await offline.clone().text());
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL, STATIC, PAGES, DATA]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isLearningApi = (url) => /\/api\/v1\/(tracks|levels|units\/[^/]+$|me\/enrollments)/.test(url.pathname);
const neverCache = (url) => /\/api\/v1\/(attempts|exams|auth|payments|webhooks)/.test(url.pathname) || /\/(submit|run|draft)$/.test(url.pathname);

async function networkFirst(req, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = (await cache.match(req, { ignoreSearch: true })) || (await caches.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    if (fallbackUrl) {
      const fb = await caches.match(fallbackUrl);
      if (fb) return fb;
    }
    throw e;
  }
}

async function cacheFirst(req, cacheName) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(cacheName)).put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (neverCache(url)) return;
  if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req, STATIC));
    return;
  }
  if (url.origin === self.location.origin && (url.pathname.startsWith("/vendor/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/kobi/"))) {
    event.respondWith(cacheFirst(req, STATIC));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req, PAGES, "/offline"));
    return;
  }
  if (isLearningApi(url)) {
    event.respondWith(networkFirst(req, DATA));
  }
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  // Sign-out: drop cached pages and API responses, which belong to the learner who left.
  if (data.type === "CLEAR_USER_DATA") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(DATA)]));
    return;
  }
  if (data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      await Promise.all(
        data.urls.map(async (u) => {
          try {
            const url = new URL(u, self.location.origin);
            // Pages only: the worker has no access token, so API reads here would be 401s.
            if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
            const res = await fetch(url, { credentials: "same-origin" });
            if (!res.ok) return;
            // Cache the page and the script/style chunks it needs, so it can hydrate offline.
            const html = await res.clone().text();
            await pages.put(url, res);
            await cachePageAssets(html);
          } catch (e) {
            /* offline or blocked: skip */
          }
        }),
      );
    })(),
  );
});
