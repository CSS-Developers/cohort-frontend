import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const useMock = process.env.NEXT_PUBLIC_API_MOCK === "true";

// A production build with the in-browser mock would ship demo tools, demo codes and fake data.
// Demo deployments must say so on purpose (ALLOW_MOCK_BUILD=true).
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
// Lab terminals connect over WebSocket to the API host (§14.3).
const apiWs = api.replace(/^http/, "ws");
const jupyter = origin(process.env.NEXT_PUBLIC_JUPYTERLITE_URL);
// Signed links for certificate PDFs and other private files (§15.3), when hosted on another origin.
const storage = origin(process.env.NEXT_PUBLIC_STORAGE_ORIGIN);
// Error reports go straight to Sentry's ingest host, only when a DSN is set (src/lib/sentry.ts).
const sentry = origin(process.env.NEXT_PUBLIC_SENTRY_DSN);

/*
 * Content Security Policy (§15.3). What each exception is for:
 * - 'wasm-unsafe-eval' and 'unsafe-eval': Pyodide and sql.js (WebAssembly) and the JavaScript runner,
 *   which run learner code inside sandboxed Blob workers (§14.2). Workers inherit this policy.
 * - 'unsafe-inline' scripts: Next.js App Router inlines its page data and our theme script. Moving to
 *   per-request nonces (middleware) would remove it, at the cost of static pages; tracked for M14.
 * - blob: workers and frames: the in-browser runners and the sandboxed HTML preview (sandbox="allow-scripts").
 * - In development, Next's hot reload needs websockets.
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${[api, apiWs, storage, sentry].filter(Boolean).join(" ")}${isProd ? "" : " ws: http://localhost:*"}`,
  "worker-src 'self' blob:",
  `frame-src 'self' blob: ${jupyter}`.trim(),
  "manifest-src 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const config: NextConfig = {
  // Lets a production build run beside the dev server (NEXT_DIST_DIR=.next-prod) without clobbering it.
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
          // Camera for the proctored exam's webcam check (§4.5); full screen for the exam room.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), fullscreen=(self), payment=()" },
          { key: "X-Frame-Options", value: "DENY" },
          // HTTPS only (§15.3). Browsers ignore HSTS on plain-HTTP localhost, so only send it in production.
          ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
        ],
      },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default config;
