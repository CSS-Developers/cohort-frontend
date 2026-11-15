const TELEMETRY_URL = process.env.NEXT_PUBLIC_TELEMETRY_URL;

export type ErrorContext = {
  scope: string;
  digest?: string;
  path?: string;
};

export type TelemetryPayload = {
  kind: "error" | "web-vital";
  at: string;
  reference?: string;
  scope?: string;
  digest?: string;
  path?: string;
  message?: string;
  metric?: string;
  value?: number;
  rating?: string;
};

/**
 * Short, human-quotable id. Not a database key: it exists so a learner can say
 * "I saw ER-4F2A" and support can find the matching console entry.
 */
export function errorReference(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const noise = Math.random().toString(36).toUpperCase().slice(2, 4);
  return `ER-${stamp}${noise}`;
}

function send(payload: TelemetryPayload): void {
  if (typeof window === "undefined") return;
  if (!TELEMETRY_URL) {
    // No collector is configured for this deployment. Keeping the payload in
    // the console is honest: nothing is silently shipped to a third party.
    if (process.env.NODE_ENV !== "production") {
      console.info("[cohort:telemetry]", payload);
    }
    return;
  }
  try {
    const body = JSON.stringify(payload);
    if ("sendBeacon" in navigator) {
      navigator.sendBeacon(TELEMETRY_URL, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(TELEMETRY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Telemetry must never break the page it is describing.
  }
}

export function reportError(error: unknown, context: ErrorContext): string {
  const reference = errorReference();
  const message = error instanceof Error ? error.message : String(error);
  if (typeof console !== "undefined") console.error(`[cohort:${reference}]`, error);
  send({
    kind: "error",
    at: new Date().toISOString(),
    reference,
    scope: context.scope,
    digest: context.digest,
    path: context.path ?? (typeof window !== "undefined" ? window.location.pathname : undefined),
    message,
  });
  return reference;
}

export function reportWebVital(metric: {
  id?: string;
  name: string;
  value: number;
  rating?: string;
}): void {
  send({
    kind: "web-vital",
    at: new Date().toISOString(),
    metric: metric.name,
    value: metric.value,
    rating: metric.rating,
  });
}

export const telemetryConfigured = Boolean(TELEMETRY_URL);
