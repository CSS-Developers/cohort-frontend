import type {
  AccessStatus,
  AdminArea,
  AdminResource,
  AppNotification,
  AttemptItem,
  AttemptResult,
  AttemptStart,
  AttemptState,
  AuditEntry,
  AuthResult,
  Badge,
  Capabilities,
  Certificate,
  CodeDraft,
  CompleteUnitBody,
  CompleteUnitResult,
  ContactChannel,
  CmsCatalogue,
  CmsTarget,
  ContentItem,
  ContentKind,
  CoverageReport,
  CsvImportResult,
  Enrollment,
  ExamInfo,
  IdCheckStatus,
  ItemResponse,
  LabCheck,
  LabSession,
  Language,
  Leaderboard,
  LevelOutline,
  Me,
  MePatch,
  MentorQueueItem,
  MentorReviewDetail,
  MentorStats,
  NextUnit,
  NotificationPreference,
  OnboardingAnswers,
  OtpSent,
  Page,
  Payment,
  PaymentIntent,
  PaymentIntentBody,
  Plan,
  Portfolio,
  Post,
  ProctorEventType,
  ProjectSubmission,
  Readiness,
  Recommendation,
  Review,
  RunResult,
  RunnerHealth,
  SignupBody,
  SolutionCheck,
  TwoFactorStart,
  VerifySignupBody,
  StreakInfo,
  Submission,
  Thread,
  ThreadDetail,
  Track,
  UnitDetail,
  XpSummary,
} from "./types";
import type { Transport } from "./transport";

/**
 * One function per endpoint. Most are in spec §13.2; the rest are listed in
 * docs/HANDOVER.md so they can be added to the OpenAPI contract.
 */
export const MOCK_CAPABILITIES: Capabilities = {
  demo: true,
  profileExtras: true,
  portfolioToggle: true,
  billing: true,
  dataExport: true,
  accountDeletion: true,
  hints: true,
  submissionHistory: true,
  labCheck: true,
  authorNames: true,
  twoFactor: "sms",
};

export function createClient(t: Transport) {
  // Sign-up is two calls: `signup` sends the code, `verifySignup` checks it and creates the account.
  // The Django API orders it the same way (pending account first), so screens use one flow for both.
  let pendingSignup: SignupBody | null = null;
  return {
    capabilities: MOCK_CAPABILITIES,

    /* auth (§13.2, §15.3) */
    otpSend: (channel: ContactChannel, contact: string, purpose: "signup" | "reset" | "two_factor") =>
      t<OtpSent>("POST", "/auth/otp/send", { body: { channel, contact, purpose } }),
    otpVerify: (contact: string, code: string) => t<{ verified: true }>("POST", "/auth/otp/verify", { body: { contact, code } }),
    signup: (body: SignupBody) => {
      pendingSignup = body;
      return t<OtpSent>("POST", "/auth/otp/send", { body: { channel: body.channel, contact: body.contact, purpose: "signup" } });
    },
    verifySignup: async (body: VerifySignupBody) => {
      await t<{ verified: true }>("POST", "/auth/otp/verify", { body: { contact: body.contact, code: body.code } });
      const profile = pendingSignup ?? { channel: body.channel, contact: body.contact, name: body.name, password: body.password };
      return t<AuthResult>("POST", "/auth/signup", { body: { ...profile, otp: body.code } });
    },
    login: (contact: string, password: string, otp?: string) => t<AuthResult>("POST", "/auth/login", { body: { contact, password, otp } }),
    logout: () => t<void>("POST", "/auth/logout"),
    resetPassword: (contact: string, code: string, password: string) =>
      t<{ ok: true }>("POST", "/auth/password-reset", { body: { contact, code, password } }),

    /* me and settings */
    me: () => t<Me>("GET", "/me"),
    updateMe: (body: MePatch) => t<Me>("PATCH", "/me", { body }),
    exportMyData: () => t<Record<string, unknown>>("GET", "/me/export"),
    /** `password` is the API's re-auth: a stolen session alone can't delete an account (§15.4). */
    deleteAccount: (confirm: string, password: string) => t<{ ok: true }>("POST", "/me/delete", { body: { confirm, password } }),
    /** `password` is needed to set up an authenticator app (the API's re-auth); the SMS flow ignores it. */
    startTwoFactor: async (contact: string, _password?: string): Promise<TwoFactorStart> => {
      const r = await t<OtpSent>("POST", "/auth/otp/send", { body: { channel: "sms", contact, purpose: "two_factor" } });
      return { method: "sms", demo_code: r.demo_code };
    },
    /** Backup codes are shown once, right after setup. */
    enableTwoFactor: async (code: string): Promise<{ user: Me; backup_codes: string[] }> => ({
      user: await t<Me>("POST", "/me/two-factor", { body: { code } }),
      backup_codes: [],
    }),
    disableTwoFactor: (_body: { password: string; code: string }) => t<Me>("DELETE", "/me/two-factor"),
    /** Staff whose role requires two-factor set it up on first login with a one-time setup token. The demo has no staff login. */
    setupTwoFactorWithToken: async (_setupToken: string): Promise<{ uri: string; qr: string }> => {
      throw new Error("Staff sign-in isn't part of the demo.");
    },
    confirmTwoFactorWithToken: async (_setupToken: string, _code: string): Promise<{ backup_codes: string[] }> => {
      throw new Error("Staff sign-in isn't part of the demo.");
    },
    notifications: () => t<AppNotification[]>("GET", "/me/notifications"),
    markNotificationsRead: (ids?: string[]) => t<{ ok: true }>("POST", "/me/notifications/read", { body: { ids } }),
    notificationPrefs: () => t<NotificationPreference[]>("GET", "/me/notification-preferences"),
    saveNotificationPrefs: (prefs: NotificationPreference[]) =>
      t<NotificationPreference[]>("PUT", "/me/notification-preferences", { body: prefs }),

    /* onboarding and enrollment (§19.1) */
    submitOnboarding: (answers: OnboardingAnswers) => t<Recommendation>("POST", "/me/onboarding", { body: answers }),
    enroll: (body: { track_slug: string; cohort_id: string; accepted_access_rules: true }) => t<Enrollment>("POST", "/enrollments", { body }),

    /* catalogue and learning */
    listTracks: () => t<Track[]>("GET", "/tracks"),
    getTrack: (slug: string) => t<Track>("GET", `/tracks/${slug}`),
    getLevelOutline: (levelId: string) => t<LevelOutline>("GET", `/levels/${levelId}/outline`),
    listEnrollments: () => t<Enrollment[]>("GET", "/me/enrollments"),
    getNext: (enrollmentId: string) => t<NextUnit>("GET", `/me/enrollments/${enrollmentId}/next`),
    getUnit: (unitId: string) => t<UnitDetail>("GET", `/units/${unitId}`),
    completeUnit: (unitId: string, body: CompleteUnitBody) =>
      t<CompleteUnitResult>("POST", `/units/${unitId}/complete`, { body }),
    revealHint: (unitId: string, n: number) => t<{ n: number; text: string }>("POST", `/units/${unitId}/hints/${n}`),

    /* access (§6) */
    access: () => t<AccessStatus>("GET", "/me/access"),
    pause: (days: number) => t<AccessStatus>("POST", "/me/access/pause", { body: { days } }),
    resume: () => t<AccessStatus>("POST", "/me/access/resume"),
    startComeback: () => t<AccessStatus>("POST", "/me/access/comeback"),

    /* payments (§8.1) */
    plans: () => t<Plan[]>("GET", "/plans"),
    createPaymentIntent: (body: PaymentIntentBody, idempotencyKey: string) =>
      t<PaymentIntent>("POST", "/payments/intents", { body, idempotencyKey }),
    getPayment: (reference: string) => t<PaymentIntent>("GET", `/payments/${reference}`),
    /** Ask the server to re-check a payment with the provider now, e.g. on return from the card
     * page. Grants nothing by itself: only the server's verification does (§8.1). */
    checkPayment: (reference: string) => t<PaymentIntent>("POST", `/payments/${reference}/verify`),
    submitPaymentCode: (reference: string, code: string) =>
      t<PaymentIntent>("POST", `/payments/${reference}/otp`, { body: { otp: code } }),
    myPayments: () => t<Payment[]>("GET", "/me/payments"),

    /* code (§14) */
    runnerHealth: () => t<RunnerHealth>("GET", "/runner/health"),
    runOnServer: (unitId: string, body: { language: Language; code: string }) =>
      t<RunResult>("POST", `/units/${unitId}/run`, { body }),
    submitCode: (unitId: string, body: { language: Language; code: string; hints_used: number }, idempotencyKey: string) =>
      t<{ id: string; status: "queued" }>("POST", `/units/${unitId}/submit`, { body, idempotencyKey }),
    getSubmission: (id: string) => t<Submission>("GET", `/submissions/${id}`),
    listSubmissions: (unitId: string) => t<Page<Submission>>("GET", `/units/${unitId}/submissions`),
    getDraft: (unitId: string) => t<CodeDraft | null>("GET", `/units/${unitId}/draft`),
    saveDraft: (unitId: string, body: { language: Language; code: string }) =>
      t<CodeDraft>("PUT", `/units/${unitId}/draft`, { body }),

    /* exam engine (§4) */
    exam: (blueprintId: string) => t<ExamInfo>("GET", `/exams/${blueprintId}`),
    idCheck: (blueprintId: string) => t<{ status: IdCheckStatus }>("GET", `/exams/${blueprintId}/id-check`),
    submitIdCheck: (blueprintId: string, body: { id_photo: string; selfie: string }) =>
      t<{ status: IdCheckStatus }>("POST", `/exams/${blueprintId}/id-check`, { body }),
    startAttempt: (blueprintId: string) => t<AttemptStart>("POST", `/exams/${blueprintId}/attempts`),
    attempt: (attemptId: string) => t<AttemptState>("GET", `/attempts/${attemptId}`),
    attemptItem: (attemptId: string, n: number) => t<AttemptItem>("GET", `/attempts/${attemptId}/items/${n}`),
    saveAnswer: (attemptId: string, n: number, body: { response: ItemResponse | null; flagged: boolean }) =>
      t<{ saved_at: string }>("PUT", `/attempts/${attemptId}/items/${n}`, { body }),
    submitAttempt: (attemptId: string, idempotencyKey: string) =>
      t<AttemptResult>("POST", `/attempts/${attemptId}/submit`, { idempotencyKey }),
    attemptResult: (attemptId: string) => t<AttemptResult>("GET", `/attempts/${attemptId}/result`),
    proctorEvent: (attemptId: string, body: { type: ProctorEventType; image?: string }) =>
      t<{ flags: number }>("POST", `/attempts/${attemptId}/proctor-events`, { body }),

    /* readiness (§5.1) */
    readiness: (examCode: string) => t<Readiness>("GET", `/me/readiness/${examCode}`),
    reportOfficialResult: (body: { exam_code: string; passed: boolean; score: number | null; evidence_name: string; evidence?: Blob }) =>
      t<{ ok: true }>("POST", "/me/official-results", { body: { ...body, evidence: undefined } }),

    /* gamification (§7) */
    myXp: () => t<XpSummary>("GET", "/me/xp"),
    myBadges: () => t<{ earned: Badge[]; locked: Badge[] }>("GET", "/me/badges"),
    myStreak: () => t<StreakInfo>("GET", "/me/streak"),
    leaderboard: (cohortId: string) => t<Leaderboard>("GET", `/cohorts/${cohortId}/leaderboard`),

    /* certificates and portfolio (§5.2) */
    myCertificates: () => t<Certificate[]>("GET", "/me/certificates"),
    verifyCertificate: (publicId: string) => t<Certificate>("GET", `/verify/${publicId}`),
    certificatePdf: (id: string) => t<{ url: string }>("GET", `/certificates/${id}/pdf`),
    portfolio: (handle: string) => t<Portfolio>("GET", `/portfolio/${handle}`),

    /* community (§19.1) */
    threads: (moduleId: string) => t<Thread[]>("GET", `/modules/${moduleId}/threads`),
    createThread: (moduleId: string, body: { title: string; body: string }) => t<Thread>("POST", `/modules/${moduleId}/threads`, { body }),
    thread: (threadId: string) => t<ThreadDetail>("GET", `/threads/${threadId}`),
    reply: (threadId: string, body: string) => t<Post>("POST", `/threads/${threadId}/replies`, { body: { body } }),
    markHelpful: (postId: string) => t<Post>("POST", `/posts/${postId}/helpful`),

    /* projects */
    submitProject: (
      unitId: string,
      body: { repo_url: string; live_url?: string; writeup?: string; video_url?: string },
    ) => t<ProjectSubmission>("POST", `/units/${unitId}/projects`, { body }),
    listMyProjects: () => t<ProjectSubmission[]>("GET", "/me/projects"),

    /* labs */
    startLab: (labId: string) => t<LabSession>("POST", `/labs/${labId}/sessions`),
    getLabSession: (sessionId: string) => t<LabSession>("GET", `/labs/sessions/${sessionId}`),
    checkLab: (sessionId: string) => t<LabCheck>("POST", `/labs/sessions/${sessionId}/check`),
    /** A fresh one-time terminal connection; each WebSocket needs its own token (§14.3). */
    openLabTerminal: (sessionId: string) => t<{ url: string; token: string }>("POST", `/labs/sessions/${sessionId}/terminal-token`),
    endLab: (sessionId: string) => t<void>("DELETE", `/labs/sessions/${sessionId}`),

    /* mentor */
    mentorQueue: () => t<MentorQueueItem[]>("GET", "/mentor/queue"),
    mentorReview: (submissionId: string) => t<MentorReviewDetail>("GET", `/mentor/submissions/${submissionId}`),
    postReview: (body: {
      submission_id: string;
      rubric_scores: Record<string, number>;
      criterion_comments: Record<string, string>;
      feedback: string;
      outcome: Review["outcome"];
    }) => t<Review>("POST", "/mentor/reviews", { body }),
    mentorStats: () => t<MentorStats>("GET", "/mentor/stats"),

    /* admin (§9.3): separate auth policy server-side */
    adminResource: (area: AdminArea) => t<AdminResource>("GET", `/admin/${area}`),
    adminAction: (area: AdminArea, rowId: string | null, actionId: string, body: { reason?: string; fields?: Record<string, string> }) =>
      t<{ ok: true }>("POST", `/admin/${area}/${rowId ?? "_"}/actions/${actionId}`, { body }),
    adminAudit: async (target?: string) =>
      ((await t<AdminResource>("GET", "/admin/audit")).rows as unknown as AuditEntry[]).filter((r) => !target || r.target === target),

    /* CMS (§9.1) */
    cmsList: (kind?: ContentKind) => t<ContentItem[]>("GET", "/cms/items", { query: { kind } }),
    cmsGet: (id: string) => t<ContentItem>("GET", `/cms/items/${id}`),
    cmsCatalogue: () => t<CmsCatalogue>("GET", "/cms/catalogue"),
    cmsCreate: (kind: ContentKind, title: string, target?: CmsTarget) => t<ContentItem>("POST", "/cms/items", { body: { kind, title, ...target } }),
    cmsSave: (id: string, body: Pick<ContentItem, "title" | "objective_tags" | "body">) =>
      t<ContentItem>("PUT", `/cms/items/${id}`, { body }),
    cmsTransition: (id: string, to: "in_review" | "approved" | "published" | "draft", note?: string) =>
      t<ContentItem>("POST", `/cms/items/${id}/transition`, { body: { to, note } }),
    cmsRunSolution: (id: string) => t<SolutionCheck>("POST", `/cms/items/${id}/run-solution`),
    cmsCoverage: (examCode: string) => t<CoverageReport>("GET", `/cms/coverage/${examCode}`),
    cmsImportCsv: (csv: string, trackId?: string) => t<CsvImportResult>("POST", "/cms/questions/import", { body: { csv, track_id: trackId } }),
  };
}

export type CohortApi = ReturnType<typeof createClient>;
