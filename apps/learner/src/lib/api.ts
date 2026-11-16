const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
const ACCESS_TOKEN_KEY = "cohort_access_token";

export type ApiErrorDetails = Record<string, unknown>;

export class ApiError extends Error {
  status: number;
  code?: string;
  details: ApiErrorDetails;

  constructor(message: string, status: number, code?: string, details?: ApiErrorDetails) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details ?? {};
  }
}

export function apiErrorDetail(error: unknown, key: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const value = error.details?.[key];
  return typeof value === "string" ? value : undefined;
}

export function isApiConfigured(unitId?: string): boolean {
  return Boolean(API_BASE_URL && unitId);
}

export function isApiBaseConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

export function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  return request<T>(path, init);
}

export async function apiDownload(path: string, retryOn401 = true): Promise<Blob> {
  if (!API_BASE_URL) throw new ApiError("The local API is not configured.", 0);

  const headers = new Headers();
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers, credentials: "include" });
  } catch {
    throw new ApiError("The API is unreachable. Check your connection and try again.", 0, "NETWORK_ERROR");
  }

  if (response.status === 401 && retryOn401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return apiDownload(path, false);
    clearAccessToken();
    if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as
      | { error?: { code?: string; message?: string; details?: ApiErrorDetails } }
      | undefined;
    throw new ApiError(
      body?.error?.message ?? "The file could not be downloaded.",
      response.status,
      body?.error?.code,
      body?.error?.details,
    );
  }

  return response.blob();
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function storeAccessToken(token: string): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

export const SESSION_EXPIRED_EVENT = "cohort:session-expired";

let refreshInFlight: Promise<boolean> | null = null;

async function readBody(response: Response): Promise<unknown> {
  return response.json().catch(() => undefined);
}

export async function refreshAccessToken(): Promise<boolean> {
  if (!API_BASE_URL) return false;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      const body = (await readBody(response)) as { access?: string } | undefined;
      if (!response.ok || !body?.access) return false;
      storeAccessToken(body.access);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function request<T>(path: string, init: RequestInit = {}, retryOn401 = true): Promise<T> {
  if (!API_BASE_URL) throw new ApiError("The local API is not configured.", 0);

  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError("The API is unreachable. Check your connection and try again.", 0, "NETWORK_ERROR");
  }

  if (response.status === 401 && retryOn401 && !path.startsWith("/auth/login") && !path.startsWith("/auth/refresh")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return request<T>(path, init, false);
    clearAccessToken();
    if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  const body = await readBody(response);
  if (!response.ok) {
    const envelope = (body as { error?: { message?: string; code?: string; details?: ApiErrorDetails } } | undefined)
      ?.error;
    throw new ApiError(
      envelope?.message ?? `The API request failed with status ${response.status}.`,
      response.status,
      envelope?.code,
      envelope?.details,
    );
  }
  return body as T;
}

export type PracticeUnit = {
  id: string;
  unit_version_id: string;
  title: string;
  instructions?: string;
  type: string;
  version?: number;
  starter_code?: Record<string, string>;
};

export type JobAccepted = { job_id: string; status: string };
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

export type LearnerRole = { role: string; scope: Record<string, unknown> };

export type Learner = {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  timezone: string;
  status: string;
  email_verified: boolean;
  phone_verified: boolean;
  two_factor_enabled: boolean;
  roles: LearnerRole[];
};

export type NotificationChannel = "in_app" | "email" | "whatsapp" | "sms" | "push";

export type NotificationItem = {
  id: string;
  type: string;
  channel: NotificationChannel | string;
  template?: string;
  status: "queued" | "sent" | "delivered" | "failed" | "suppressed" | string;
  sent_at?: string | null;
  read_at: string | null;
  unread?: boolean;
  created_at: string;
  payload?: Record<string, unknown>;
};

export type NotificationPage = {
  next: string | null;
  previous: string | null;
  results: NotificationItem[];
};

export type NotificationChannelFlags = {
  in_app?: boolean;
  email?: boolean;
  whatsapp?: boolean;
  sms?: boolean;
  push?: boolean;
};

export type NotificationPreferences = {
  channels: NotificationChannelFlags;
  quiet_start: string;
  quiet_end: string;
};

export type LoginResult =
  | { access: string; token_type: string; expires_in: number }
  | { mfa_required: true; mfa_token: string };

export const authApi = {
  login(identifier: string, password: string) {
    return request<LoginResult>(
      "/auth/login",
      { method: "POST", body: JSON.stringify({ identifier, password }) },
      false,
    );
  },
  loginTwoFactor(mfaToken: string, code: string) {
    return request<{ access: string; token_type: string; expires_in: number }>(
      "/auth/login/2fa",
      { method: "POST", body: JSON.stringify({ mfa_token: mfaToken, code }) },
      false,
    );
  },
  refresh() {
    return refreshAccessToken();
  },
  async logout() {
    try {
      await request<undefined>("/auth/logout", { method: "POST" }, false);
    } finally {
      clearAccessToken();
    }
  },
  me() {
    return request<Learner>("/auth/me");
  },
  updateMe(input: { name?: string; timezone?: string }) {
    return request<Learner>("/auth/me", { method: "PATCH", body: JSON.stringify(input) });
  },
  changePassword(oldPassword: string, newPassword: string) {
    return request<undefined>("/auth/password/change", {
      method: "POST",
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    });
  },
  sendOtp(identifier: string, purpose: "verify_email" | "verify_phone" | "password_reset" | "login_otp") {
    return request<undefined>("/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({ identifier, purpose }),
    });
  },
  verifyOtp(
    identifier: string,
    code: string,
    purpose: "verify_email" | "verify_phone" | "password_reset" | "login_otp",
  ) {
    return request<void>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ identifier, code, purpose }),
    });
  },
  signup(input: { email?: string; phone?: string; password: string }) {
    return request<{ id: string; email: string; phone: string | null; status: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  requestPasswordReset(identifier: string) {
    return request<undefined>("/auth/password/reset/request", {
      method: "POST",
      body: JSON.stringify({ identifier }),
    });
  },
  confirmPasswordReset(identifier: string, code: string, newPassword: string) {
    return request<undefined>("/auth/password/reset/confirm", {
      method: "POST",
      body: JSON.stringify({ identifier, code, new_password: newPassword }),
    });
  },
  setupTwoFactor(setupToken?: string) {
    return request<{ uri: string; qr: string }>("/auth/2fa/setup", {
      method: "POST",
      headers: setupToken ? { "X-Setup-Token": setupToken } : undefined,
    });
  },
  confirmTwoFactor(code: string, setupToken?: string) {
    return request<{ backup_codes: string[] }>("/auth/2fa/confirm", {
      method: "POST",
      headers: setupToken ? { "X-Setup-Token": setupToken } : undefined,
      body: JSON.stringify({ code }),
    });
  },
  disableTwoFactor(password: string, code: string) {
    return request<undefined>("/auth/2fa/disable", {
      method: "POST",
      body: JSON.stringify({ password, code }),
    });
  },
};

export const notificationApi = {
  list(options: { limit?: number; unread?: boolean } = {}) {
    const params = new URLSearchParams({ limit: String(options.limit ?? 20) });
    if (options.unread) params.set("unread", "true");
    return request<NotificationPage>(`/me/notifications?${params.toString()}`);
  },
  markRead(id: string) {
    return request<NotificationItem>(`/me/notifications/${id}/read`, { method: "POST" });
  },
  markAllRead() {
    return request<undefined>("/me/notifications/read-all", { method: "POST" });
  },
  getPreferences() {
    return request<NotificationPreferences>("/me/notification-preferences");
  },
  savePreferences(input: Partial<NotificationPreferences>) {
    return request<NotificationPreferences>("/me/notification-preferences", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },
};

export const learnerApi = {
  getUnit(unitId: string) {
    return request<PracticeUnit>(`/units/${unitId}`);
  },
  getDraft(unitId: string, language: string) {
    return request<{ language: string; code: string }>(`/units/${unitId}/draft?language=${encodeURIComponent(language)}`);
  },
  saveDraft(unitId: string, language: string, code: string) {
    return request<{ language: string; code: string }>(`/units/${unitId}/draft`, {
      method: "PUT",
      body: JSON.stringify({ language, code }),
    });
  },
  run(unitId: string, language: string, code: string) {
    return request<JobAccepted>(`/units/${unitId}/run`, {
      method: "POST",
      body: JSON.stringify({ language, code }),
    });
  },
  submit(unitId: string, language: string, code: string) {
    return request<JobAccepted>(`/units/${unitId}/submit`, {
      method: "POST",
      body: JSON.stringify({ language, code }),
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

export type ExamSummary = {
  id: string;
  exam_code: string;
  kind: "quiz" | "mock" | "certification";
  length: number;
  time_limit: number;
  pass_mark: string | number;
  max_attempts: number;
  cooldown_hours: number;
  allow_flagging: boolean;
  proctored: boolean;
};

export type ExamPage = { next: string | null; previous: string | null; results: ExamSummary[] };

export type NavigatorEntry = { n: number; answered: boolean; flagged: boolean };

export type AttemptState = {
  id: string;
  blueprint_id: string;
  exam_code: string;
  kind: string;
  status: string;
  total_items: number;
  remaining_seconds: number;
  allow_flagging: boolean;
  navigator: NavigatorEntry[];
};

export type AttemptItem = {
  n: number;
  total: number;
  type: "single" | "multi" | "ordering" | "fill" | "code" | "performance" | "scenario";
  scenario: string;
  stem: string;
  options: Array<{ id: string; text: string }>;
  response: Record<string, unknown> | null;
  flagged: boolean;
  remaining_seconds: number;
};

export type AttemptReviewItem = {
  n: number;
  stem: string;
  your_response: unknown;
  correct: boolean | null;
  correct_answer: unknown;
  explanation: string;
};

export type AttemptResult = {
  status: string;
  released: boolean;
  message?: string;
  submitted_at?: string | null;
  score?: string | number | null;
  passed?: boolean | null;
  domain_scores?: Record<string, { earned?: number; total?: number; percent: number }> | null;
  review?: AttemptReviewItem[] | null;
};

export type ExamAttemptDetail = { attempt: AttemptState; result: AttemptResult | null };

export type ReadinessRequirement = {
  key: string;
  description: string;
  met: boolean;
  current: unknown;
  target: unknown;
  days_apart?: number;
};

export type ExamReadiness = {
  exam_code: string;
  gate_status: "ready" | "locked";
  requirements: ReadinessRequirement[];
  domain_mastery: Record<string, { percent: number; questions: number }>;
  practise_next: Array<{ objective: string; percent: number; questions: number }>;
  mock_history: Array<{ attempt_id: string; submitted_at: string; score: number }>;
};

export type IdentityCheck = {
  id: string;
  status: string;
  reason: string;
  created_at: string;
  reviewed_at: string | null;
};

export type OfficialResult = {
  id: string;
  exam_code: string;
  passed: boolean;
  score: string | number | null;
  status: string;
  reason: string;
  created_at: string;
};

export type OfficialResultPage = {
  next: string | null;
  previous: string | null;
  results: OfficialResult[];
};

export type LabSessionState = {
  id: string;
  lab_id: string;
  status: "pending" | "running" | "stopped" | "failed";
  expires_at: string | null;
  queue_position: number | null;
  terminal_token?: string;
};

export type LabSessionStart = {
  session_id: string;
  status: "pending" | "running" | "stopped" | "failed";
  terminal_token?: string;
};

export type LabCheckResult = {
  passed: boolean;
  message?: string;
  details?: unknown;
};

export type ProjectRepositoryCheck = {
  id: string;
  payload?: Record<string, unknown>;
  status: string;
  error_code: string;
  commit_sha: string;
  readme_path: string;
  checked_at: string | null;
  created_at: string;
};

export type ProjectReview = {
  id: string;
  submission_id: string;
  outcome: "approved" | "changes_requested";
  feedback: string;
  rubric_scores?: Record<string, number>;
  is_second_review?: boolean;
  updated_at?: string;
};

export type ProjectSubmission = {
  id: string;
  enrollment_id: string;
  unit_id: string;
  repo_url: string;
  live_url: string;
  writeup: string;
  attempt: number;
  status: "submitted" | "in_review" | "changes_requested" | "approved";
  unit_version_id: string | null;
  validation_status: "legacy" | "pending" | "failed" | "accepted";
  repository_commit: string;
  repository_checked_at: string | null;
  repository_checks: ProjectRepositoryCheck[];
  created_at: string;
  second_review_required: boolean | null;
  disagreement: boolean;
  reviews: ProjectReview[];
  approval_id: string | null;
};

export type ProjectPage = {
  next: string | null;
  previous: string | null;
  results: ProjectSubmission[];
};

export const projectApi = {
  list() {
    return request<ProjectPage>("/me/projects?limit=100");
  },
  submit(
    unitId: string,
    input: {
      enrollment_id: string;
      unit_version_id?: string;
      repo_url: string;
      live_url?: string;
      writeup?: string;
      video?: File | null;
    },
    idempotencyKey: string,
  ) {
    if (input.video) {
      const body = new FormData();
      body.append("enrollment_id", input.enrollment_id);
      if (input.unit_version_id) body.append("unit_version_id", input.unit_version_id);
      body.append("repo_url", input.repo_url);
      if (input.live_url) body.append("live_url", input.live_url);
      if (input.writeup) body.append("writeup", input.writeup);
      body.append("video", input.video);
      return request<ProjectSubmission>(`/units/${unitId}/projects`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body,
      });
    }
    return request<ProjectSubmission>(`/units/${unitId}/projects`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({
        enrollment_id: input.enrollment_id,
        unit_version_id: input.unit_version_id,
        repo_url: input.repo_url,
        live_url: input.live_url ?? "",
        writeup: input.writeup ?? "",
      }),
    });
  },
};

export const labApi = {
  start(
    unitId: string,
    body: { enrollment_id: string; unit_version_id: string; lab_type: "terminal" | "sql" },
  ) {
    return request<LabSessionStart>(`/labs/${unitId}/sessions`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  get(sessionId: string) {
    return request<LabSessionState>(`/labs/sessions/${sessionId}`);
  },
  end(sessionId: string) {
    return request<void>(`/labs/sessions/${sessionId}`, { method: "DELETE" });
  },
  check(sessionId: string) {
    return request<LabCheckResult>(`/labs/sessions/${sessionId}/check`, { method: "POST" });
  },
};

export const examApi = {
  list() {
    return request<ExamPage>("/exams?limit=100");
  },
  start(blueprintId: string) {
    return request<AttemptState>(`/exams/${blueprintId}/attempts`, { method: "POST" });
  },
  getAttempt(attemptId: string) {
    return request<ExamAttemptDetail>(`/attempts/${attemptId}`);
  },
  getItem(attemptId: string, n: number) {
    return request<AttemptItem>(`/attempts/${attemptId}/items/${n}`);
  },
  saveItem(attemptId: string, n: number, body: Record<string, unknown>) {
    return request<AttemptItem>(`/attempts/${attemptId}/items/${n}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  submit(attemptId: string, idempotencyKey: string) {
    return request<AttemptResult>(`/attempts/${attemptId}/submit`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
    });
  },
  proctorEvent(attemptId: string, type: string, form?: FormData) {
    const body = form ?? new FormData();
    body.append("type", type);
    body.append("at", new Date().toISOString());
    return request<{ id: string; type: string; at: string }>(
      `/attempts/${attemptId}/proctor-events`,
      { method: "POST", body },
    );
  },
  identityCheck() {
    return request<IdentityCheck>("/me/identity-checks");
  },
  submitIdentityCheck(idPhoto: File, selfie: File) {
    const body = new FormData();
    body.append("id_photo", idPhoto);
    body.append("selfie", selfie);
    return request<IdentityCheck>("/me/identity-checks", { method: "POST", body });
  },
  readiness(examCode: string) {
    return request<ExamReadiness>(`/me/readiness/${encodeURIComponent(examCode)}`);
  },
  officialResults() {
    return request<OfficialResultPage>("/me/official-results?limit=100");
  },
  reportOfficialResult(input: { examCode: string; passed: boolean; score?: string; evidence: File }) {
    const body = new FormData();
    body.append("exam_code", input.examCode);
    body.append("passed", String(input.passed));
    if (input.score) body.append("score", input.score);
    body.append("evidence", input.evidence);
    return request<OfficialResult>("/me/official-results", { method: "POST", body });
  },
};

/* ------------------------------------------------------- certificates (5.2) */

export type CertificateKind = "level" | "exam" | "track";

export type CertificateRecord = {
  id: string;
  public_id: string;
  kind: CertificateKind;
  track_id: string | null;
  level_id: string | null;
  exam_code: string;
  issued_at: string;
  status: "valid" | "revoked";
};

export type CertificatePage = {
  next: string | null;
  previous: string | null;
  results: CertificateRecord[];
};

export type PublicProject = {
  title: string;
  repo_url: string;
  live_url: string;
};

export type CertificateVerification = {
  public_id: string;
  learner_name: string;
  title: string;
  issued_at: string;
  status: "valid" | "revoked";
  aligned_objectives: string[];
  non_affiliation: string;
  projects: PublicProject[];
  revoked_reason?: string;
};

export type OwnPortfolio = {
  slug: string;
  is_public: boolean;
  projects: Array<{
    id: string;
    unit_id?: string;
    title?: string;
    repo_url: string;
    live_url: string;
    status: string;
  }>;
};

export type PublicPortfolio = {
  slug: string;
  learner_name: string;
  projects: PublicProject[];
  certificates: CertificateRecord[];
};

export const certificateApi = {
  list() {
    return request<CertificatePage>("/me/certificates?limit=100");
  },
  verify(publicId: string) {
    return request<CertificateVerification>(`/verify/${encodeURIComponent(publicId)}`);
  },
  downloadPdf(certificateId: string) {
    return apiDownload(`/certificates/${encodeURIComponent(certificateId)}/pdf`);
  },
  ownPortfolio() {
    return request<OwnPortfolio>("/me/portfolio");
  },
  savePortfolio(input: { slug: string; is_public: boolean }) {
    return request<OwnPortfolio>("/me/portfolio", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },
  publicPortfolio(slug: string) {
    return request<PublicPortfolio>(`/portfolio/${encodeURIComponent(slug)}`);
  },
};

/* ------------------------------------------------------- access policy (6) */

export type AccessStateName = "active" | "at_risk" | "paused" | "lapsed" | "comeback" | "paid";

export type AccessSummary = {
  enrollment_id: string;
  state: AccessStateName;
  is_read_only: boolean;
  idle_days: number;
  days_until_lapse: number | null;
  banner: string | null;
  pause_tokens_remaining: number;
  pause_ends_at: string | null;
  comeback_available: boolean;
  comeback_ends_at: string | null;
  comeback_required_unit_ids: string[];
  paid_until: string | null;
};

export const accessApi = {
  summary(enrollmentId?: string) {
    const query = enrollmentId ? `?enrollment=${encodeURIComponent(enrollmentId)}` : "";
    return request<AccessSummary>(`/me/access${query}`);
  },
  pause(enrollmentId: string, days: number) {
    return request<AccessSummary>("/me/access/pause", {
      method: "POST",
      body: JSON.stringify({ enrollment: enrollmentId, days }),
    });
  },
  resume(enrollmentId: string) {
    return request<AccessSummary>("/me/access/resume", {
      method: "POST",
      body: JSON.stringify({ enrollment: enrollmentId }),
    });
  },
  comeback(enrollmentId: string) {
    return request<AccessSummary>("/me/access/comeback", {
      method: "POST",
      body: JSON.stringify({ enrollment: enrollmentId }),
    });
  },
};

/* ----------------------------------------------------------- payments (8.1) */

export type Plan = {
  code: string;
  name: string;
  amount_pesewas: number;
  currency: string;
  interval_days: number;
};

export type Payment = {
  id: string;
  reference: string;
  amount_pesewas: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "refunded" | string;
  channel: string;
  created_at: string;
};

export type PaymentPage = {
  next: string | null;
  previous: string | null;
  results: Payment[];
};

export type PaymentIntent = {
  payment_id: string;
  reference: string;
  status: string;
  authorization_url: string | null;
};

export const paymentApi = {
  plans() {
    return request<Plan[] | { results: Plan[] }>("/plans");
  },
  history() {
    return request<PaymentPage>("/me/payments?limit=100");
  },
  createIntent(input: {
    enrollmentId: string;
    planCode: string;
    channel: "mobile_money" | "card";
    phone?: string;
  }) {
    return request<PaymentIntent>("/payments/intents", {
      method: "POST",
      body: JSON.stringify({
        enrollment_id: input.enrollmentId,
        plan_code: input.planCode,
        channel: input.channel,
        phone: input.phone,
      }),
    });
  },
};

// ------------------------------------------------------------------ admin (spec 9.3)

export type AdminUserRecord = {
  id: string;
  email: string;
  phone: string;
  name: string;
  timezone: string;
  status: string;
  two_factor_enabled: boolean;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  created_at: string;
  roles: LearnerRole[];
};

export type AdminUserPage = {
  next: string | null;
  previous: string | null;
  results: AdminUserRecord[];
};

export type AdminProgressRecord = {
  id: string;
  enrollment: string;
  track: string;
  unit: string;
  unit_title: string;
  unit_type: string;
  status: string;
  score: number | null;
  completed_at: string | null;
  created_at: string;
};

export type AdminAccessEvent = {
  id: string;
  enrollment: string;
  from_state: string;
  to_state: string;
  transition: string;
  reason: string;
  actor: string | null;
  at: string;
  created_at: string;
};

export type AdminAuditRecord = {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  reason: string;
  at: string;
};

export type AdminAuditPage = {
  next: string | null;
  previous: string | null;
  results: AdminAuditRecord[];
};

export const adminApi = {
  users(search = "") {
    const query = search ? `?search=${encodeURIComponent(search)}` : "";
    return request<AdminUserPage>(`/admin/users${query}`);
  },
  user(id: string) {
    return request<AdminUserRecord>(`/admin/users/${id}`);
  },
  progress(id: string) {
    return request<AdminProgressRecord[] | { results: AdminProgressRecord[] }>(
      `/admin/users/${id}/progress`,
    );
  },
  notifications(id: string) {
    return request<NotificationItem[] | { results: NotificationItem[] }>(
      `/admin/users/${id}/notifications`,
    );
  },
  assignRole(id: string, input: { role: string; trackId?: string; reason: string }) {
    return request<LearnerRole>(`/admin/users/${id}/roles`, {
      method: "POST",
      body: JSON.stringify({ role: input.role, track_id: input.trackId, reason: input.reason }),
    });
  },
  removeRole(id: string, roleId: string, reason: string) {
    return request<unknown>(`/admin/users/${id}/roles/${roleId}/remove`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
  resetPassword(id: string, reason: string) {
    return request<unknown>(`/admin/users/${id}/password-reset`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
  deactivate(id: string, reason: string) {
    return request<unknown>(`/admin/users/${id}/deactivate`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
  accessHistory(enrollmentId: string) {
    return request<AdminAccessEvent[] | { results: AdminAccessEvent[] }>(
      `/admin/access/${enrollmentId}/events`,
    );
  },
  transition(input: { enrollmentId: string; toState: string; reason: string }) {
    return request<AdminAccessEvent>("/admin/access/transitions", {
      method: "POST",
      body: JSON.stringify({
        enrollment_id: input.enrollmentId,
        to_state: input.toState,
        reason: input.reason,
      }),
    });
  },
  grantPause(input: { enrollmentId: string; reason: string }) {
    return request<unknown>("/admin/access/pause-tokens", {
      method: "POST",
      body: JSON.stringify({ enrollment_id: input.enrollmentId, reason: input.reason }),
    });
  },
  freeze(input: { startsOn: string; endsOn: string; reason: string }) {
    return request<unknown>("/admin/freeze-periods", {
      method: "POST",
      body: JSON.stringify({
        starts_on: input.startsOn,
        ends_on: input.endsOn,
        reason: input.reason,
      }),
    });
  },
  auditLog(input: { search?: string; actor?: string; from?: string; to?: string } = {}) {
    const params = new URLSearchParams();
    if (input.search) params.set("search", input.search);
    if (input.actor) params.set("actor", input.actor);
    if (input.from) params.set("from", input.from);
    if (input.to) params.set("to", input.to);
    const query = params.toString();
    return request<AdminAuditPage>(`/admin/audit-log${query ? `?${query}` : ""}`);
  },
  report(name: string, cohortId?: string) {
    const query = cohortId ? `?cohort_id=${encodeURIComponent(cohortId)}` : "";
    return request<{
      generated_at: string;
      metrics: Array<{ name: string; value: number | null; unit: string }>;
    }>(`/admin/reports/${encodeURIComponent(name)}${query}`);
  },
};

// ------------------------------------------------------------------ CMS (spec 9.1)

export type CmsBlock = {
  type: "heading" | "text" | "code" | "image" | "callout" | "diagram" | "video";
  text?: string;
  language?: string;
  url?: string;
  alt?: string;
  transcript?: string;
};

export type CmsDraftRecord = {
  id: string;
  unit_id: string;
  version: number;
  revision: number;
  status: string;
  title: string;
  blocks: CmsBlock[];
  objective_ids: string[];
  approved_by: string | null;
  approved_at: string | null;
  approved_revision: number | null;
  published_version: number | null;
  check_questions?: Array<{ id: string; prompt: string; options: string[] }>;
  instructions?: string;
  starter_code?: Record<string, string>;
  language?: string;
  sample_tests?: string[];
  hints?: string[];
  cpu_seconds?: number;
  memory_mb?: number;
  image?: string;
};

export type CmsDraftPage = {
  next: string | null;
  previous: string | null;
  results: CmsDraftRecord[];
};

export type CmsCoverageRecord = {
  objective_code: string;
  lessons: number;
  tasks: number;
  questions: number;
  labs: number;
  projects: number;
  other_units: number;
  total_content: number;
  gap: boolean;
  warnings: string[];
};

export const cmsApi = {
  list(kind: "units" | "practice-tasks" | "labs") {
    return request<CmsDraftPage>(`/cms/${kind}`);
  },
  detail(kind: "units" | "practice-tasks" | "labs", id: string) {
    return request<CmsDraftRecord>(`/cms/${kind}/${id}`);
  },
  create(kind: "units" | "practice-tasks" | "labs", body: Record<string, unknown>) {
    return request<CmsDraftRecord>(`/cms/${kind}`, { method: "POST", body: JSON.stringify(body) });
  },
  update(kind: "units" | "practice-tasks" | "labs", id: string, body: Record<string, unknown>) {
    return request<CmsDraftRecord>(`/cms/${kind}/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  transition(
    kind: "units" | "practice-tasks" | "labs",
    id: string,
    action: "review" | "approve" | "publish",
    revision: number,
  ) {
    return request<CmsDraftRecord>(`/cms/${kind}/${id}/${action}`, {
      method: "POST",
      body: JSON.stringify({ revision }),
    });
  },
  versions(kind: "units" | "practice-tasks" | "labs", id: string) {
    return request<CmsDraftPage>(`/cms/${kind}/${id}/versions`);
  },
  coverage(examCode: string, trackId: string) {
    return request<CmsCoverageRecord[] | { results: CmsCoverageRecord[] }>(
      `/cms/coverage/${encodeURIComponent(examCode)}?track_id=${encodeURIComponent(trackId)}`,
    );
  },
  validateSolution(id: string) {
    return request<{ passed: boolean; sample_results: unknown[]; hidden_results: unknown[] }>(
      `/cms/practice-tasks/${id}/validate-solution`,
      { method: "POST" },
    );
  },
};
