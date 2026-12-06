/*
 * Error reporting (Sentry). Off unless a DSN is set, so local runs and CI send nothing.
 * Browser: NEXT_PUBLIC_SENTRY_DSN (build time). Server: SENTRY_DSN (run time), else the public one.
 *
 * Privacy (§15.3): the SDK collects no user details, cookies, headers, query strings, request or
 * response bodies or local variables (dataCollection below), there is no session replay, and
 * beforeSend cuts query strings and fragments from every URL again before an event leaves, because
 * links carry reset tokens, payment references and invite codes. Tracing is off unless
 * SENTRY_TRACES_SAMPLE_RATE is set.
 */
import * as Sentry from "@sentry/nextjs";
import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

const stripUrl = (url: unknown) => (typeof url === "string" ? url.split(/[?#]/)[0] : url);

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    event.request.url = stripUrl(event.request.url) as string | undefined;
    delete event.request.query_string;
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
  }
  delete event.user;
  event.breadcrumbs = event.breadcrumbs?.map(scrubBreadcrumb);
  return event;
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  if (crumb.data) {
    for (const key of ["url", "from", "to"]) if (key in crumb.data) crumb.data[key] = stripUrl(crumb.data[key]);
  }
  // Console messages can echo learner code, answers or API bodies.
  if (crumb.category === "console") return { ...crumb, message: undefined, data: undefined };
  return crumb;
}

const rate = (value: string | undefined) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1) : 0;
};

export function initSentry(dsn: string, side: "browser" | "server") {
  const pub = side === "browser";
  Sentry.init({
    dsn,
    environment: (pub ? process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT : process.env.SENTRY_ENVIRONMENT ?? process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT) || "dev",
    release: (pub ? process.env.NEXT_PUBLIC_SENTRY_RELEASE : process.env.SENTRY_RELEASE ?? process.env.NEXT_PUBLIC_SENTRY_RELEASE) || undefined,
    // The SDK's defaults collect all of these; the learners' data stays here.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
    },
    tracesSampleRate: rate(pub ? process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE : process.env.SENTRY_TRACES_SAMPLE_RATE),
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
}
