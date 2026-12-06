"use client";
/**
 * Offline reading (§21.3). The module page reads each lesson through the API client, with the
 * learner's token, and the service worker keeps those responses (network first). The worker itself
 * only pre-caches the lesson pages and their scripts: it has no access token, so asking the API
 * from the worker would only get a 401.
 */
export function cacheForOffline(urls: string[]) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready
    .then((reg) => reg.active?.postMessage({ type: "CACHE_URLS", urls }))
    .catch(() => {});
}

export function lessonUrls(unitIds: string[]): string[] {
  return unitIds.map((id) => `/units/${id}`);
}
