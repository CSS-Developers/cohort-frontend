// Browser error reporting (Sentry), only when NEXT_PUBLIC_SENTRY_DSN is set at build time.
// Loaded in its own chunk after the page starts, so it adds nothing to first-load JavaScript (§15.1).
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) void import("./lib/sentry").then(({ initSentry }) => initSentry(dsn, "browser"));
