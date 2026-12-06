// Server-side error reporting (Sentry), loaded only when a DSN is set. See lib/sentry.ts.
import type { Instrumentation } from "next";

const dsn = () => process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

export async function register() {
  const key = dsn();
  if (!key) return;
  const { initSentry } = await import("./lib/sentry");
  initSentry(key, "server");
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!dsn()) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
