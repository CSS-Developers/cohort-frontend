import type { ApiError } from "./types";

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export interface RequestOptions {
  body?: unknown;
  /** Multipart upload (ID checks, proctoring snapshots, official results). Sent instead of `body`. */
  form?: FormData;
  query?: Record<string, string | number | boolean | undefined>;
  idempotencyKey?: string;
  signal?: AbortSignal;
  /** Auth endpoints: a 401 means wrong credentials, so don't try to refresh first. */
  noRefresh?: boolean;
  /** Resolve with `{ status, data }` instead of the body (202-then-302 polling, 200-vs-201). */
  withStatus?: boolean;
  /** Extra request headers, e.g. `X-Setup-Token` during a staff member's first two-factor setup. */
  headers?: Record<string, string>;
}

export interface WithStatus<T> {
  status: number;
  data: T;
  /** Final URL after redirects (a signed download link, for example). */
  url: string;
}

export type Transport = <T>(method: Method, path: string, opts?: RequestOptions) => Promise<T>;

let accessToken: string | null = null;
export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function hasAccessToken() {
  return accessToken !== null;
}

/**
 * Django REST validation errors arrive as `details: { field: ["message"] }`. Screens read one
 * `details.field` and one message, so surface the first field and its first message.
 */
function normaliseError(status: number, body: ApiError | null, fallback: string): ApiRequestError {
  const err = body?.error;
  const details: Record<string, unknown> = { ...(err?.details ?? {}) };
  // Some endpoints answer an error status with their own body (CSV import row errors); keep it.
  if (!err && body) details.body = body;
  let message = err?.message ?? fallback;
  if (err?.code === "VALIDATION_ERROR") {
    const first = Object.entries(details).find(([, v]) => Array.isArray(v) && typeof v[0] === "string");
    if (first) {
      const [field, msgs] = first as [string, string[]];
      if (field !== "non_field_errors") details.field = field;
      message = msgs[0]!;
    }
  }
  return new ApiRequestError(status, err?.code ?? "HTTP_ERROR", message, details);
}

/**
 * Real transport for the Django API (§13.1): /api/v1, JSON, 15-minute access token in memory,
 * refresh token in an HttpOnly cookie, one error shape everywhere.
 *
 * Refresh tokens rotate and the server revokes every session if a spent token is replayed,
 * so only one refresh may run at a time: one promise per tab, and a Web Lock across tabs.
 */
export function createHttpTransport(baseUrl: string): Transport {
  const root = baseUrl.replace(/\/$/, "") + "/api/v1";
  let refreshing: Promise<boolean> | null = null;

  async function doRefresh(): Promise<boolean> {
    try {
      const res = await fetch(`${root}/auth/refresh`, { method: "POST", credentials: "include", headers: { Accept: "application/json" } });
      if (!res.ok) {
        accessToken = null;
        return false;
      }
      accessToken = ((await res.json()) as { access: string }).access;
      return true;
    } catch {
      return false;
    }
  }

  function refresh(): Promise<boolean> {
    if (!refreshing) {
      const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
      const run: Promise<boolean> = locks ? locks.request("cohort-auth-refresh", () => doRefresh()).then((v) => v) : doRefresh();
      refreshing = run.finally(() => {
        refreshing = null;
      });
    }
    return refreshing;
  }

  async function request<T>(method: Method, path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
    const url = new URL(root + path);
    Object.entries(opts.query ?? {}).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, String(v)));
    const headers: Record<string, string> = { Accept: "application/json", ...(opts.headers ?? {}) };
    if (opts.body !== undefined && !opts.form) headers["Content-Type"] = "application/json";
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;

    const res = await fetch(url, {
      method,
      headers,
      credentials: "include",
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: opts.signal,
    });

    if (res.status === 401 && !retried && !opts.noRefresh && (await refresh())) {
      return request<T>(method, path, opts, true);
    }
    const json = res.status === 204 ? undefined : ((await res.json().catch(() => null)) as unknown);
    if (!res.ok) throw normaliseError(res.status, json as ApiError | null, res.statusText);
    return (opts.withStatus ? { status: res.status, data: json, url: res.url } : json) as T;
  }

  return request;
}
