import type { paths } from "./api/schema";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
const ACCESS_TOKEN_KEY = "cohort_access_token";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function isApiConfigured(unitId?: string): boolean {
  return Boolean(API_BASE_URL && unitId);
}

export function isApiBaseConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function storeAccessToken(token: string): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) throw new ApiError("The local API is not configured.", 0);

  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const body = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiError(
      body?.error?.message ?? `The API request failed with status ${response.status}.`,
      response.status,
      body?.error?.code,
    );
  }
  return body as T;
}

export type PracticeUnit = {
  id: string;
  title: string;
  instructions?: string;
  type: string;
  starter_code?: Record<string, string>;
};

export type JobAccepted = paths["/api/v1/units/{id}/run"]["post"]["responses"][202]["content"]["application/json"];
type Draft = paths["/api/v1/units/{id}/draft"]["get"]["responses"][200]["content"]["application/json"];
type LoginInput = paths["/api/v1/auth/login"]["post"]["requestBody"]["content"]["application/json"];
type CodeInput = paths["/api/v1/units/{id}/run"]["post"]["requestBody"]["content"]["application/json"];
export type RunResult = {
  status: "pending" | "completed" | "failed";
  results?: Array<{ name?: string; passed: boolean; message?: string; stdout?: string; stderr?: string }>;
  error?: string;
};
export type SubmitResult = RunResult & {
  passed?: boolean;
  passed_count?: number;
  total?: number;
};

export const learnerApi = {
  login(identifier: string, password: string) {
    return request<{ access: string; token_type: string; expires_in: number }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password } satisfies LoginInput),
    });
  },
  getUnit(unitId: string) {
    return request<PracticeUnit>(`/units/${unitId}`);
  },
  getDraft(unitId: string, language: string) {
    return request<Draft>(`/units/${unitId}/draft?language=${encodeURIComponent(language)}`);
  },
  saveDraft(unitId: string, language: string, code: string) {
    return request<Draft>(`/units/${unitId}/draft`, {
      method: "PUT",
      body: JSON.stringify({ language, code } satisfies CodeInput),
    });
  },
  run(unitId: string, language: string, code: string) {
    return request<JobAccepted>(`/units/${unitId}/run`, {
      method: "POST",
      body: JSON.stringify({ language, code } satisfies CodeInput),
    });
  },
  submit(unitId: string, language: string, code: string) {
    return request<JobAccepted>(`/units/${unitId}/submit`, {
      method: "POST",
      body: JSON.stringify({ language, code } satisfies CodeInput),
    });
  },
  getRunResult(taskId: string) {
    return request<RunResult>(`/run-results/${taskId}`);
  },
  getSubmitResult(taskId: string) {
    return request<SubmitResult>(`/submit-results/${taskId}`);
  },
};

export async function pollJob<T extends RunResult>(
  getResult: () => Promise<T>,
  timeoutMs = 30_000,
): Promise<T> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const result = await getResult();
    if (result.status !== "pending") return result;
    await new Promise(resolve => window.setTimeout(resolve, 750));
  }
  throw new ApiError("The code runner did not finish within 30 seconds.", 408);
}
