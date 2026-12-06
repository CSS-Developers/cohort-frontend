import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const useMock = process.env.NEXT_PUBLIC_API_MOCK === "true";

// A production build with the mock would ship fake staff data and no sign-in.
if (isProd && useMock && process.env.ALLOW_MOCK_BUILD !== "true") {
  throw new Error("NEXT_PUBLIC_API_MOCK=true in a production build. Set it to false, or set ALLOW_MOCK_BUILD=true for a demo deployment.");
}

const origin = (url: string | undefined) => {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
};
const api = origin(process.env.NEXT_PUBLIC_API_BASE);
const storage = origin(process.env.NEXT_PUBLIC_STORAGE_ORIGIN);
// Error reports go straight to Sentry's ingest host, only when a DSN is set (src/lib/sentry.ts).
const sentry = origin(process.env.NEXT_PUBLIC_SENTRY_DSN);

/*
 * Content Security Policy (§15.3). Staff screens run no learner code, so no eval in production.
 * 'unsafe-inline' scripts: Next.js App Router inline page data (nonces would remove it; tracked for M14).
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // QR codes for two-factor setup arrive as data: URLs; evidence and snapshots as signed https links.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${[api, storage, sentry].filter(Boolean).join(" ")}${isProd ? "" : " ws: http://localhost:*"}`,
  "frame-src 'none'",
  "manifest-src 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@cohort/ui", "@cohort/api-client"],
  poweredByHeader: false,
  // Real-API builds replace the in-browser mock with an empty module, so its demo data and logic
  // aren't published as a static file (it would never be loaded, but anyone could fetch it).
  webpack(cfg) {
    if (!useMock) cfg.resolve.alias = { ...cfg.resolve.alias, "@cohort/api-client/mock": false };
    // Keep separate build caches for demo and real builds. Otherwise a demo build that follows a
    // real build reuses the empty stand-in for the mock, and every API call fails silently.
    if (cfg.cache && typeof cfg.cache === "object" && "version" in cfg.cache) {
      cfg.cache = { ...cfg.cache, version: `${cfg.cache.version ?? ""}|mock:${useMock}` };
    }
    return cfg;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
        ],
      },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default config;
