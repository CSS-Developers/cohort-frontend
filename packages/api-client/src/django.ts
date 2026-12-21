/*
 * The Django API behind the same function names the screens already use.
 *
 * Wire types come from the backend's OpenAPI schema (src/generated/schema.ts, `pnpm gen:api`), so
 * a contract change shows up as a type error here, not as a broken screen. Each function calls the
 * real endpoint and converts the response into the view types in ./types.ts.
 *
 * Where the backend has no endpoint yet (still "planned" in its contract inventory), the function
 * throws NOT_AVAILABLE_YET and `capabilities` tells screens to hide that control. See
 * docs/BACKEND_INTEGRATION.md for the full map and the gaps to raise with the backend team.
 */
import type { components, operations } from "./generated/schema";
import type { CohortApi } from "./client";
import { createAdminAdapter } from "./django-admin";
import { createCmsAdapter } from "./django-cms";
import { ApiRequestError, setAccessToken, type Transport, type WithStatus } from "./transport";
import type {
  AccessState,
  AccessStatus,
  AppNotification,
  AttemptItem,
  AttemptResult,
  AttemptStart,
  AttemptState,
  AuditEntry,
  AuthResult,
  Badge,
  Block,
  Capabilities,
  Certificate,
  CodeDraft,
  CompleteUnitResult,
  DomainScore,
  Enrollment,
  ExamInfo,
  ExamKind,
  IdCheckStatus,
  ItemResponse,
  JobStatus,
  LabCheck,
  LabSession,
  Language,
  Leaderboard,
  LevelOutline,
  LevelSummary,
  Me,
  MentorQueueItem,
  NextUnit,
  NotificationPreference,
  OtpSent,
  Payment,
  PaymentIntent,
  Plan,
  Portfolio,
  ProgressStatus,
  Post,
  ProjectBrief,
  ProjectSubmission,
  QuestionView,
  Readiness,
  Recommendation,
  Review,
  Role,
  RunResult,
  StreakInfo,
  Submission,
  TestResult,
  Thread,
  ThreadDetail,
  Track,
  UnitDetail,
  UnitType,
  XpSummary,
} from "./types";

type W = components["schemas"];
type Ok<K extends keyof operations> = operations[K]["responses"] extends { 200: { content: { "application/json": infer B } } }
  ? B
  : operations[K]["responses"] extends { 201: { content: { "application/json": infer B } } }
    ? B
    : operations[K]["responses"] extends { 202: { content: { "application/json": infer B } } }
      ? B
      : never;
type AttemptWire = Ok<"exams_attempt_start">;
type ResultWire = NonNullable<W["AttemptDetail"]["result"]>;
interface Paged<T> {
  next?: string | null;
  results: T[];
}

export const DJANGO_CAPABILITIES: Capabilities = {
  demo: false,
  profileExtras: true,
  portfolioToggle: false,
  billing: true,
  dataExport: true,
  accountDeletion: true,
  hints: false,
  submissionHistory: false,
  labCheck: true,
  authorNames: false,
  twoFactor: "totp",
};

/** A screen asked for something the backend hasn't built yet. */
function notAvailable(what: string): never {
  throw new ApiRequestError(501, "NOT_AVAILABLE_YET", `${what} isn't available yet.`);
}

const nowIso = () => new Date().toISOString();
const plusSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const humanise = (key: string) => {
  const s = key.replace(/[._-]+/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const isEmail = (contact: string) => contact.includes("@");

/** Data URL (from a file input or a webcam frame) to a Blob for multipart uploads. */
async function toBlob(value: string | Blob): Promise<Blob> {
  if (typeof value !== "string") return value;
  return (await fetch(value)).blob();
}

/** The API reports a guardian problem as `details.guardian.{name|contact|consent}`; point it at the form field. */
function guardianFieldError(e: unknown): unknown {
  const g = e instanceof ApiRequestError ? e.details?.guardian : undefined;
  if (!(e instanceof ApiRequestError) || !g || typeof g !== "object" || Array.isArray(g)) return e;
  const [key, msgs] = Object.entries(g as Record<string, unknown>)[0] ?? [];
  const field = ({ name: "g-name", contact: "g-contact", consent: "g-consent" } as Record<string, string>)[key ?? ""];
  const message = Array.isArray(msgs) && typeof msgs[0] === "string" ? msgs[0] : e.message;
  return field ? new ApiRequestError(e.status, e.code, message, { ...e.details, field }) : e;
}

/* ---------- Payment mapping (§8.1) ---------- */

/** Plan prices come from the backend's Plan table; amounts stay integer pesewas. */
function toPlan(p: W["PlanOutput"]): Plan {
  const days = p.interval_days;
  const description =
    days === 30 ? "Full access for 30 days. Renew whenever you like." : days % 30 === 0 ? `Full access for ${days / 30} months.` : `Full access for ${days} days.`;
  return { id: p.code, name: p.name, description, amount_pesewas: p.amount_pesewas, currency: "GHS", period: "month", interval_days: days };
}

const INTENT_MESSAGE = {
  momo: "Approve the payment on your phone. Enter your MoMo PIN there, never on this website.",
  momoCode: "Your network sent you a one-time code. Type it below to carry on.",
  card: "Complete the payment on the secure card page.",
  cardWaiting: "Opening the secure card page…",
  failed: "The payment did not go through. Nothing was charged.",
};

/** The backend's intent states, folded into the three the screen shows. Only the verified webhook
 * moves an intent to succeeded; a provider "success" on the charge stays pending (§8.1). */
function toIntent(i: W["IntentStatusOutput"], planId = "", charge?: W["MobileMoneyChargeOutput"]): PaymentIntent {
  const status: PaymentIntent["status"] = i.status === "succeeded" ? "succeeded" : i.status === "failed" || i.status === "abandoned" ? "failed" : "pending";
  const channel = i.channel === "card" ? "card" : "momo";
  const needsCode = status === "pending" && charge?.next_action === "send_otp";
  const prompt = charge && typeof charge.action_data === "object" && charge.action_data ? String((charge.action_data as Record<string, unknown>).otp_prompt ?? "") : "";
  const message =
    status === "failed"
      ? INTENT_MESSAGE.failed
      : channel === "card"
        ? i.authorization_url
          ? INTENT_MESSAGE.card
          : INTENT_MESSAGE.cardWaiting
        : needsCode
          ? prompt || INTENT_MESSAGE.momoCode
          : INTENT_MESSAGE.momo;
  return {
    reference: i.reference,
    status,
    amount_pesewas: i.amount_pesewas,
    currency: "GHS",
    plan_id: planId,
    channel,
    message,
    authorization_url: i.authorization_url ?? undefined,
    needs_code: needsCode || undefined,
  };
}

function toPayment(p: W["PaymentOutput"]): Payment {
  return {
    reference: p.reference,
    plan_name: p.plan_name ?? "Cohort Learn access",
    amount_pesewas: p.amount_pesewas,
    currency: "GHS",
    method: p.channel === "card" ? "Card" : p.channel === "mobile_money" ? "Mobile money" : "Sponsored",
    status: p.status,
    created_at: p.created_at,
  };
}

/* ---------- Unit and block mapping ---------- */

const UNIT_TYPE: Record<string, UnitType> = { lesson: "lesson", practice: "practice", quiz: "quiz", lab: "lab", project: "project", exam: "mock_exam" };
const unitType = (t: string): UnitType => UNIT_TYPE[t] ?? "lesson";

function toBlock(b: W["ContentBlock"]): Block {
  switch (b.type) {
    case "heading":
      return { type: "heading", level: 2, text: b.text ?? "" };
    case "code":
      return { type: "code", language: b.language ?? "text", code: b.text ?? "" };
    case "image":
    case "diagram":
      return { type: "image", src: b.url ?? "", alt: b.alt ?? "" };
    case "callout":
      return { type: "callout", kind: "tip", text: b.text ?? "" };
    case "video":
      return { type: "video", src: b.url ?? "", transcript: b.transcript ?? "", minutes: 0, size_mb: 0 };
    default:
      return { type: "text", text: b.text ?? "" };
  }
}

/* ---------- Exam mapping ---------- */

const QTYPE: Record<string, QuestionView["type"]> = { single: "single", multi: "multi", ordering: "order", fill: "fill", code: "code", performance: "pbq" };

function toQuestion(item: W["AttemptItemView"]): QuestionView {
  const stem = item.scenario ? `${item.scenario}\n\n${item.stem}` : item.stem;
  switch (QTYPE[item.type] ?? "single") {
    case "multi":
      return { type: "multi", stem, options: item.options, choose: null };
    case "order":
      return { type: "order", stem, items: item.options };
    case "fill":
      return { type: "fill", stem };
    case "code":
      return { type: "code", stem, language: "python", starter: "" };
    case "pbq":
      return { type: "pbq", stem: item.stem, artifact: { title: "Scenario", content: item.scenario }, prompt: item.stem };
    default:
      return { type: "single", stem, options: item.options };
  }
}

/** Screens answer in view shapes; the grader expects `selected`, `order` and `text` (assessment/domain.py). */
function toWireResponse(r: ItemResponse | null): unknown {
  if (!r) return null;
  if ("choice" in r) return { selected: r.choice };
  if ("choices" in r) return { selected: r.choices };
  return r;
}
function fromWireResponse(r: unknown): ItemResponse | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  if (typeof o.selected === "string") return { choice: o.selected };
  if (Array.isArray(o.selected)) return { choices: o.selected as string[] };
  return o as ItemResponse;
}

const PROCTOR: Record<string, string> = { copy: "copy_paste", paste: "copy_paste" };

/* ---------- Projects ---------- */

const REPO_ERRORS: Record<string, string> = {
  REPOSITORY_NOT_PUBLIC: "We couldn't open the repository. Make sure it exists and is public.",
  REPOSITORY_EMPTY: "The repository is empty.",
  REPOSITORY_README_REQUIRED: "Add a README to the repository.",
};

function toReview(r: W["ReviewOutput"]): Review {
  return {
    id: r.id,
    mentor_name: r.is_second_review ? "Second reviewer" : "Mentor",
    rubric_scores: (r.rubric_scores ?? {}) as Record<string, number>,
    criterion_comments: {},
    feedback: r.feedback,
    outcome: r.outcome === "approved" ? "approve" : "request_changes",
    created_at: r.created_at,
  };
}

function toProject(p: W["ProjectOutput"], unitTitle = ""): ProjectSubmission {
  const check = p.repository_checks[p.repository_checks.length - 1];
  const history: ProjectSubmission["history"] = [
    {
      status: "submitted",
      at: p.created_at,
      note:
        p.validation_status === "failed"
          ? (REPO_ERRORS[check?.error_code ?? ""] ?? "The repository check failed.")
          : p.validation_status === "pending"
            ? "Checking the repository."
            : undefined,
    },
    ...p.reviews.map((r) => ({ status: (r.outcome === "approved" ? "approved" : "changes_requested") as ProjectSubmission["status"], at: r.created_at })),
  ];
  return {
    id: p.id,
    unit_id: p.unit_id,
    unit_title: unitTitle,
    track_slug: "",
    repo_url: p.repo_url,
    live_url: p.live_url || undefined,
    writeup: p.writeup,
    attempt: p.attempt,
    status: p.status,
    submitted_at: p.created_at,
    history,
    reviews: p.reviews.map(toReview),
  };
}

function toBrief(brief: string, rubric: W["RubricOutput"] | undefined): ProjectBrief {
  return {
    brief: brief ? [{ type: "text", text: brief }] : [],
    rubric: (rubric?.criteria ?? []).map((c) => ({ id: c.id, name: humanise(c.id), description: c.description })),
    pass_rule: rubric ? `Every criterion at its minimum, and ${rubric.minimum_total} points in total.` : "",
    allows_video: false,
    scoring: rubric
      ? {
          min: rubric.score_min ?? 1,
          max: rubric.score_max ?? 4,
          total: rubric.minimum_total,
          criterion_min: Object.fromEntries(rubric.criteria.map((c) => [c.id, c.min_score])),
        }
      : undefined,
  };
}

/* ---------- The client ---------- */

export function createDjangoClient(t: Transport): CohortApi {
  // Small caches so one screen doesn't refetch the same catalogue several times.
  let enrollmentsP: Promise<W["EnrollmentOutput"][]> | null = null;
  /** Payment reference to intent ID: the screen tracks a payment by its reference, the API by its ID. */
  const intentIds = new Map<string, string>();
  /** After a reload, or on return from the card page, only the reference is known: look it up. */
  const intentId = async (reference: string): Promise<string> => {
    const known = intentIds.get(reference);
    if (known) return known;
    const intent = await t<W["IntentStatusOutput"]>("GET", `/payments/intents/by-reference/${encodeURIComponent(reference)}`);
    intentIds.set(reference, intent.intent_id);
    return intent.intent_id;
  };
  let tracksP: Promise<W["TrackOutput"][]> | null = null;
  const trackDetails = new Map<string, Promise<W["TrackDetailOutput"]>>();
  const outlines = new Map<string, Promise<W["OutlineOutput"]>>();
  const units = new Map<string, W["UnitOutput"]>();
  const attempts = new Map<string, { kind: ExamKind; title: string; pass_mark: number; blueprint_id: string; flags: number }>();
  const submissionUnits = new Map<string, string>();
  let mentorQueueCache: W["MentorQueueOutput"][] = [];
  let mfaToken: string | null = null;

  function resetCaches() {
    enrollmentsP = null;
    tracksP = null;
    trackDetails.clear();
    outlines.clear();
    units.clear();
    attempts.clear();
  }

  /** Progress moved (a unit completed, a quiz was graded): outlines and units must be read again. */
  function progressChanged() {
    outlines.clear();
    units.clear();
  }

  /** Every page of a cursor-paginated list (shared `next`/`results` envelope), up to `max` pages. */
  async function all<T>(path: string, max = 10): Promise<T[]> {
    const out: T[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < max; i++) {
      const page = await t<Paged<T>>("GET", path, { query: { limit: 100, cursor } });
      out.push(...page.results);
      const next = page.next ? new URL(page.next).searchParams.get("cursor") : null;
      if (!next) break;
      cursor = next;
    }
    return out;
  }

  const enrollments = () =>
    (enrollmentsP ??= all<W["EnrollmentOutput"]>("/me/enrollments").catch((e) => {
      enrollmentsP = null;
      throw e;
    }));
  const currentEnrollment = async () => {
    const list = await enrollments();
    return list.find((e) => e.status === "active") ?? list[0] ?? null;
  };
  const requireEnrollment = async () => (await currentEnrollment()) ?? notAvailable("This needs a track enrollment, which");
  const tracks = () =>
    (tracksP ??= all<W["TrackOutput"]>("/tracks").catch((e) => {
      tracksP = null;
      throw e;
    }));
  const trackById = async (id: string) => (await tracks()).find((tr) => tr.id === id);
  function trackDetail(slug: string) {
    let p = trackDetails.get(slug);
    if (!p) {
      p = t<W["TrackDetailOutput"]>("GET", `/tracks/${slug}`);
      p.catch(() => trackDetails.delete(slug));
      trackDetails.set(slug, p);
    }
    return p;
  }
  function outline(levelId: string) {
    let p = outlines.get(levelId);
    if (!p) {
      p = t<W["OutlineOutput"]>("GET", `/levels/${levelId}/outline`);
      p.catch(() => outlines.delete(levelId));
      outlines.set(levelId, p);
    }
    return p;
  }
  async function unit(id: string) {
    const cached = units.get(id);
    if (cached) return cached;
    const u = await t<W["UnitOutput"]>("GET", `/units/${id}`);
    units.set(id, u);
    return u;
  }
  /** The level and outline that hold a module, found through the learner's track. */
  async function locateModule(moduleId: string) {
    const enr = await currentEnrollment();
    const tr = enr && (await trackById(enr.track_id));
    if (!tr) return null;
    const detail = await trackDetail(tr.slug);
    const found = await Promise.all(detail.levels.map(async (lv) => ({ lv, o: await outline(lv.id).catch(() => null) })));
    const hit = found.find((f) => f.o?.modules.some((m) => m.id === moduleId));
    return hit?.o ? { track: tr, level: hit.lv, outline: hit.o } : null;
  }

  async function me(): Promise<Me> {
    const u = await t<W["Me"]>("GET", "/auth/me");
    // Staff without the learner role have no enrollments, XP or streak; the API answers 403.
    const learner = u.roles.some((r) => r.role === "learner");
    const skip = Promise.reject(new Error("not a learner"));
    skip.catch(() => undefined);
    const [enr, xp, streak] = await Promise.allSettled([
      learner ? enrollments() : skip,
      learner ? t<Ok<"gamification_xp">>("GET", "/me/xp") : skip,
      learner ? t<Ok<"gamification_streak">>("GET", "/me/streak") : skip,
    ]);
    const list = enr.status === "fulfilled" ? enr.value : [];
    const cohortId = list.find((e) => e.status === "active")?.cohort_id;
    const board = cohortId ? await t<Ok<"gamification_leaderboard">>("GET", `/cohorts/${cohortId}/leaderboard`).catch(() => null) : null;
    return {
      id: u.id,
      name: u.name || u.email || u.phone || "",
      // Needs a nickname field on the API's user profile; until then it stays empty and the UI falls back to the first name.
      nickname: (u as { nickname?: string }).nickname ?? "",
      occupation: u.occupation ?? "",
      email: u.email,
      phone: u.phone ?? undefined,
      timezone: u.timezone,
      roles: u.roles.map((r) => ({ role: r.role as Role, scope: typeof r.scope?.track_id === "string" ? r.scope.track_id : undefined })),
      xp_total: xp.status === "fulfilled" ? xp.value.total : 0,
      streak_days: streak.status === "fulfilled" ? streak.value.daily : 0,
      kobi_quiet: u.kobi_quiet,
      onboarded: list.length > 0,
      leaderboard_opt_in: board?.opted_in ?? false,
      portfolio_opt_in: false,
      portfolio_handle: "",
      two_factor_enabled: u.two_factor_enabled,
    };
  }

  async function issueSession(access: string): Promise<AuthResult> {
    setAccessToken(access);
    resetCaches();
    return { access, user: await me() };
  }

  async function toEnrollment(e: W["EnrollmentOutput"]): Promise<Enrollment> {
    const tr = await trackById(e.track_id);
    const [cohorts, next] = await Promise.all([
      tr && e.cohort_id ? all<W["CatalogueCohortOutput"]>(`/tracks/${tr.slug}/cohorts`, 2).catch(() => []) : Promise.resolve([]),
      t<Ok<"learning_resume">>("GET", `/me/enrollments/${e.id}/next`).catch(() => null),
    ]);
    return {
      id: e.id,
      track_slug: tr?.slug ?? "",
      track_name: tr?.name ?? "",
      cohort_id: e.cohort_id ?? "",
      cohort_name: cohorts.find((c) => c.id === e.cohort_id)?.name ?? (e.cohort_id ? "" : "Self-paced"),
      percent: Math.round(next?.track_percent ?? 0),
    };
  }

  function toAccess(a: W["AccessSummary"]): AccessStatus {
    const state: AccessState = a.state === "active" ? "active_free" : a.state === "paid" ? "active_paid" : a.state;
    return {
      enrollment_id: a.enrollment_id,
      state,
      idle_days: a.idle_days,
      at_risk_after_days: 5,
      lapse_after_days: a.days_until_lapse !== null ? a.idle_days + a.days_until_lapse : 14,
      pause_tokens_left: a.pause_tokens_remaining,
      pause_max_days: 14,
      paused_until: a.pause_ends_at,
      comeback: { available: a.comeback_available, ends_at: a.comeback_ends_at, required_units: a.comeback_required_unit_ids.length, completed_units: 0 },
      paid_until: a.paid_until,
      freeze: null,
      read_only: a.is_read_only,
    };
  }

  async function examSummary(blueprintId: string) {
    try {
      return await t<W["ExamSummary"]>("GET", `/exams/${blueprintId}`);
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 404) return null;
      throw e;
    }
  }
  async function examDetail(blueprintId: string) {
    try {
      return await t<W["ExamDetail"]>("GET", `/exams/${blueprintId}`);
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 404) return null;
      throw e;
    }
  }
  const examTitle = (kind: string, code: string) => `${kind === "certification" ? "Certification exam" : kind === "mock" ? "Mock exam" : "Quiz"} · ${code}`;

  function toAttemptStart(a: AttemptWire, resumed: boolean): AttemptStart {
    return { attempt_id: a.id, blueprint_id: a.blueprint_id, total: a.total_items, deadline_at: plusSeconds(a.remaining_seconds), server_now: nowIso(), resumed };
  }
  function rememberAttempt(a: AttemptWire, pass_mark = 0) {
    const prev = attempts.get(a.id);
    attempts.set(a.id, { kind: a.kind as ExamKind, title: examTitle(a.kind, a.exam_code), pass_mark: prev?.pass_mark || pass_mark, blueprint_id: a.blueprint_id, flags: prev?.flags ?? 0 });
  }

  function toResult(attemptId: string, r: ResultWire): AttemptResult {
    const meta = attempts.get(attemptId);
    const domains = (r.domain_scores ?? {}) as Record<string, number | { percent: number }>;
    const domain_scores: DomainScore[] = Object.entries(domains).map(([code, v]) => ({ code, name: code, score: Math.round(typeof v === "number" ? v : v.percent) }));
    return {
      attempt_id: attemptId,
      kind: meta?.kind ?? "quiz",
      title: meta?.title ?? "Exam",
      score: Math.round(Number(r.score ?? 0)),
      passed: !!r.passed,
      pass_mark: meta?.pass_mark ?? 0,
      status: r.released ? "released" : "under_review",
      domain_scores,
      xp_awarded: 0,
      submitted_at: r.submitted_at ?? nowIso(),
      review: r.review?.map((i) => ({
        n: i.n,
        question: { type: "fill", stem: i.stem },
        response: fromWireResponse(i.your_response),
        correct: !!i.correct,
        correct_answer: typeof i.correct_answer === "string" ? i.correct_answer : JSON.stringify(i.correct_answer),
        explanation: i.explanation,
      })),
      unscored_count: 0,
    };
  }

  const labStatus = (s: string): LabSession["status"] => (s === "pending" ? "starting" : s === "running" ? "running" : "ended");
  function toLab(s: W["LabSessionOutput"], labId: string): LabSession {
    return { id: s.session_id, lab_id: labId, status: labStatus(s.status) };
  }
  function toLabDetail(s: W["LabSessionDetailOutput"]): LabSession {
    return { id: s.id, lab_id: s.lab_id, status: labStatus(s.status), expires_at: s.expires_at ?? undefined, queue_position: s.queue_position ?? undefined };
  }
  /** The checker's output becomes one line of the console-style result. */
  function toLabCheck(c: W["LabCheckOutput"]): LabCheck {
    const message =
      c.output.trim() ||
      (c.status === "passed" ? "Your environment is in the expected state." : c.status === "error" ? "Your work couldn't be checked. Try again." : "Not yet. Read the task again and try once more.");
    return { passed: c.status === "passed", checks: [{ name: c.status === "error" ? "Lab check (could not run)" : "Lab check", passed: c.status === "passed", message }] };
  }

  const toPost = (p: W["ThreadOutput"]): Post => ({ id: p.id, author: "A learner", body: p.body, created_at: p.created_at, helpful: p.helpful_count > 0, mine: false });
  const toThread = (root: W["ThreadOutput"], posts: W["ThreadOutput"][]): Thread => {
    const replies = posts.filter((p) => p.parent_id === root.id);
    return { id: root.id, module_id: root.module_id, module_title: "", title: root.title, author: "A learner", created_at: root.created_at, reply_count: replies.length, solved: replies.some((r) => r.helpful_count > 0) };
  };

  const admin = createAdminAdapter(t, all);
  const cms = createCmsAdapter(t, all);

  const client: CohortApi = {
    capabilities: DJANGO_CAPABILITIES,

    /* auth: backend order is pending account → code → verify → log in */
    otpSend: async (channel, contact, purpose) => {
      if (purpose === "reset") await t<void>("POST", "/auth/password/reset/request", { body: { identifier: contact }, noRefresh: true });
      else if (purpose === "signup")
        await t<void>("POST", "/auth/otp/send", { body: { identifier: contact, purpose: channel === "email" || isEmail(contact) ? "verify_email" : "verify_phone" }, noRefresh: true });
      else notAvailable("Text-message codes for two-factor login");
      return { sent: true, expires_in: 600 } satisfies OtpSent;
    },
    otpVerify: async (contact, code) => {
      await t<void>("POST", "/auth/otp/verify", { body: { identifier: contact, code, purpose: isEmail(contact) ? "verify_email" : "verify_phone" }, noRefresh: true });
      return { verified: true };
    },
    signup: async (body) => {
      // Birth year always, and a guardian's consent for a learner under 18 (§15.4): the API stores both.
      const profile = {
        password: body.password,
        birth_year: body.birth_year,
        occupation: body.occupation.trim(),
        ...(body.guardian ? { guardian: { name: body.guardian.name.trim(), contact: body.guardian.contact.trim(), consent: body.guardian.consent } } : {}),
      };
      try {
        await t<W["SignupResponse"]>("POST", "/auth/signup", {
          body: body.channel === "email" ? { email: body.contact, ...profile } : { phone: body.contact, ...profile },
          noRefresh: true,
        });
      } catch (e) {
        throw guardianFieldError(e);
      }
      return { sent: true, expires_in: 600 } satisfies OtpSent;
    },
    verifySignup: async (body) => {
      await t<void>("POST", "/auth/otp/verify", {
        body: { identifier: body.contact, code: body.code, purpose: body.channel === "email" ? "verify_email" : "verify_phone" },
        noRefresh: true,
      });
      const r = await t<W["TokenResponse"]>("POST", "/auth/login", { body: { identifier: body.contact, password: body.password }, noRefresh: true });
      setAccessToken(r.access);
      if (body.name.trim()) await t<W["Me"]>("PATCH", "/auth/me", { body: { name: body.name.trim() } });
      return issueSession(r.access);
    },
    login: async (contact, password, otp) => {
      if (otp && mfaToken) {
        const r = await t<W["TokenResponse"]>("POST", "/auth/login/2fa", { body: { mfa_token: mfaToken, code: otp }, noRefresh: true });
        mfaToken = null;
        return issueSession(r.access);
      }
      const r = await t<W["TokenResponse"] | W["MFAChallenge"]>("POST", "/auth/login", { body: { identifier: contact, password }, noRefresh: true });
      if ("mfa_required" in r && r.mfa_required) {
        mfaToken = r.mfa_token;
        throw new ApiRequestError(401, "TWO_FACTOR_REQUIRED", "Enter the 6-digit code from your authenticator app.");
      }
      return issueSession((r as W["TokenResponse"]).access);
    },
    logout: async () => {
      await t<void>("POST", "/auth/logout").catch(() => undefined);
      setAccessToken(null);
      resetCaches();
    },
    resetPassword: async (contact, code, password) => {
      await t<void>("POST", "/auth/password/reset/confirm", { body: { identifier: contact, code, new_password: password }, noRefresh: true });
      return { ok: true };
    },

    /* me and settings */
    me,
    updateMe: async (patch) => {
      const profile: Record<string, unknown> = {};
      if (patch.name !== undefined) profile.name = patch.name;
      if (patch.nickname !== undefined) profile.nickname = patch.nickname;
      if (patch.occupation !== undefined) profile.occupation = patch.occupation.trim();
      if (patch.timezone !== undefined) profile.timezone = patch.timezone;
      if (patch.kobi_quiet !== undefined) profile.kobi_quiet = patch.kobi_quiet;
      if (Object.keys(profile).length) await t<W["Me"]>("PATCH", "/auth/me", { body: profile });
      if (patch.leaderboard_opt_in !== undefined) {
        try {
          await t<unknown>("PUT", "/me/leaderboard-opt-in", { body: { opted_in: patch.leaderboard_opt_in } });
        } catch (e) {
          // With leaderboards switched off the API answers 404. Staying off needs nothing saved,
          // so that must not block onboarding or Settings; asking to join still reports it.
          if (!(patch.leaderboard_opt_in === false && e instanceof ApiRequestError && e.status === 404)) throw e;
        }
      }
      if (patch.portfolio_opt_in !== undefined) notAvailable("Changing your portfolio from Settings");
      return me();
    },
    /* own data (§15.4): a JSON download, and deletion that keeps only anonymised records */
    exportMyData: () => t<Record<string, unknown>>("GET", "/me/data-export"),
    deleteAccount: async (_confirm, password) => {
      await t<void>("POST", "/me/delete", { body: { password } });
      return { ok: true as const };
    },
    startTwoFactor: async (_contact, password) => {
      // The API asks for the password again before it adds an authenticator, so a stolen session can't add one.
      const r = await t<W["TwoFASetupResponse"]>("POST", "/auth/2fa/setup", { body: { password } });
      return { method: "totp", uri: r.uri, qr: r.qr };
    },
    enableTwoFactor: async (code) => {
      // The response carries 10 single-use backup codes (the OpenAPI schema says "no body"; views.py returns them).
      const r = await t<{ backup_codes?: string[] } | undefined>("POST", "/auth/2fa/confirm", { body: { code } });
      return { user: await me(), backup_codes: r?.backup_codes ?? [] };
    },
    disableTwoFactor: async (body) => {
      await t<void>("POST", "/auth/2fa/disable", { body: { password: body.password, code: body.code } });
      return me();
    },
    notifications: async () => {
      const page = await t<W["NotificationList"]>("GET", "/me/notifications", { query: { limit: 30 } });
      return page.results.map((n): AppNotification => {
        const p = (n.payload ?? {}) as Record<string, unknown>;
        const str = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : undefined);
        return { id: n.id, type: n.type, title: str("title") ?? str("subject") ?? humanise(n.template || n.type), body: str("body") ?? str("text") ?? "", at: n.created_at, read: !n.unread, href: str("link") ?? str("url") };
      });
    },
    markNotificationsRead: async (ids) => {
      if (ids?.length) await Promise.all(ids.map((id) => t<unknown>("POST", `/me/notifications/${id}/read`)));
      else await t<void>("POST", "/me/notifications/read-all");
      return { ok: true };
    },
    notificationPrefs: async () => {
      const p = await t<W["NotificationPreference"]>("GET", "/me/notification-preferences");
      const channels = (p.channels ?? {}) as Record<string, boolean>;
      // The backend stores one switch per channel, not per message type.
      return [
        {
          type: "all",
          label: "Optional messages",
          essential: false,
          channels: Object.fromEntries((["in_app", "email", "whatsapp", "sms", "push"] as const).map((c) => [c, channels[c] ?? true])),
        },
      ] satisfies NotificationPreference[];
    },
    saveNotificationPrefs: async (prefs) => {
      const row = prefs.find((p) => !p.essential) ?? prefs[0];
      await t<unknown>("PUT", "/me/notification-preferences", { body: { channels: row?.channels ?? {} } });
      return client.notificationPrefs();
    },

    /* onboarding: POST /me/onboarding is still planned, so recommend from the published catalogue */
    submitOnboarding: async (answers) => {
      const list = await tracks();
      if (!list.length) notAvailable("A published track");
      const pick = list.find((tr) => tr.slug === answers.goal) ?? list[0]!;
      const [detail, cohorts] = await Promise.all([trackDetail(pick.slug), all<W["CatalogueCohortOutput"]>(`/tracks/${pick.slug}/cohorts`, 2).catch(() => [])]);
      const hours = answers.weekly_hours === "lt5" ? "about 4 hours" : answers.weekly_hours === "5to10" ? "about 7 hours" : "10 hours or more";
      const rec: Recommendation = {
        track_slug: pick.slug,
        track_name: pick.name,
        track_open: true,
        level_name: detail.levels[0]?.name ?? "",
        reason: answers.goal === pick.slug ? `You chose ${pick.name}.` : `${pick.name} is open now.`,
        weekly_plan: `Plan for ${hours} a week. Learn at your own pace; the cohort schedule is a suggestion.`,
        cohorts: cohorts.map((c) => ({ id: c.id, name: c.name, track_slug: pick.slug, start_date: c.start_date })),
      };
      return rec;
    },
    enroll: async (body) => {
      const tr = (await tracks()).find((x) => x.slug === body.track_slug) ?? (await trackDetail(body.track_slug));
      const e = await t<W["EnrollmentOutput"]>("POST", "/enrollments", { body: { track_id: tr.id, cohort_id: body.cohort_id || null } });
      enrollmentsP = null;
      return toEnrollment(e);
    },

    /* catalogue and learning */
    listTracks: async () =>
      (await tracks()).map((tr): Track => ({ id: tr.id, slug: tr.slug, name: tr.name, flagship_exam_code: tr.flagship_exam_code, summary: "", status: "open", levels: [] })),
    getTrack: async (slug) => {
      const d = await trackDetail(slug);
      const enr = await currentEnrollment().catch(() => null);
      const next = enr && enr.track_id === d.id ? await t<Ok<"learning_resume">>("GET", `/me/enrollments/${enr.id}/next`).catch(() => null) : null;
      const levels: LevelSummary[] = d.levels.map((lv, i) => ({
        id: lv.id,
        order: lv.order,
        name: lv.name,
        duration_weeks: lv.duration_weeks,
        // Per-level progress isn't in the API yet: show the first level as current.
        percent: i === 0 ? Math.round(next?.level_percent ?? 0) : 0,
        status: "current",
      }));
      return { id: d.id, slug: d.slug, name: d.name, flagship_exam_code: d.flagship_exam_code, summary: "", status: "open", levels };
    },
    getLevelOutline: async (levelId) => {
      const o = await outline(levelId);
      const tr = await trackById(o.level.track_id);
      const enr = await currentEnrollment().catch(() => null);
      const next = enr ? await t<Ok<"learning_resume">>("GET", `/me/enrollments/${enr.id}/next`).catch(() => null) : null;
      const level: LevelSummary = { id: o.level.id, order: o.level.order, name: o.level.name, duration_weeks: o.level.duration_weeks, percent: Math.round(next?.level_percent ?? 0), status: "current" };
      // The outline has no per-unit progress, but the backend only unlocks a unit once every earlier
      // unit in the track is complete. So everything before the last unlocked unit is complete.
      const ordered = o.modules
        .slice()
        .sort((a, b) => a.order - b.order)
        .flatMap((m) => o.units.filter((u) => u.module_id === m.id).sort((a, b) => a.order - b.order));
      let lastOpen = -1;
      ordered.forEach((u, i) => {
        if (!u.locked) lastOpen = i;
      });
      const trackDone = next !== null && next.unit_id === null && next.track_percent >= 100;
      const statusOf = (unitId: string): ProgressStatus => {
        // The backend sends each unit's own status; older servers didn't, so infer it then.
        const own = ordered.find((u) => u.id === unitId)?.status;
        if (own) return own;
        const i = ordered.findIndex((u) => u.id === unitId);
        if (trackDone || (i >= 0 && i < lastOpen)) return "completed";
        return unitId === next?.unit_id ? "in_progress" : "not_started";
      };
      const result: LevelOutline = {
        level,
        track_slug: tr?.slug ?? "",
        modules: o.modules.map((m) => {
          const mu = o.units.filter((u) => u.module_id === m.id).sort((a, b) => a.order - b.order);
          const current = mu.some((u) => u.id === next?.unit_id);
          return {
            id: m.id,
            order: m.order,
            week_number: m.week_number,
            title: m.title,
            percent: current ? Math.round(next?.module_percent ?? 0) : 0,
            status: mu.length && mu.every((u) => u.locked) ? "locked" : mu.length && mu.every((u) => statusOf(u.id) === "completed") ? "completed" : "current",
            objectives: [...new Set(mu.flatMap((u) => u.objective_codes))],
            units: mu.map((u) => ({
              id: u.id,
              order: u.order,
              type: unitType(u.type),
              title: u.title,
              minutes: 0,
              status: statusOf(u.id),
              locked: u.locked,
              objective_tags: u.objective_codes,
              viewed: u.viewed ?? statusOf(u.id) === "completed",
              passed: u.passed ?? statusOf(u.id) === "completed",
              best_score: u.best_score ?? null,
            })),
          };
        }),
      };
      return result;
    },
    listEnrollments: async () => Promise.all((await enrollments()).map(toEnrollment)),
    getNext: async (enrollmentId) => {
      const r = await t<Ok<"learning_resume">>("GET", `/me/enrollments/${enrollmentId}/next`);
      if (!r.unit_id) throw new ApiRequestError(404, "NOTHING_TO_RESUME", r.track_percent >= 100 ? "You've finished every unit in this track." : "Nothing is unlocked to continue yet.");
      const u = await unit(r.unit_id);
      const where = await locateModule(u.module_id).catch(() => null);
      const next: NextUnit = {
        unit_id: u.id,
        unit_title: u.title,
        unit_type: unitType(u.type),
        module_title: where?.outline.modules.find((m) => m.id === u.module_id)?.title ?? "",
        level_name: where?.level.name ?? "",
      };
      return next;
    },
    getUnit: async (unitId) => {
      const u = await unit(unitId);
      const where = await locateModule(u.module_id).catch(() => null);
      const ordered = where ? where.outline.modules.flatMap((m) => where.outline.units.filter((x) => x.module_id === m.id).sort((a, b) => a.order - b.order)) : [];
      const idx = ordered.findIndex((x) => x.id === u.id);
      const type = unitType(u.type);
      const detail: UnitDetail = {
        id: u.id,
        module_id: u.module_id,
        level_id: where?.level.id ?? "",
        track_slug: where?.track.slug ?? "",
        type,
        title: u.title,
        version_id: u.unit_version_id,
        status: u.status ?? "in_progress",
        prev_unit_id: idx > 0 ? ordered[idx - 1]!.id : null,
        next_unit_id: idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1]!.id : null,
        module_title: where?.outline.modules.find((m) => m.id === u.module_id)?.title ?? "",
        module_percent: 0,
        blocks: u.blocks.map(toBlock),
        check_questions: u.check_questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options.map((o) => ({ id: o, text: o })) })),
      };
      const instructions: Block[] = u.instructions ? [{ type: "text", text: u.instructions }] : [];
      if (type === "practice") {
        const starter = (u.starter_code ?? {}) as Partial<Record<Language, string>>;
        detail.practice = {
          instructions,
          languages: Object.keys(starter) as Language[],
          starter,
          sample_tests: [],
          hint_count: u.hint_count ?? 0,
          revealed_hints: [...(u.revealed_hints ?? [])].sort((a, b) => a.n - b.n).map((h) => h.text),
          limits: { cpu_seconds: 2, memory_mb: 256 },
        };
      }
      if (type === "lab")
        detail.lab = {
          kind: u.lab_type === "sql" ? "sql" : "terminal",
          instructions,
          time_limit_minutes: Math.round((u.time_limit_seconds ?? 3600) / 60),
          estimated_data_mb: Math.round((u.estimated_data_bytes ?? 0) / 1e6),
        };
      if (type === "project") detail.project = toBrief(u.instructions ?? "", u.rubric);
      // Quiz and exam units open the exam blueprint the backend links them to (§4).
      if ((type === "quiz" || type === "mock_exam") && u.blueprint_id) detail.exam = { blueprint_id: u.blueprint_id };
      return detail;
    },
    completeUnit: async (unitId, body): Promise<CompleteUnitResult> => {
      const [enr, u] = await Promise.all([requireEnrollment(), unit(unitId)]);
      try {
        await t<W["ProgressOutput"]>("POST", `/units/${unitId}/complete`, {
          body: {
            enrollment_id: enr.id,
            unit_version_id: u.unit_version_id,
            reached_end: body.reached_end,
            check_answers: Object.entries(body.check_answers).map(([question_id, answer]) => ({ question_id, answer: [answer] })),
          },
        });
        progressChanged();
        return { completed: true, incorrect: [], xp_awarded: 0 };
      } catch (e) {
        if (e instanceof ApiRequestError && e.code === "LESSON_CHECKS_INCORRECT") {
          progressChanged(); // the lesson now counts as viewed, not passed
          // The backend doesn't say which check was wrong; ask the learner to look at each one again.
          const wrong = Array.isArray(e.details?.incorrect) ? (e.details.incorrect as string[]) : u.check_questions.map((q) => q.id);
          return { completed: false, incorrect: wrong, xp_awarded: 0 };
        }
        throw e;
      }
    },
    // Hints are revealed one at a time and counted on the server (§3.2, §7.1).
    revealHint: async (unitId, n) => {
      const h = await t<Ok<"code_hint_reveal">>("POST", `/units/${unitId}/hints/${n}`);
      return { n: h.n, text: h.text };
    },

    /* access (§6) */
    access: async () => toAccess(await t<W["AccessSummary"]>("GET", "/me/access")),
    pause: async (days) => toAccess(await t<W["AccessSummary"]>("POST", "/me/access/pause", { body: { enrollment: (await requireEnrollment()).id, days } })),
    resume: async () => toAccess(await t<W["AccessSummary"]>("POST", "/me/access/resume", { body: { enrollment: (await requireEnrollment()).id } })),
    startComeback: async () => toAccess(await t<W["AccessSummary"]>("POST", "/me/access/comeback", { body: { enrollment: (await requireEnrollment()).id } })),

    /* payments (§8.1): paid only after the backend has verified the provider's webhook */
    plans: async () => (await all<W["PlanOutput"]>("/payments/plans", 2)).map(toPlan),
    createPaymentIntent: async (body, idempotencyKey) => {
      const enr = await requireEnrollment();
      if (body.channel === "momo" && !body.network) throw new ApiRequestError(400, "NETWORK_REQUIRED", "Choose your mobile money network.", { field: "network" });
      const queued = await t<Ok<"payments_intent_create">>("POST", "/payments/intents", {
        body: { enrollment_id: enr.id, plan_code: body.plan_id, channel: body.channel === "momo" ? "mobile_money" : "card", ...(body.phone ? { phone: body.phone } : {}) },
        idempotencyKey,
      });
      const id = queued.job_id;
      let intent = await t<W["IntentStatusOutput"]>("GET", `/payments/intents/${id}`);
      intentIds.set(intent.reference, id);
      if (body.channel !== "momo") return toIntent(intent, body.plan_id);
      // The intent exists as soon as it is queued; the charge sends the prompt to the phone.
      // Repeating the same intent replays the first charge, so a retry never charges twice.
      const charge = await t<W["MobileMoneyChargeOutput"]>("POST", `/payments/intents/${id}/mobile-money`, { body: { phone: body.phone ?? "", provider: body.network } });
      intent = { ...intent, status: charge.status };
      return toIntent(intent, body.plan_id, charge);
    },
    getPayment: async (reference) => toIntent(await t<W["IntentStatusOutput"]>("GET", `/payments/intents/${await intentId(reference)}`)),
    checkPayment: async (reference) => toIntent(await t<W["IntentStatusOutput"]>("POST", `/payments/intents/${await intentId(reference)}/verify`)),
    submitPaymentCode: async (reference, code) => {
      const id = await intentId(reference);
      const result = await t<W["MobileMoneyChargeOutput"]>("POST", `/payments/intents/${id}/mobile-money/otp`, { body: { otp: code } });
      const intent = await t<W["IntentStatusOutput"]>("GET", `/payments/intents/${id}`);
      return toIntent(intent, undefined, result);
    },
    myPayments: async () => (await all<W["PaymentOutput"]>("/me/payments", 5)).map(toPayment),

    /* code runner (§14): run and submit are queued jobs, polled for their result */
    runnerHealth: async () => {
      const r = await t<W["RunnerStatus"]>("GET", "/runner/status");
      const status = r.status === "ok" || r.status === "degraded" || r.status === "down" ? r.status : "ok";
      return { status, queue_seconds: 0 };
    },
    runOnServer: async (unitId, body): Promise<RunResult> => {
      const job = await t<W["JobAccepted"]>("POST", `/units/${unitId}/run`, { body });
      for (let i = 0; i < 40; i++) {
        await sleep(i < 5 ? 500 : 1000);
        const r = await t<Ok<"run_results_retrieve">>("GET", `/run-results/${job.job_id}`);
        if (r.status === "pending" || r.status === "queued") continue;
        const results = r.results ?? [];
        return {
          status: r.status === "failed" ? "failed" : "done",
          stdout: results.map((x) => x.stdout).filter(Boolean).join("\n"),
          stderr: [r.error, ...results.map((x) => x.stderr || x.compile_output)].filter(Boolean).join("\n"),
          tests: results.map((x, n): TestResult => ({ test_id: String(n), name: x.name, passed: x.passed, actual: x.stdout, runtime_ms: Math.round(Number(x.time ?? 0) * 1000), error: x.message || undefined })),
        };
      }
      return { status: "queued", tests: [] };
    },
    submitCode: async (unitId, body) => {
      const job = await t<W["JobAccepted"]>("POST", `/units/${unitId}/submit`, { body: { language: body.language, code: body.code } });
      submissionUnits.set(job.job_id, unitId);
      return { id: job.job_id, status: "queued" as const };
    },
    getSubmission: async (id): Promise<Submission> => {
      const r = await t<Ok<"code_submission_retrieve">>("GET", `/submit-results/${id}`);
      const status: JobStatus = r.status === "pending" || r.status === "queued" ? "queued" : r.status === "failed" ? "failed" : "done";
      return {
        id,
        unit_id: submissionUnits.get(id) ?? "",
        language: (r.language ?? "python") as Language,
        code: "",
        status,
        passed: status === "done" ? !!r.passed : null,
        tests: (r.results ?? []).map((x, n) => ({
          test_id: String(n),
          name: x.name ?? `Hidden test ${n + 1}`,
          passed: x.passed,
          actual: x.visible ? x.stdout : undefined,
          runtime_ms: Math.round(Number(x.time ?? 0) * 1000),
          error: x.visible ? x.message || x.stderr || undefined : undefined,
          hidden: !x.visible,
        })),
        hints_used: r.hints_used ?? 0,
        created_at: nowIso(),
      };
    },
    listSubmissions: () => notAvailable("Submission history"),
    getDraft: async (unitId): Promise<CodeDraft | null> => {
      try {
        const d = await t<W["Draft"]>("GET", `/units/${unitId}/draft`);
        return { unit_id: unitId, language: d.language as Language, code: d.code, saved_at: nowIso() };
      } catch (e) {
        if (e instanceof ApiRequestError && e.status === 404) return null;
        throw e;
      }
    },
    saveDraft: async (unitId, body) => {
      const d = await t<W["Draft"]>("PUT", `/units/${unitId}/draft`, { body });
      return { unit_id: unitId, language: d.language as Language, code: d.code, saved_at: nowIso() };
    },

    /* exam engine (§4) */
    exam: async (blueprintId): Promise<ExamInfo> => {
      const b = await examDetail(blueprintId);
      if (!b) throw new ApiRequestError(404, "NOT_FOUND", "This exam isn't available.");
      const mine = b.mine;
      return {
        id: b.id,
        kind: b.kind,
        title: b.title || examTitle(b.kind, b.exam_code),
        exam_code: b.exam_code,
        question_count: b.length,
        time_limit_minutes: b.time_limit ? Math.round(b.time_limit / 60) : null,
        pass_mark: Math.round(Number(b.pass_mark)),
        attempts_allowed: b.max_attempts || null,
        attempts_used: mine?.attempts_used ?? 0,
        cooldown_hours: b.cooldown_hours,
        next_attempt_at: null,
        allow_flag: b.allow_flagging,
        show_answers: b.kind !== "certification",
        proctored: b.proctored,
        windows: [],
        open_now: true,
        domains: [],
        in_progress_attempt_id: mine?.in_progress_attempt_id ?? null,
        extra_time_percent: 0,
        best_score: mine?.best_score ?? null,
        passed: mine?.passed ?? false,
      };
    },
    idCheck: async (): Promise<{ status: IdCheckStatus }> => {
      try {
        return { status: (await t<W["IdentityCheck"]>("GET", "/me/identity-checks")).status };
      } catch (e) {
        if (e instanceof ApiRequestError && e.status === 404) return { status: "none" };
        throw e;
      }
    },
    submitIdCheck: async (_blueprintId, body) => {
      const form = new FormData();
      form.append("id_photo", await toBlob(body.id_photo), "id-photo.jpg");
      form.append("selfie", await toBlob(body.selfie), "selfie.jpg");
      return { status: (await t<W["IdentityCheck"]>("POST", "/me/identity-checks", { form })).status };
    },
    startAttempt: async (blueprintId) => {
      const b = await examSummary(blueprintId).catch(() => null);
      const r = await t<WithStatus<AttemptWire>>("POST", `/exams/${blueprintId}/attempts`, { body: {}, withStatus: true });
      rememberAttempt(r.data, b ? Number(b.pass_mark) : 0);
      return toAttemptStart(r.data, r.status === 200);
    },
    attempt: async (attemptId): Promise<AttemptState> => {
      const { attempt: a } = await t<W["AttemptDetail"]>("GET", `/attempts/${attemptId}`);
      rememberAttempt(a);
      return {
        id: a.id,
        blueprint_id: a.blueprint_id,
        kind: a.kind as ExamKind,
        status: a.status === "in_progress" ? "in_progress" : "submitted",
        total: a.total_items,
        deadline_at: plusSeconds(a.remaining_seconds),
        server_now: nowIso(),
        answered: a.navigator.filter((x) => x.answered).map((x) => x.n),
        flagged: a.navigator.filter((x) => x.flagged).map((x) => x.n),
      };
    },
    attemptItem: async (attemptId, n): Promise<AttemptItem> => {
      const i = await t<W["AttemptItemView"]>("GET", `/attempts/${attemptId}/items/${n}`);
      return { n: i.n, total: i.total, domain: "", question: toQuestion(i), response: fromWireResponse(i.response), flagged: i.flagged };
    },
    saveAnswer: async (attemptId, n, body) => {
      await t<W["AttemptItemView"]>("PUT", `/attempts/${attemptId}/items/${n}`, { body: { response: toWireResponse(body.response), flagged: body.flagged } });
      return { saved_at: nowIso() };
    },
    submitAttempt: async (attemptId, idempotencyKey) => {
      const r = await t<ResultWire>("POST", `/attempts/${attemptId}/submit`, { body: {}, idempotencyKey });
      // A pass completes the quiz unit and unlocks the next one; any attempt marks it viewed.
      // The server records that in the background; reading the unit settles it right away.
      progressChanged();
      const bp = attempts.get(attemptId)?.blueprint_id;
      const unitId = bp ? (await examDetail(bp).catch(() => null))?.unit_id : null;
      if (unitId) await unit(unitId).catch(() => null);
      progressChanged();
      return toResult(attemptId, r);
    },
    attemptResult: async (attemptId) => {
      const d = await t<W["AttemptDetail"]>("GET", `/attempts/${attemptId}`);
      rememberAttempt(d.attempt);
      if (!d.result) throw new ApiRequestError(409, "RESULT_NOT_READY", "Your result isn't ready yet.");
      return toResult(attemptId, d.result);
    },
    proctorEvent: async (attemptId, body) => {
      const form = new FormData();
      form.append("type", PROCTOR[body.type] ?? body.type);
      if (body.image) form.append("image", await toBlob(body.image), "snapshot.jpg");
      await t<unknown>("POST", `/attempts/${attemptId}/proctor-events`, { form });
      const meta = attempts.get(attemptId);
      if (meta && body.type !== "snapshot") meta.flags += 1;
      return { flags: meta?.flags ?? 0 };
    },

    /* readiness (§5.1) */
    readiness: async (examCode): Promise<Readiness> => {
      const [r, exams, official] = await Promise.all([
        t<W["Readiness"]>("GET", `/me/readiness/${examCode}`),
        all<W["ExamSummary"]>("/exams", 3).catch(() => []),
        all<W["OfficialResult"]>("/me/official-results", 1).catch(() => []),
      ]);
      const req = (k: string) => r.requirements.find((x) => x.key === k);
      const projects = req("projects");
      const mocks = req("mocks");
      const domains = req("domains");
      const latest = domains && typeof domains.current === "object" && domains.current ? (domains.current as Record<string, number>) : null;
      const off = official.filter((o) => o.exam_code === examCode).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      return {
        exam_code: r.exam_code,
        exam_name: r.exam_code,
        ready: r.gate_status === "ready",
        gate: {
          projects: { approved: Number(projects?.current ?? 0), total: Number(projects?.target ?? 0), met: !!projects?.met },
          mocks: {
            qualifying: [],
            needed: Number(mocks?.target ?? 2),
            min_score: 85,
            min_gap_days: mocks?.days_apart ?? 7,
            met: !!mocks?.met,
          },
          domains: {
            threshold: Number(domains?.target ?? 75),
            latest: latest ? Object.entries(latest).map(([code, score]) => ({ code, name: code, score: Math.round(score) })) : null,
            met: !!domains?.met,
          },
        },
        mastery: Object.entries(r.domain_mastery).map(([code, m]) => ({ code, name: code, score: Math.round(m.percent), seen: m.questions })),
        practise_next: r.practise_next.map((p) => ({ objective: p.objective, description: `${Math.round(p.percent)}% over ${p.questions} questions`, unit_id: "", unit_title: "" })),
        mock_history: r.mock_history.map((h) => ({ date: h.submitted_at, score: Math.round(h.score) })),
        mock_blueprint_id: exams.find((e) => e.kind === "mock" && e.exam_code === examCode)?.id ?? "",
        certification_blueprint_id: exams.find((e) => e.kind === "certification" && e.exam_code === examCode)?.id ?? "",
        official_result: off ? { passed: off.passed, score: off.score === null ? null : Number(off.score), status: off.status === "verified" ? "verified" : "pending_verification" } : null,
      };
    },
    reportOfficialResult: async (body) => {
      if (!body.evidence) notAvailable("Sending a result without the score report");
      const form = new FormData();
      form.append("exam_code", body.exam_code);
      form.append("passed", String(body.passed));
      if (body.score !== null) form.append("score", String(body.score));
      form.append("evidence", body.evidence, body.evidence_name);
      await t<W["OfficialResult"]>("POST", "/me/official-results", { form });
      return { ok: true };
    },

    /* gamification (§7) */
    myXp: async (): Promise<XpSummary> => {
      const [x, history] = await Promise.all([t<Ok<"gamification_xp">>("GET", "/me/xp"), t<Paged<W["XPEntryOutput"]>>("GET", "/me/xp/history", { query: { limit: 50 } })]);
      return { total: x.total, this_week: x.weekly_total ?? 0, ledger: history.results.map((e) => ({ id: e.id, amount: e.amount, reason: e.reason, at: e.at })) };
    },
    myBadges: async () => {
      const earned = await all<W["BadgeOutput"]>("/me/badges", 3);
      // Only earned badges are listed; the API has no catalogue of badges still to earn, or earned dates.
      return { earned: earned.map((b): Badge => ({ id: b.slug, name: b.name, family: "milestone", description: "", earned_at: null, progress: null })), locked: [] };
    },
    myStreak: async (): Promise<StreakInfo> => {
      const s = await t<Ok<"gamification_streak">>("GET", "/me/streak");
      return { current: s.daily, longest: s.daily, weekly_current: s.weekly, active_days: [], repair_available: s.repair_available, frozen: s.frozen };
    },
    leaderboard: async (cohortId): Promise<Leaderboard> => {
      const b = await t<Ok<"gamification_leaderboard">>("GET", `/cohorts/${cohortId}/leaderboard`);
      const self = b.neighbours.find((n) => n.is_self);
      const around = b.neighbours.map((n) => ({ rank: n.rank, name: n.display_name, xp: n.xp, me: n.is_self }));
      const enr = (await enrollments().catch(() => [])).find((e) => e.cohort_id === cohortId);
      const cohort_name = enr ? (await toEnrollment(enr).catch(() => null))?.cohort_name ?? "" : "";
      // Opted-out learners get no neighbours and no own score, so read this week's XP directly.
      const xp = self?.xp ?? (await t<Ok<"gamification_xp">>("GET", "/me/xp").catch(() => null))?.weekly_total ?? 0;
      // The API doesn't say how many learners are ranked; 0 means "not known".
      return { cohort_name, week_starts: b.week_start, opted_in: b.opted_in, size: 0, me: { rank: b.own_rank ?? 0, xp }, top: [], around };
    },

    /* certificates and portfolio (§5.2) */
    myCertificates: async () =>
      (await all<W["CertificateOutput"]>("/me/certificates", 3)).map(
        (c): Certificate => ({
          id: c.id,
          public_id: c.public_id,
          kind: c.kind,
          title: `${c.kind === "exam" ? "Exam" : c.kind === "track" ? "Track" : "Level"} certificate${c.exam_code ? ` · ${c.exam_code}` : ""}`,
          learner_name: "",
          issued_at: c.issued_at,
          status: c.status,
          revoked_at: null,
          exam_code: c.exam_code,
          objectives: [],
          projects: [],
        }),
      ),
    verifyCertificate: async (publicId): Promise<Certificate> => {
      const v = await t<W["VerificationOutput"]>("GET", `/verify/${encodeURIComponent(publicId)}`, { noRefresh: true });
      return {
        id: v.public_id,
        public_id: v.public_id,
        kind: "level",
        title: v.title,
        learner_name: v.learner_name,
        issued_at: v.issued_at,
        status: v.status === "revoked" ? "revoked" : "valid",
        revoked_at: null,
        exam_code: "",
        objectives: v.aligned_objectives,
        projects: [],
      };
    },
    certificatePdf: async (id) => {
      // 202 while the PDF is generated; then a redirect to a short-lived signed link.
      for (let i = 0; i < 10; i++) {
        const r = await t<WithStatus<unknown>>("GET", `/certificates/${id}/pdf`, { withStatus: true });
        if (r.status !== 202 && r.url) return { url: r.url };
        if (r.status !== 202) break;
        await sleep(1500);
      }
      throw new ApiRequestError(503, "PDF_NOT_READY", "Your PDF is still being made. Try again in a minute.");
    },
    portfolio: async (handle): Promise<Portfolio> => {
      const p = await t<W["PortfolioOutput"]>("GET", `/portfolios/${encodeURIComponent(handle)}`, { noRefresh: true });
      return {
        name: p.learner_name,
        handle: p.slug,
        projects: p.projects.map((x) => ({ title: x.title, repo_url: x.repo_url, live_url: x.live_url || undefined, approved_at: "" })),
        certificates: p.certificates.map((c) => ({
          id: c.public_id,
          public_id: c.public_id,
          kind: "level",
          title: c.title,
          learner_name: c.learner_name,
          issued_at: c.issued_at,
          status: c.status === "revoked" ? "revoked" : "valid",
          revoked_at: null,
          exam_code: "",
          objectives: c.aligned_objectives,
          projects: [],
        })),
      };
    },

    /* community (§19.1): one list of posts per module; replies point at their root */
    threads: async (moduleId) => {
      const posts = await all<W["ThreadOutput"]>(`/modules/${moduleId}/threads`, 5);
      return posts.filter((p) => !p.parent_id).map((root) => toThread(root, posts));
    },
    createThread: async (moduleId, body) => {
      const p = await t<W["ThreadOutput"]>("POST", `/modules/${moduleId}/threads`, { body: { title: body.title, body: body.body } });
      return toThread(p, []);
    },
    thread: async (threadId): Promise<ThreadDetail> => {
      const root = await t<W["ThreadOutput"]>("GET", `/threads/${threadId}`);
      const posts = await all<W["ThreadOutput"]>(`/modules/${root.module_id}/threads`, 5);
      return { thread: toThread(root, posts), question: toPost(root), replies: posts.filter((p) => p.parent_id === root.id).map(toPost), can_mark_helpful: true };
    },
    reply: async (threadId, body) => {
      const root = await t<W["ThreadOutput"]>("GET", `/threads/${threadId}`);
      return toPost(await t<W["ThreadOutput"]>("POST", `/modules/${root.module_id}/threads`, { body: { body, parent_id: threadId } }));
    },
    markHelpful: async (postId) => {
      await t<unknown>("POST", `/threads/${postId}/helpful`, { body: {} });
      return { id: postId, author: "", body: "", created_at: nowIso(), helpful: true, mine: false };
    },

    /* projects (§3.4) */
    submitProject: async (unitId, body) => {
      if (body.video_url) notAvailable("Video submissions");
      const [enr, u] = await Promise.all([requireEnrollment(), unit(unitId)]);
      const p = await t<W["ProjectOutput"]>("POST", `/units/${unitId}/projects`, {
        body: { enrollment_id: enr.id, unit_version_id: u.unit_version_id, repo_url: body.repo_url, live_url: body.live_url ?? "", writeup: body.writeup ?? "" },
        idempotencyKey: newKey(),
      });
      return toProject(p, u.title);
    },
    listMyProjects: async () => {
      const list = await all<W["ProjectOutput"]>("/me/projects", 3);
      const titles = new Map(await Promise.all([...new Set(list.map((p) => p.unit_id))].map(async (id) => [id, (await unit(id).catch(() => null))?.title ?? ""] as const)));
      return list.map((p) => toProject(p, titles.get(p.unit_id) ?? ""));
    },

    /* labs (§3.3): start, terminal, Check my work (runs on the lab host, polled), end */
    startLab: async (labId) => {
      const [enr, u] = await Promise.all([requireEnrollment(), unit(labId)]);
      const s = await t<W["LabSessionOutput"]>("POST", `/labs/${labId}/sessions`, { body: { enrollment_id: enr.id, unit_version_id: u.unit_version_id } });
      return toLab(s, labId);
    },
    getLabSession: async (sessionId) => toLabDetail(await t<W["LabSessionDetailOutput"]>("GET", `/labs/sessions/${sessionId}`)),
    checkLab: async (sessionId) => {
      const job = await t<W["LabCheckAcceptedOutput"]>("POST", `/labs/sessions/${sessionId}/check`);
      // The checker runs on the lab host; poll the session until this check has a result.
      for (let i = 0; i < 90; i++) {
        await new Promise((r) => setTimeout(r, i < 5 ? 600 : 1500));
        const s = await t<W["LabSessionDetailOutput"]>("GET", `/labs/sessions/${sessionId}`);
        const c = s.last_check;
        if (c && c.id === job.job_id && c.status !== "queued" && c.status !== "running") {
          if (c.status === "passed") progressChanged();
          return toLabCheck(c);
        }
      }
      throw new ApiRequestError(504, "LAB_CHECK_TIMEOUT", "Checking took too long. Try again.");
    },
    openLabTerminal: async (sessionId) => {
      const r = await t<W["TerminalTokenOutput"]>("POST", `/labs/sessions/${sessionId}/terminal-token`);
      return { url: r.websocket_url, token: r.session_token };
    },
    endLab: async (sessionId) => {
      await t<void>("DELETE", `/labs/sessions/${sessionId}`);
    },

    /* mentor (§9.2) */
    mentorQueue: async () => {
      mentorQueueCache = await all<W["MentorQueueOutput"]>("/mentor/queue", 5);
      return mentorQueueCache.map(
        (q): MentorQueueItem => ({
          submission_id: q.id,
          learner_name: "Learner",
          track_name: "",
          project_title: q.brief.split("\n")[0]?.slice(0, 80) || "Project",
          attempt: q.attempt,
          waiting_days: Math.floor((Date.now() - Date.parse(q.created_at)) / 86_400_000),
          second_review: q.review_stage === "secondary",
        }),
      );
    },
    mentorReview: async (submissionId) => {
      if (!mentorQueueCache.some((q) => q.id === submissionId)) await client.mentorQueue();
      const q = mentorQueueCache.find((x) => x.id === submissionId);
      if (!q) throw new ApiRequestError(404, "NOT_FOUND", "This review isn't in your queue.");
      return { submission: toProject(q, q.brief.split("\n")[0] ?? ""), brief: toBrief(q.brief, q.rubric) };
    },
    postReview: async (body) => {
      const comments = Object.entries(body.criterion_comments)
        .filter(([, c]) => c.trim())
        .map(([k, c]) => `${humanise(k)}: ${c.trim()}`);
      const r = await t<W["ReviewOutput"]>("POST", "/mentor/reviews", {
        body: {
          submission_id: body.submission_id,
          rubric_scores: body.rubric_scores,
          feedback: [body.feedback.trim(), ...comments].filter(Boolean).join("\n\n"),
          outcome: body.outcome === "approve" ? "approved" : "changes_requested",
        },
      });
      return toReview(r);
    },
    mentorStats: () => notAvailable("Mentor stats"),

    /* admin (§9.3): see django-admin.ts */
    adminResource: admin.adminResource,
    adminAction: admin.adminAction,
    adminAudit: admin.adminAudit,
    setupTwoFactorWithToken: admin.setupTwoFactorWithToken,
    confirmTwoFactorWithToken: admin.confirmTwoFactorWithToken,

    /* CMS (§9.1): separate lesson, practice, lab and question builders; see django-cms.ts */
    ...cms,
  };
  return client;
}
