"use client";
import { createClient, createDjangoClient, createHttpTransport, ApiRequestError, type CohortApi, type Transport } from "@cohort/api-client";

export const USE_MOCK = process.env.NEXT_PUBLIC_API_MOCK === "true";

/**
 * Mock mode: the in-browser mock, loaded lazily so it is never part of a production bundle
 * built with NEXT_PUBLIC_API_MOCK=false. Otherwise: the Django API through its adapter.
 */
let mockPromise: Promise<Transport> | null = null;
function mockTransport(): Promise<Transport> {
  mockPromise ??= import("@cohort/api-client/mock").then(async (m) => {
    const { registerRunnersAsMockGrader } = await import("@/runners");
    registerRunnersAsMockGrader(m.registerMockGrader);
    return m.mockTransport;
  });
  return mockPromise;
}

export const api: CohortApi = USE_MOCK
  ? createClient(async (method, path, opts) => (await mockTransport())(method, path, opts))
  : createDjangoClient(createHttpTransport(process.env.NEXT_PUBLIC_API_BASE ?? ""));

/** Plain-English message for any API error (§19.4: never a raw code alone). */
export function errorMessage(e: unknown, fallback = "Something went wrong. Check your connection and try again."): string {
  if (e instanceof ApiRequestError) return e.message || fallback;
  if (typeof navigator !== "undefined" && !navigator.onLine) return "You're offline. Reconnect and try again.";
  return fallback;
}

export function errorCode(e: unknown): string | null {
  return e instanceof ApiRequestError ? e.code : null;
}

/** Error with the form field the server blamed (details.field), for inline messages. */
export interface FieldError {
  field?: string;
  code: string | null;
  message: string;
  details?: Record<string, unknown>;
}
export function fieldError(e: unknown): FieldError {
  return {
    field: e instanceof ApiRequestError ? (e.details?.field as string | undefined) : undefined,
    code: errorCode(e),
    message: errorMessage(e),
    details: e instanceof ApiRequestError ? e.details : undefined,
  };
}

/** Idempotency keys for money movement and exam submissions (§13.1). */
export function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const qk = {
  me: ["me"] as const,
  tracks: ["tracks"] as const,
  track: (slug: string) => ["track", slug] as const,
  outline: (levelId: string) => ["outline", levelId] as const,
  enrollments: ["enrollments"] as const,
  next: (id: string) => ["next", id] as const,
  unit: (id: string) => ["unit", id] as const,
  draft: (id: string) => ["draft", id] as const,
  submissions: (id: string) => ["submissions", id] as const,
  submission: (id: string) => ["submission", id] as const,
  runner: ["runner-health"] as const,
  projects: ["my-projects"] as const,
  access: ["access"] as const,
  plans: ["plans"] as const,
  payments: ["my-payments"] as const,
  exam: (id: string) => ["exam", id] as const,
  attempt: (id: string) => ["attempt", id] as const,
  item: (attemptId: string, n: number) => ["attempt-item", attemptId, n] as const,
  result: (attemptId: string) => ["attempt-result", attemptId] as const,
  readiness: (code: string) => ["readiness", code] as const,
  xp: ["xp"] as const,
  badges: ["badges"] as const,
  streak: ["streak"] as const,
  leaderboard: (cohortId: string) => ["leaderboard", cohortId] as const,
  certificates: ["certificates"] as const,
  threads: (moduleId: string) => ["threads", moduleId] as const,
  thread: (id: string) => ["thread", id] as const,
  notifications: ["notifications"] as const,
  notificationPrefs: ["notification-prefs"] as const,
};
