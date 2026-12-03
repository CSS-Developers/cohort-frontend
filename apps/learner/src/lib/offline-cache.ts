"use client";
/** Asks the service worker to cache the current module's lessons for offline reading (§21.3). */
export function cacheForOffline(urls: string[]) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready
    .then((reg) => reg.active?.postMessage({ type: "CACHE_URLS", urls }))
    .catch(() => {});
}

export function lessonUrls(unitIds: string[]): string[] {
  const apiBase = process.env.NEXT_PUBLIC_API_MOCK === "true" ? null : (process.env.NEXT_PUBLIC_API_BASE ?? "");
  return unitIds.flatMap((id) => [`/units/${id}`, ...(apiBase !== null ? [`${apiBase}/api/v1/units/${id}`] : [])]);
}
