/*
 * Types mirroring the spec data model (§12) and endpoints (§13.2).
 * When Nana Yaw's drf-spectacular schema lands, regenerate these from OpenAPI
 * and keep the function names in client.ts so screens don't change.
 */

export type UUID = string;
export type ISODate = string;

export type Role = "learner" | "mentor" | "author" | "admin" | "sponsor" | "super_admin";

export interface ApiError {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

export interface Page<T> {
  results: T[];
  next: string | null;
}

/* ---------- Auth / me ---------- */
export interface Me {
  id: UUID;
  name: string;
  /** What Kobi calls the learner and the name on the cohort leaderboard. Empty until they pick one in onboarding. */
  nickname: string;
  email: string;
  phone?: string;
  occupation?: string;
  timezone: string;
  roles: Array<{ role: Role; scope?: string }>;
  xp_total: number;
  streak_days: number;
  kobi_quiet: boolean;
  /** False until the onboarding quiz and first enrollment are done (§19.1). */
  onboarded: boolean;
  leaderboard_opt_in: boolean;
  portfolio_opt_in: boolean;
  portfolio_handle: string;
  two_factor_enabled: boolean;
}

export type MePatch = Partial<Pick<Me, "name" | "nickname" | "occupation" | "timezone" | "kobi_quiet" | "leaderboard_opt_in" | "portfolio_opt_in">>;

/* ---------- Auth (§13.2, §15.3, §15.4) ---------- */
export type ContactChannel = "email" | "sms";
export interface OtpSent {
  sent: true;
  expires_in: number;
  /** Mock mode only: the demo code. The real API never returns it. */
  demo_code?: string;
}
export interface AuthResult {
  access: string;
  user: Me;
}
export interface SignupBody {
  channel: ContactChannel;
  contact: string;
  name: string;
  occupation: string;
  password: string;
  birth_year: number;
  /** Required when the learner is under 18 (§15.4). */
  guardian?: { name: string; contact: string; consent: boolean };
  accepted_terms: boolean;
}

export interface VerifySignupBody {
  channel: ContactChannel;
  contact: string;
  code: string;
  password: string;
  name: string;
}
/** Two-factor setup: a code by SMS (mock) or an authenticator app (Django: TOTP with a QR code). */
export type TwoFactorStart = { method: "sms"; demo_code?: string } | { method: "totp"; uri: string; qr: string };

/**
 * What the connected API supports. Screens hide controls the API can't back yet, instead of
 * showing a control that silently does nothing. The mock supports everything.
 */
export interface Capabilities {
  /** Demo-only helpers such as printed OTP codes. */
  demo: boolean;
  /** Occupation, birth year and guardian consent are stored with the account. */
  profileExtras: boolean;
  /** The learner can read and change their own portfolio from Settings. */
  portfolioToggle: boolean;
  /** Plans, payment status and payment history can be read. */
  billing: boolean;
  dataExport: boolean;
  accountDeletion: boolean;
  /** Code hints revealed by the server, and submission history. */
  hints: boolean;
  submissionHistory: boolean;
  labCheck: boolean;
  /** Community posts carry author names. */
  authorNames: boolean;
  /** How two-factor login codes arrive. */
  twoFactor: "sms" | "totp";
}

/* ---------- Onboarding and enrollment (§19.1) ---------- */
export interface OnboardingAnswers {
  goal: string; // a track slug, or "unsure"
  experience: "none" | "some" | "working";
  weekly_hours: "lt5" | "5to10" | "gt10";
}
export interface CohortOption {
  id: UUID;
  name: string;
  track_slug: string;
  start_date: ISODate;
}
export interface Recommendation {
  track_slug: string;
  track_name: string;
  track_open: boolean;
  level_name: string;
  reason: string;
  weekly_plan: string;
  /** Shown when the learner's track opens with a later cohort. */
  alternative?: { track_slug: string; track_name: string; level_name: string };
  cohorts: CohortOption[];
}

/* ---------- Learning (§3, §12.1) ---------- */
export type UnitType = "lesson" | "practice" | "quiz" | "lab" | "project" | "mock_exam";
export type ProgressStatus = "not_started" | "in_progress" | "completed";

export interface Track {
  id: UUID;
  slug: string;
  name: string;
  flagship_exam_code: string;
  summary: string;
  /** §12.1 tracks.status. Tracks open with their first cohort (§23 phases). */
  status: "open" | "coming_soon";
  levels: LevelSummary[];
}
export interface LevelSummary {
  id: UUID;
  order: number;
  name: string;
  duration_weeks: number;
  percent: number;
  status: "completed" | "current" | "locked";
}
export interface ModuleSummary {
  id: UUID;
  order: number;
  week_number: number;
  title: string;
  percent: number;
  status: "completed" | "current" | "locked";
  units: UnitSummary[];
  objectives: string[];
}
export interface LevelOutline {
  level: LevelSummary;
  track_slug: string;
  modules: ModuleSummary[];
}
export interface UnitSummary {
  id: UUID;
  order: number;
  type: UnitType;
  title: string;
  minutes: number;
  status: ProgressStatus;
  locked: boolean;
  objective_tags: string[];
  /** Reached the end of the lesson, or sat the quiz at least once. */
  viewed?: boolean;
  /** Passed: lesson checks right, or a quiz at or above its pass mark. A quiz completes only once passed. */
  passed?: boolean;
  /** Quiz and exam units: best graded score so far, in percent. */
  best_score?: number | null;
}

/** Structured lesson blocks (§9.1): stored as JSON, never raw HTML. */
export type Block =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "text"; text: string }
  | { type: "code"; language: string; code: string }
  | { type: "image"; src: string; alt: string; width?: number; height?: number }
  | { type: "callout"; kind: "tip" | "warning" | "key"; title?: string; text: string }
  | { type: "diagram"; svg: string; alt: string }
  | { type: "video"; src: string; captions?: string; transcript: string; minutes: number; size_mb: number };

export interface CheckQuestion {
  id: string;
  prompt: string;
  options: Array<{ id: string; text: string }>;
}

export type Language = "python" | "javascript" | "sql" | "bash" | "html" | "cpp";

export interface SampleTest {
  id: string;
  name: string;
  stdin: string;
  expected: string;
}

export interface PracticeTask {
  instructions: Block[];
  languages: Language[];
  starter: Partial<Record<Language, string>>;
  /** Visible sample tests only. Hidden tests and the solution never reach the browser (§14.1). */
  sample_tests: SampleTest[];
  /** For SQL tasks: schema and seed data loaded before the learner's query. */
  sql_setup?: string;
  hint_count: number;
  /** Hints this learner already revealed, in order (the server counts them, §7.1). */
  revealed_hints?: string[];
  limits: { cpu_seconds: number; memory_mb: number };
}

export interface LabSpec {
  kind: "terminal" | "sql" | "notebook" | "cloud";
  instructions: Block[];
  time_limit_minutes: number;
  estimated_data_mb: number;
  notebook_url?: string;
  scheduled?: { next_session_at: ISODate } | null;
}

export interface ProjectBrief {
  brief: Block[];
  rubric: Array<{ id: string; name: string; description: string }>;
  pass_rule: string;
  allows_video: boolean;
  /** The score range and pass rule as numbers, when the API gives them (the Django rubric does). */
  scoring?: { min: number; max: number; total: number; criterion_min: Record<string, number> };
}

export interface UnitDetail {
  id: UUID;
  module_id: UUID;
  level_id: UUID;
  track_slug: string;
  type: UnitType;
  title: string;
  version_id: UUID;
  status: ProgressStatus;
  prev_unit_id: UUID | null;
  next_unit_id: UUID | null;
  module_title: string;
  module_percent: number;
  blocks: Block[];
  check_questions: CheckQuestion[];
  practice?: PracticeTask;
  lab?: LabSpec;
  project?: ProjectBrief;
  /** Quiz and mock-exam units run on the shared exam engine (§4). */
  exam?: { blueprint_id: UUID };
}

export interface Enrollment {
  id: UUID;
  track_slug: string;
  track_name: string;
  cohort_id: UUID;
  cohort_name: string;
  percent: number;
}

export interface NextUnit {
  unit_id: UUID;
  unit_title: string;
  unit_type: UnitType;
  module_title: string;
  level_name: string;
}

export interface CompleteUnitBody {
  check_answers: Record<string, string>;
  reached_end: boolean;
}
export interface CompleteUnitResult {
  completed: boolean;
  incorrect: string[];
  xp_awarded: number;
}

/* ---------- Code (§14) ---------- */
export interface TestResult {
  test_id: string;
  name: string;
  passed: boolean;
  expected?: string;
  actual?: string;
  runtime_ms: number;
  error?: string;
  /** Hidden tests report pass/fail only. */
  hidden?: boolean;
}

export type JobStatus = "queued" | "running" | "done" | "failed";

export interface RunResult {
  status: JobStatus;
  queue_seconds?: number;
  stdout?: string;
  stderr?: string;
  tests: TestResult[];
}

export interface Submission {
  id: UUID;
  unit_id: UUID;
  language: Language;
  code: string;
  status: JobStatus;
  passed: boolean | null;
  tests: TestResult[];
  hints_used: number;
  created_at: ISODate;
  queue_seconds?: number;
}

export interface CodeDraft {
  unit_id: UUID;
  language: Language;
  code: string;
  saved_at: ISODate;
}

export interface RunnerHealth {
  status: "ok" | "degraded" | "down";
  queue_seconds: number;
}

/* ---------- Labs (§3.3, §14.3) ---------- */
export interface LabSession {
  id: UUID;
  lab_id: UUID;
  status: "queued" | "starting" | "running" | "ended";
  queue_position?: number;
  terminal_url?: string;
  one_time_token?: string;
  started_at?: ISODate;
  expires_at?: ISODate;
}
export interface LabCheck {
  passed: boolean;
  checks: Array<{ name: string; passed: boolean; message: string }>;
}

/* ---------- Projects and mentors (§3.4, §9.2) ---------- */
export type ProjectStatus = "submitted" | "in_review" | "changes_requested" | "approved";
export interface ProjectSubmission {
  id: UUID;
  unit_id: UUID;
  unit_title: string;
  track_slug: string;
  learner_name?: string;
  repo_url: string;
  live_url?: string;
  writeup?: string;
  video_url?: string;
  attempt: number;
  status: ProjectStatus;
  submitted_at: ISODate;
  history: Array<{ status: ProjectStatus; at: ISODate; note?: string }>;
  reviews: Review[];
}
export interface Review {
  id: UUID;
  mentor_name: string;
  rubric_scores: Record<string, number>;
  criterion_comments: Record<string, string>;
  feedback: string;
  outcome: "approve" | "request_changes";
  created_at: ISODate;
}
export interface MentorQueueItem {
  submission_id: UUID;
  learner_name: string;
  track_name: string;
  project_title: string;
  attempt: number;
  waiting_days: number;
  second_review: boolean;
}
export interface MentorReviewDetail {
  submission: ProjectSubmission;
  brief: ProjectBrief;
}
export interface MentorStats {
  reviews_this_month: number;
  avg_hours_to_review: number;
  agreement_rate: number;
  capacity_per_week: number;
  assigned_open: number;
}

/* ---------- Admin (§9.3) ---------- */
export type AdminArea =
  | "users"
  | "access"
  | "cohorts"
  | "exams"
  | "certificates"
  | "payments"
  | "mentors"
  | "projects"
  | "gamification"
  | "support"
  | "identity"
  | "results"
  | "reports"
  | "audit";

export type AdminRow = Record<string, string | number | boolean | null>;

/** A select option: a plain value (shown humanised) or a record to pick by name, such as a mentor. */
export type AdminOption = string | { value: string; label: string };

export interface AdminActionField {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "datetime-local" | "select";
  options?: AdminOption[];
  optional?: boolean;
}

export interface AdminAction {
  id: string;
  label: string;
  /** Changes access, grades or certificates: reason is mandatory (§2, §9.3). */
  requires_reason: boolean;
  danger?: boolean;
  fields?: AdminActionField[];
}

export interface AdminResource {
  area: AdminArea;
  rows: AdminRow[];
  /** Actions on one row (or several, when they need no extra fields). */
  actions: AdminAction[];
  create?: AdminAction;
  /** Page-level tasks that aren't tied to a row, for areas the API can act on but not list. */
  tools?: AdminAction[];
  /** Extra lists shown in a row's detail panel, loaded when the panel opens. */
  related?: Array<{ title: string; load: (rowId: string) => Promise<AdminRow[]> }>;
  /** Shown above the table, e.g. to say what the API can't list yet. */
  notice?: string;
}

export interface AuditEntry {
  id: UUID;
  actor: string;
  action: string;
  target: string;
  /** Readable name for the target when it's a person (email or phone). */
  target_name?: string;
  reason: string | null;
  at: ISODate;
  ip: string;
}

/* ---------- CMS (§9.1) ---------- */
export type ContentStatus = "draft" | "in_review" | "approved" | "published";
export type ContentKind = "lesson" | "practice" | "lab" | "question";

export interface ContentItem {
  id: UUID;
  kind: ContentKind;
  title: string;
  track_slug: string;
  module_title: string;
  status: ContentStatus;
  version: number;
  author: string;
  reviewer: string | null;
  updated_at: ISODate;
  objective_tags: string[];
  body: LessonDraft | PracticeDraft | LabDraft | QuestionDraft;
  /**
   * The API never sends back correct answers, solutions, hidden tests or lab scripts once saved.
   * Editors show those fields empty; leaving them empty keeps the saved value.
   */
  secrets_hidden?: boolean;
  /** Not saved yet: the first save creates it. */
  unsaved?: boolean;
}

/** Where new content can go: tracks the author may write for and their units (§9.1). */
export interface CmsCatalogueUnit {
  id: UUID;
  kind: "lesson" | "practice" | "lab";
  title: string;
  level: string;
  module: string;
  /** A unit has at most one draft; set when one exists. */
  draft_id: string | null;
}
export interface CmsCatalogueTrack {
  id: UUID;
  slug: string;
  name: string;
  exam_code: string;
  units: CmsCatalogueUnit[];
}
export interface CmsCatalogue {
  tracks: CmsCatalogueTrack[];
  exam_codes: string[];
}
/** Lessons, practice tasks and labs belong to a unit; questions belong to a track. */
export interface CmsTarget {
  unit_id?: UUID;
  track_id?: UUID;
}

export interface LessonDraft {
  kind: "lesson";
  blocks: Block[];
  check_questions: Array<CheckQuestion & { answer: string }>;
}
export interface PracticeDraft {
  kind: "practice";
  instructions: string;
  languages: Language[];
  starter: Partial<Record<Language, string>>;
  solution: string;
  sample_tests: SampleTest[];
  hidden_tests: SampleTest[];
  cpu_seconds: number;
  memory_mb: number;
  hints: string[];
}
export interface LabDraft {
  kind: "lab";
  image: string;
  setup_script: string;
  checker_script: string;
  time_limit_minutes: number;
  instructions: string;
}
export type QuestionType =
  | "single"
  | "multi"
  | "order"
  | "match"
  | "fill"
  | "code"
  | "pbq"
  | "scenario";
export interface QuestionDraft {
  kind: "question";
  type: QuestionType;
  exam_code: string;
  domain: string;
  objective: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  stem: string;
  options: Array<{ id: string; text: string; correct: boolean; explanation: string }>;
  scoring: "all_or_nothing" | "partial";
  fill_answer?: string;
  fill_is_regex?: boolean;
  original_confirmed: boolean;
}

export interface SolutionCheck {
  passed: boolean;
  tests: TestResult[];
}

export interface CoverageRow {
  objective: string;
  domain: string;
  description: string;
  lessons: number;
  tasks: number;
  questions: number;
}
export interface CoverageReport {
  exam_code: string;
  rows: CoverageRow[];
}

export interface CsvImportResult {
  imported: number;
  errors: Array<{ row: number; message: string }>;
}

/* ---------- Access policy (§6) ---------- */
export type AccessState = "active_free" | "at_risk" | "paused" | "lapsed" | "comeback" | "active_paid";
export interface AccessStatus {
  enrollment_id: UUID;
  state: AccessState;
  idle_days: number;
  at_risk_after_days: number;
  lapse_after_days: number;
  pause_tokens_left: number;
  pause_max_days: number;
  paused_until: ISODate | null;
  /** Comeback challenge: once per level, one week of units in 7 days. */
  comeback: { available: boolean; ends_at: ISODate | null; required_units: number; completed_units: number };
  paid_until: ISODate | null;
  freeze: { until: ISODate; reason: string } | null;
  /** Paused and Lapsed are read-only: browsing works, submitting does not. */
  read_only: boolean;
}

/* ---------- Payments (§8.1) ---------- */
export interface Plan {
  id: string;
  name: string;
  description: string;
  amount_pesewas: number;
  currency: "GHS";
  period: "month" | "level";
  /** Days of paid access one payment buys, when the plan is time-based. */
  interval_days?: number;
}
export type MomoNetwork = "mtn" | "telecel" | "airteltigo";
export interface PaymentIntentBody {
  plan_id: string;
  channel: "momo" | "card";
  network?: MomoNetwork;
  phone?: string;
}
export interface PaymentIntent {
  reference: string;
  status: "pending" | "succeeded" | "failed";
  amount_pesewas: number;
  currency: "GHS";
  plan_id: string;
  channel: "momo" | "card";
  message?: string;
  /** Card payments: the provider's hosted card page. */
  authorization_url?: string;
  /** Mobile money: the network sent the learner a one-time code to type in here. */
  needs_code?: boolean;
}
export interface Payment {
  reference: string;
  plan_name: string;
  amount_pesewas: number;
  currency: "GHS";
  method: string;
  status: "succeeded" | "pending" | "failed" | "refunded";
  created_at: ISODate;
  receipt_url?: string;
}

/* ---------- Exam engine (§4) ---------- */
export type ExamKind = "quiz" | "mock" | "certification";
export interface ExamDomain {
  code: string;
  name: string;
  weight: number;
}
export interface ExamInfo {
  id: UUID;
  kind: ExamKind;
  title: string;
  exam_code: string;
  /** Every question the learner will see, including unscored trial questions. */
  question_count: number;
  time_limit_minutes: number | null;
  pass_mark: number;
  attempts_allowed: number | null;
  attempts_used: number;
  cooldown_hours: number;
  next_attempt_at: ISODate | null;
  allow_flag: boolean;
  show_answers: boolean;
  proctored: boolean;
  windows: Array<{ starts_at: ISODate; ends_at: ISODate }>;
  open_now: boolean;
  domains: ExamDomain[];
  in_progress_attempt_id: UUID | null;
  extra_time_percent: number;
  /** This learner's best graded score so far, in percent. */
  best_score?: number | null;
  /** True once any attempt reached the pass mark. */
  passed?: boolean;
}
export type IdCheckStatus = "none" | "pending" | "approved" | "rejected";

export type QuestionView =
  | { type: "single"; stem: string; options: Array<{ id: string; text: string }> }
  | { type: "multi"; stem: string; options: Array<{ id: string; text: string }>; choose: number | null }
  | { type: "order"; stem: string; items: Array<{ id: string; text: string }> }
  | { type: "match"; stem: string; items: Array<{ id: string; text: string }>; categories: Array<{ id: string; text: string }> }
  | { type: "fill"; stem: string; placeholder?: string }
  | { type: "code"; stem: string; language: Language; starter: string }
  | { type: "pbq"; stem: string; artifact: { title: string; content: string }; prompt: string }
  | { type: "scenario"; stem: string; parts: Array<{ id: string; stem: string; options: Array<{ id: string; text: string }> }> };

/** Response shapes per question type. */
export type ItemResponse =
  | { choice: string }
  | { choices: string[] }
  | { order: string[] }
  | { pairs: Record<string, string> }
  | { text: string }
  | { code: string }
  | { answers: Record<string, string> };

export interface AttemptStart {
  attempt_id: UUID;
  blueprint_id: UUID;
  total: number;
  deadline_at: ISODate | null;
  server_now: ISODate;
  resumed: boolean;
}
export interface AttemptState {
  id: UUID;
  blueprint_id: UUID;
  kind: ExamKind;
  status: "in_progress" | "submitted";
  total: number;
  deadline_at: ISODate | null;
  server_now: ISODate;
  answered: number[];
  flagged: number[];
}
export interface AttemptItem {
  n: number;
  total: number;
  domain: string;
  question: QuestionView;
  response: ItemResponse | null;
  flagged: boolean;
}
export interface DomainScore {
  code: string;
  name: string;
  score: number;
}
export interface AttemptResult {
  attempt_id: UUID;
  kind: ExamKind;
  title: string;
  score: number;
  passed: boolean;
  pass_mark: number;
  /** Certification results with more than 3 proctoring flags wait for admin review (§4.5). */
  status: "released" | "under_review";
  domain_scores: DomainScore[];
  xp_awarded: number;
  submitted_at: ISODate;
  /** Quizzes and mocks only. Certification results never show missed questions (§4.4). */
  review?: Array<{ n: number; question: QuestionView; response: ItemResponse | null; correct: boolean; correct_answer: string; explanation: string }>;
  /** Trial (pilot) questions in this attempt. They are not scored and not shown in the review (§4.1). */
  unscored_count: number;
}
export type ProctorEventType = "snapshot" | "tab_switch" | "fullscreen_exit" | "copy" | "paste" | "right_click";

/* ---------- Readiness (§5.1) ---------- */
export interface Readiness {
  exam_code: string;
  exam_name: string;
  ready: boolean;
  gate: {
    projects: { approved: number; total: number; met: boolean };
    mocks: { qualifying: Array<{ date: ISODate; score: number }>; needed: number; min_score: number; min_gap_days: number; met: boolean };
    domains: { threshold: number; latest: DomainScore[] | null; met: boolean };
  };
  mastery: Array<DomainScore & { seen: number }>;
  practise_next: Array<{ objective: string; description: string; unit_id: UUID; unit_title: string }>;
  mock_history: Array<{ date: ISODate; score: number }>;
  mock_blueprint_id: UUID;
  certification_blueprint_id: UUID;
  official_result: { passed: boolean; score: number | null; status: "pending_verification" | "verified" } | null;
}

/* ---------- Gamification (§7) ---------- */
export interface XpEntry {
  id: UUID;
  amount: number;
  reason: string;
  at: ISODate;
}
export interface XpSummary {
  total: number;
  this_week: number;
  ledger: XpEntry[];
}
export interface Badge {
  id: string;
  name: string;
  family: "domain" | "milestone" | "streak" | "readiness" | "community";
  description: string;
  earned_at: ISODate | null;
  progress: { current: number; target: number } | null;
}
export interface StreakInfo {
  current: number;
  longest: number;
  weekly_current: number;
  active_days: string[];
  repair_available: boolean;
  frozen: boolean;
}
export interface Leaderboard {
  cohort_name: string;
  week_starts: ISODate;
  opted_in: boolean;
  size: number;
  me: { rank: number; xp: number };
  top: Array<{ rank: number; name: string; xp: number; me: boolean }>;
  around: Array<{ rank: number; name: string; xp: number; me: boolean }>;
}

/* ---------- Certificates and portfolio (§5.2, §19.1) ---------- */
export interface Certificate {
  id: UUID;
  public_id: string;
  kind: "level" | "exam" | "track";
  title: string;
  learner_name: string;
  issued_at: ISODate;
  status: "valid" | "revoked";
  revoked_at: ISODate | null;
  exam_code: string;
  objectives: string[];
  projects: Array<{ title: string; url: string }>;
}
export interface Portfolio {
  name: string;
  handle: string;
  projects: Array<{ title: string; repo_url: string; live_url?: string; approved_at: ISODate }>;
  certificates: Certificate[];
}

/* ---------- Community (§19.1) ---------- */
export interface Thread {
  id: UUID;
  module_id: UUID;
  module_title: string;
  title: string;
  author: string;
  created_at: ISODate;
  reply_count: number;
  solved: boolean;
}
export interface Post {
  id: UUID;
  author: string;
  body: string;
  created_at: ISODate;
  helpful: boolean;
  mine: boolean;
}
export interface ThreadDetail {
  thread: Thread;
  question: Post;
  replies: Post[];
  can_mark_helpful: boolean;
}

/* ---------- Notifications (§8.2) ---------- */
export interface AppNotification {
  id: UUID;
  type: string;
  title: string;
  body: string;
  at: ISODate;
  read: boolean;
  href?: string;
}
export type NotificationChannel = "in_app" | "email" | "whatsapp" | "sms" | "push";
export interface NotificationPreference {
  type: string;
  label: string;
  /** Access warnings and receipts can't be turned off (§8.2). */
  essential: boolean;
  channels: Partial<Record<NotificationChannel, boolean>>;
}
