const CACHE = "cohort-lessons-v1";
const LESSONS = ["/learn/software-engineering/web-foundations/how-the-web-works", "/learn/software-engineering/web-foundations/semantic-html", "/learn/software-engineering/web-foundations/first-checkpoint"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(LESSONS)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method === "GET" && new URL(request.url).pathname.startsWith("/learn/")) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(request, copy));
      return response;
    }).catch(() => caches.match(LESSONS[0]))));
  }
});
