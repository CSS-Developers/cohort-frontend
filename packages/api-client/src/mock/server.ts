/*
 * In-browser mock of the Django API, used until the real endpoints exist
 * (plan, daily sequence step 2: "mock data only until the API is ready").
 * It follows the same rules the server must enforce, so screens are built
 * against realistic behaviour: locked units, server-checked completion,
 * hidden tests masked, required reasons, second-reviewer rule, etc.
 */
import { ApiRequestError, type Method, type RequestOptions, type Transport } from "../transport";
import type {
  AdminArea,
  CodeDraft,
  ContentItem,
  ContentKind,
  CsvImportResult,
  Language,
  LabSession,
  LevelOutline,
  LevelSummary,

  ModuleSummary,
  ProgressStatus,
  ProjectSubmission,
  QuestionDraft,
  Review,
  SampleTest,
  Submission,
  TestResult,
  Track,
  UnitDetail,
  UnitSummary,
} from "../types";
import { CHECK_ANSWERS, LEVELS, MODULES, OTHER_TRACKS, SOLUTIONS, TRACK, UNITS, type SeedUnit } from "./seed-learning";
import { ADMIN_ACTIONS, ADMIN_ROWS, AUDIT, CMS_ITEMS, COVERAGE, PROJECT_SUBMISSIONS, SECOND_REVIEW_IDS } from "./seed-admin";
import { getMockLabState, resetMockLab } from "./shell";

/* ---------- grader injection (Judge0 stand-in) ---------- */

export type MockGrader = (args: { language: Language; code: string; tests: SampleTest[]; sqlSetup?: string }) => Promise<TestResult[]>;
let grader: MockGrader | null = null;
/** The learner app registers its in-browser runners so mock "server grading" really runs the code. */
export function registerMockGrader(fn: MockGrader) {
  grader = fn;
}

/* ---------- persisted state ---------- */

interface State {
  progress: Record<string, ProgressStatus>;
  drafts: Record<string, CodeDraft>;
  submissions: Submission[];
  hints: Record<string, number>;
  projects: ProjectSubmission[];
  xp: number;
  kobiQuiet: boolean;
  cms: ContentItem[];
  cmsSolutionPassed: Record<string, boolean>;
  admin: typeof ADMIN_ROWS;
  audit: typeof AUDIT;
}

const KEY = "cohort-mock-v1";
const FLAGS = { unlockAll: "cohort-mock-unlock-all", runnerDown: "cohort-mock-runner-down", labQueue: "cohort-mock-lab-queue", shortExams: "cohort-mock-short-exams" };

function initial(): State {
  return {
    progress: { "u-101": "completed", "u-102": "completed", "u-103": "completed", "u-201": "in_progress" },
    drafts: {},
    submissions: [],
    hints: {},
    projects: [],
    xp: 340,
    kobiQuiet: false,
    cms: structuredClone(CMS_ITEMS),
    cmsSolutionPassed: {},
    admin: structuredClone(ADMIN_ROWS),
    audit: structuredClone(AUDIT),
  };
}

const hasStorage = () => typeof window !== "undefined" && (() => { try { return !!window.localStorage; } catch { return false; } })();

let state: State = (() => {
  if (!hasStorage()) return initial();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...initial(), ...(JSON.parse(raw) as Partial<State>) } : initial();
  } catch {
    return initial();
  }
})();

function save() {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep in memory */
  }
}
const resetHooks: Array<() => void> = [];
export function resetMockData() {
  state = initial();
  save();
  resetHooks.forEach((fn) => fn());
}

/* ---------- hooks used by the account, exam and gamification mock (extra.ts) ---------- */

/** XP is written to the ledger (§7.1) and counts as qualifying activity (§6.2). */
type AwardHook = (amount: number, reason: string, unitId: string) => void;
const awardHooks: AwardHook[] = [];
/** Throws when the learner's access is read-only (Paused or Lapsed, §6.1). */
const writeGuards: Array<() => void> = [];
export const mockCore = {
  onReset: (fn: () => void) => resetHooks.push(fn),
  onAward: (fn: AwardHook) => awardHooks.push(fn),
  addWriteGuard: (fn: () => void) => writeGuards.push(fn),
  state: () => state,
  save: () => save(),
  complete: (unitId: string, xp: number) => {
    markComplete(unitId, xp);
    save();
  },
  /** Runs code questions in exams through the same stand-in grader as practice tasks. */
  grade: (language: Language, code: string, tests: SampleTest[]) => {
    if (!grader) fail(503, "RUNNER_UNAVAILABLE", "The code runner is not connected.");
    return grader!({ language, code, tests });
  },
  /** A new sign-up starts with no progress, projects or code. */
  freshLearner: () => {
    state = { ...initial(), progress: {}, drafts: {}, submissions: [], hints: {}, projects: [], xp: 0 };
    save();
  },
};
function assertCanWrite() {
  writeGuards.forEach((g) => g());
}
export function mockFlag(name: keyof typeof FLAGS): boolean {
  if (!hasStorage()) return false;
  try {
    return localStorage.getItem(FLAGS[name]) === "1";
  } catch {
    return false;
  }
}
export function setMockFlag(name: keyof typeof FLAGS, on: boolean) {
  if (!hasStorage()) return;
  try {
    if (on) localStorage.setItem(FLAGS[name], "1");
    else localStorage.removeItem(FLAGS[name]);
  } catch {
    /* ignore */
  }
}

/* ---------- helpers ---------- */

export const fail = (status: number, code: string, message: string, details?: Record<string, unknown>): never => {
  throw new ApiRequestError(status, code, message, details);
};
export const now = () => new Date().toISOString();
export const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const levelUnits = (levelId: string) =>
  MODULES.filter((m) => m.level_id === levelId)
    .sort((a, b) => a.order - b.order)
    .flatMap((m) => UNITS.filter((u) => u.module_id === m.id).sort((a, b) => a.order - b.order));

const allUnitsOrdered = () => LEVELS.flatMap((l) => levelUnits(l.id));
const status = (id: string): ProgressStatus => state.progress[id] ?? "not_started";

function isLocked(unit: SeedUnit): boolean {
  if (mockFlag("unlockAll")) return false;
  const ordered = allUnitsOrdered();
  const idx = ordered.findIndex((u) => u.id === unit.id);
  return ordered.slice(0, idx).some((u) => status(u.id) !== "completed");
}

const pct = (units: SeedUnit[]) => (units.length ? Math.round((units.filter((u) => status(u.id) === "completed").length / units.length) * 100) : 0);

function moduleSummary(m: (typeof MODULES)[number]): ModuleSummary {
  const units = UNITS.filter((u) => u.module_id === m.id).sort((a, b) => a.order - b.order);
  const p = pct(units);
  const anyOpen = units.some((u) => !isLocked(u));
  return {
    id: m.id,
    order: m.order,
    week_number: m.week_number,
    title: m.title,
    objectives: m.objectives,
    percent: p,
    status: p === 100 ? "completed" : anyOpen ? "current" : "locked",
    units: units.map(unitSummary),
  };
}

function unitSummary(u: SeedUnit): UnitSummary {
  return {
    id: u.id,
    order: u.order,
    type: u.type,
    title: u.title,
    minutes: u.minutes,
    status: status(u.id),
    locked: isLocked(u),
    objective_tags: u.objective_tags,
  };
}

function levelSummary(l: (typeof LEVELS)[number]): LevelSummary {
  const units = levelUnits(l.id);
  const p = pct(units);
  const first = units[0];
  return {
    id: l.id,
    order: l.order,
    name: l.name,
    duration_weeks: l.duration_weeks,
    percent: p,
    status: units.length && p === 100 ? "completed" : first && !isLocked(first) ? "current" : "locked",
  };
}

function track(): Track {
  return { ...TRACK, levels: LEVELS.map(levelSummary) };
}

function findUnit(id: string): SeedUnit {
  return UNITS.find((u) => u.id === id) ?? fail(404, "UNIT_NOT_FOUND", "That unit does not exist.");
}
function assertUnlocked(u: SeedUnit) {
  if (isLocked(u)) fail(403, "UNIT_LOCKED", "Finish the earlier units first.");
}

function markComplete(id: string, xp: number) {
  if (status(id) !== "completed") {
    state.progress[id] = "completed";
    state.xp += xp;
    const u = UNITS.find((x) => x.id === id);
    awardHooks.forEach((fn) => fn(xp, u?.title ?? id, id));
    const next = allUnitsOrdered().find((u) => status(u.id) === "not_started");
    if (next && !isLocked(next)) state.progress[next.id] = state.progress[next.id] ?? "in_progress";
  }
}

function unitDetail(u: SeedUnit): UnitDetail {
  const mod = MODULES.find((m) => m.id === u.module_id)!;
  const ordered = allUnitsOrdered();
  const idx = ordered.findIndex((x) => x.id === u.id);
  return {
    id: u.id,
    module_id: u.module_id,
    level_id: mod.level_id,
    track_slug: TRACK.slug,
    type: u.type,
    title: u.title,
    version_id: `${u.id}-v1`,
    status: status(u.id),
    prev_unit_id: ordered[idx - 1]?.id ?? null,
    next_unit_id: ordered[idx + 1]?.id ?? null,
    module_title: mod.title,
    module_percent: pct(UNITS.filter((x) => x.module_id === mod.id)),
    blocks: u.blocks,
    // answers stripped: the server checks them (§3.1)
    check_questions: (u.check_questions ?? []).map(({ answer: _a, ...q }) => q),
    practice: u.practice && { ...u.practice, revealed_hints: (u.hints ?? []).slice(0, state.hints[u.id] ?? 0) },
    lab: u.lab,
    project: u.project,
    exam: u.blueprint_id ? { blueprint_id: u.blueprint_id } : undefined,
  };
}

async function grade(u: SeedUnit, language: Language, code: string, tests: SampleTest[], hidden: boolean): Promise<TestResult[]> {
  if (!grader) fail(503, "RUNNER_UNAVAILABLE", "The code runner is not connected.");
  const results = await grader!({ language, code, tests, sqlSetup: u.practice?.sql_setup });
  return hidden ? results.map((r) => ({ test_id: r.test_id, name: r.name, passed: r.passed, runtime_ms: r.runtime_ms, hidden: true })) : results;
}

/* ---------- router ---------- */

type Handler = (p: Record<string, string>, opts: RequestOptions) => unknown | Promise<unknown>;
const routes: Array<{ method: Method; pattern: RegExp; keys: string[]; handler: Handler }> = [];
export function route(method: Method, path: string, handler: Handler) {
  const keys: string[] = [];
  const pattern = new RegExp("^" + path.replace(/:(\w+)/g, (_, k: string) => (keys.push(k), "([^/]+)")) + "$");
  routes.push({ method, pattern, keys, handler });
}

/* /me, /me/enrollments and the account live in extra.ts (sign-up creates new learners). */

/* catalogue and learning */
route("GET", "/tracks", () => [track(), ...OTHER_TRACKS.map((t) => ({ ...t, levels: [] }))]);
route("GET", "/tracks/:slug", ({ slug }) => (slug === TRACK.slug ? track() : fail(404, "TRACK_NOT_FOUND", "Track not found.")));
route("GET", "/levels/:id/outline", ({ id }): LevelOutline => {
  const l = LEVELS.find((x) => x.id === id) ?? fail(404, "LEVEL_NOT_FOUND", "Level not found.");
  return {
    level: levelSummary(l),
    track_slug: TRACK.slug,
    modules: MODULES.filter((m) => m.level_id === id).sort((a, b) => a.order - b.order).map(moduleSummary),
  };
});
export const trackPercent = () => pct(allUnitsOrdered());
route("GET", "/me/enrollments/:id/next", () => {
  const ordered = allUnitsOrdered();
  const u = ordered.find((x) => status(x.id) === "in_progress") ?? ordered.find((x) => status(x.id) !== "completed") ?? ordered[ordered.length - 1]!;
  const mod = MODULES.find((m) => m.id === u.module_id)!;
  return {
    unit_id: u.id,
    unit_title: u.title,
    unit_type: u.type,
    module_title: mod.title,
    level_name: LEVELS.find((l) => l.id === mod.level_id)!.name,
  };
});
route("GET", "/units/:id", ({ id }) => {
  const u = findUnit(id!);
  assertUnlocked(u);
  if (status(u.id) === "not_started") {
    state.progress[u.id] = "in_progress";
    save();
  }
  return unitDetail(u);
});
route("POST", "/units/:id/complete", ({ id }, o) => {
  const u = findUnit(id!);
  assertUnlocked(u);
  assertCanWrite();
  if (u.type !== "lesson") fail(400, "COMPLETION_RULE", "This unit completes through its task, lab or project.");
  const b = o.body as { check_answers: Record<string, string>; reached_end: boolean };
  if (!b.reached_end) fail(400, "NOT_AT_END", "Read to the end of the lesson first.");
  const key = CHECK_ANSWERS[u.id] ?? {};
  const incorrect = Object.keys(key).filter((q) => b.check_answers?.[q] !== key[q]);
  if (incorrect.length) return { completed: false, incorrect, xp_awarded: 0 };
  const before = status(u.id);
  markComplete(u.id, 10);
  save();
  return { completed: true, incorrect: [], xp_awarded: before === "completed" ? 0 : 10 };
});
route("POST", "/units/:id/hints/:n", ({ id, n }) => {
  const u = findUnit(id!);
  const i = Number(n);
  const hints = u.hints ?? [];
  if (i < 1 || i > hints.length) fail(404, "HINT_NOT_FOUND", "No more hints for this task.");
  // Like the backend: one at a time, in order.
  if (i > (state.hints[u.id] ?? 0) + 1) fail(409, "HINT_OUT_OF_ORDER", "Reveal the earlier hints first.", { next: (state.hints[u.id] ?? 0) + 1 });
  state.hints[u.id] = Math.max(state.hints[u.id] ?? 0, i);
  save();
  return { n: i, text: hints[i - 1] };
});

/* code */
route("GET", "/runner/health", () =>
  mockFlag("runnerDown") ? { status: "down", queue_seconds: 0 } : { status: "ok", queue_seconds: 0 },
);
route("POST", "/units/:id/run", async ({ id }, o) => {
  const u = findUnit(id!);
  assertUnlocked(u);
  if (mockFlag("runnerDown")) fail(503, "RUNNER_UNAVAILABLE", "The code runner is down.");
  const b = o.body as { language: Language; code: string };
  if (b.language === "bash" || b.language === "cpp") {
    await sleep(1200);
    return {
      status: "done",
      stdout: "",
      stderr: "Mock mode: Bash and C++ run on the Judge0 server, which isn't connected yet.",
      tests: (u.practice?.sample_tests ?? []).map((t) => ({ test_id: t.id, name: t.name, passed: false, expected: t.expected, actual: "", runtime_ms: 0, error: "Runner not connected (mock)" })),
    };
  }
  return { status: "done", tests: await grade(u, b.language, b.code, u.practice?.sample_tests ?? [], false) };
});
route("POST", "/units/:id/submit", ({ id }, o) => {
  const u = findUnit(id!);
  assertUnlocked(u);
  assertCanWrite();
  if (mockFlag("runnerDown")) fail(503, "RUNNER_UNAVAILABLE", "The code runner is down.");
  const b = o.body as { language: Language; code: string; hints_used: number };
  const existing = state.submissions.find((s) => s.id === o.idempotencyKey);
  if (existing) return { id: existing.id, status: "queued" };
  const sub: Submission = {
    id: o.idempotencyKey ?? uid("sub"),
    unit_id: u.id,
    language: b.language,
    code: b.code,
    status: "queued",
    passed: null,
    tests: [],
    hints_used: state.hints[u.id] ?? 0,
    created_at: now(),
    queue_seconds: 2,
  };
  state.submissions.unshift(sub);
  save();
  // grade "on the server" asynchronously (Celery in the real system, 202 Accepted)
  void (async () => {
    await sleep(900);
    sub.status = "running";
    try {
      const visible = await grade(u, b.language, b.code, u.practice?.sample_tests ?? [], false);
      const hidden = await grade(u, b.language, b.code, u.hidden_tests ?? [], true);
      sub.tests = [...visible, ...hidden];
      sub.passed = sub.tests.length > 0 && sub.tests.every((t) => t.passed);
      sub.status = "done";
      if (sub.passed) markComplete(u.id, Math.max(5, 20 - 5 * sub.hints_used));
    } catch (e) {
      sub.status = "failed";
      sub.tests = [{ test_id: "runner", name: "Runner", passed: false, runtime_ms: 0, error: (e as Error).message }];
    }
    save();
  })();
  return { id: sub.id, status: "queued" };
});
route("GET", "/submissions/:id", ({ id }) => state.submissions.find((s) => s.id === id) ?? fail(404, "SUBMISSION_NOT_FOUND", "Not found."));
route("GET", "/units/:id/submissions", ({ id }) => ({ results: state.submissions.filter((s) => s.unit_id === id), next: null }));
route("GET", "/units/:id/draft", ({ id }) => state.drafts[id!] ?? null);
route("PUT", "/units/:id/draft", ({ id }, o) => {
  const b = o.body as { language: Language; code: string };
  const draft: CodeDraft = { unit_id: id!, language: b.language, code: b.code, saved_at: now() };
  state.drafts[id!] = draft;
  save();
  return draft;
});

/* labs */
const labSessions = new Map<string, LabSession & { kind: NonNullable<SeedUnit["lab"]>["kind"] }>();
route("POST", "/labs/:id/sessions", ({ id }) => {
  const u = findUnit(id!);
  assertUnlocked(u);
  assertCanWrite();
  if (!u.lab) fail(400, "NOT_A_LAB", "This unit is not a lab.");
  const queued = mockFlag("labQueue");
  const s = {
    id: uid("lab"),
    lab_id: u.id,
    status: queued ? ("queued" as const) : ("starting" as const),
    queue_position: queued ? 3 : undefined,
    kind: u.lab!.kind,
  };
  labSessions.set(s.id, s);
  getMockLabState(s.id, u.lab!.kind);
  return s;
});
route("GET", "/labs/sessions/:id", ({ id }) => {
  const s = labSessions.get(id!) ?? fail(404, "LAB_SESSION_NOT_FOUND", "Session ended.");
  if (s.status === "queued") {
    s.queue_position = (s.queue_position ?? 1) - 1;
    if (s.queue_position <= 0) s.status = "starting";
  } else if (s.status === "starting") {
    const u = findUnit(s.lab_id);
    s.status = "running";
    s.started_at = now();
    s.expires_at = new Date(Date.now() + (u.lab?.time_limit_minutes ?? 60) * 60_000).toISOString();
    s.one_time_token = uid("tok");
    s.terminal_url = `mock://lab/${s.id}`;
  }
  return s;
});
route("POST", "/labs/sessions/:id/check", ({ id }) => {
  const s = labSessions.get(id!) ?? fail(404, "LAB_SESSION_NOT_FOUND", "Session ended.");
  const u = findUnit(s.lab_id);
  const st = getMockLabState(s.id);
  const defs = u.lab_checks ?? [];
  const checks =
    u.lab?.kind === "sql"
      ? defs.map((c) => ({ ...c, passed: st.blockedIps.includes("10.0.0.5") }))
      : defs.map((c, i) => ({
          ...c,
          passed: i === 0 ? !st.telnetRunning : /22/.test(st.files["/home/learner/report.txt"] ?? ""),
        }));
  const passed = checks.every((c) => c.passed);
  if (passed) {
    markComplete(u.id, 40);
    save();
  }
  return { passed, checks };
});
route("POST", "/labs/sessions/:id/terminal-token", ({ id }) => {
  const s = labSessions.get(id!) ?? fail(404, "LAB_SESSION_NOT_FOUND", "Session ended.");
  if (s.status !== "running") fail(409, "LAB_NOT_RUNNING", "This lab environment isn't running.");
  return { url: `mock://lab/${s.id}`, token: uid("tok") };
});
route("DELETE", "/labs/sessions/:id", ({ id }) => {
  labSessions.delete(id!);
  resetMockLab(id!);
  return undefined;
});

/* projects */
route("POST", "/units/:id/projects", ({ id }, o) => {
  const u = findUnit(id!);
  assertUnlocked(u);
  assertCanWrite();
  const b = o.body as { repo_url: string; live_url?: string; writeup?: string; video_url?: string };
  const m = b.repo_url?.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (!m) fail(400, "INVALID_REPO_URL", "Use a GitHub repository link like https://github.com/you/project.", { field: "repo_url" });
  // The real server calls the GitHub API; mock: names containing "private" or "noreadme" fail.
  if (/private/i.test(b.repo_url)) fail(400, "REPO_NOT_PUBLIC", "This repository is private. Make it public, then submit again.", { field: "repo_url" });
  if (/noreadme/i.test(b.repo_url)) fail(400, "REPO_NO_README", "Add a README.md to the repository, then submit again.", { field: "repo_url" });
  if ((b.writeup ?? "").trim().split(/\s+/).filter(Boolean).length > 500) fail(400, "WRITEUP_TOO_LONG", "Keep the write-up under 500 words.", { field: "writeup" });
  const prev = state.projects.filter((p) => p.unit_id === u.id);
  const last = prev[0];
  if (last && last.status !== "changes_requested") fail(409, "PROJECT_ALREADY_SUBMITTED", "This project is already submitted.");
  if (prev.length >= 4) fail(409, "RESUBMISSION_LIMIT", "You've used 3 resubmissions. An admin will contact you.");
  const p: ProjectSubmission = {
    id: uid("ps"),
    unit_id: u.id,
    unit_title: u.title,
    track_slug: TRACK.slug,
    learner_name: "Abena Ofori",
    repo_url: b.repo_url,
    live_url: b.live_url,
    writeup: b.writeup,
    video_url: b.video_url,
    attempt: prev.length + 1,
    status: "submitted",
    submitted_at: now(),
    history: [...(last?.history ?? []), { status: "submitted", at: now() }],
    reviews: last?.reviews ?? [],
  };
  state.projects = [p, ...state.projects.filter((x) => x.unit_id !== u.id)];
  state.progress[u.id] = "in_progress";
  save();
  return p;
});
route("GET", "/me/projects", () => state.projects);

/* mentor */
const mentorPool = () => [...state.projects.filter((p) => p.status === "submitted" || p.status === "in_review"), ...PROJECT_SUBMISSIONS.filter((p) => p.status === "in_review")];
route("GET", "/mentor/queue", () =>
  mentorPool()
    .map((p) => ({
      submission_id: p.id,
      learner_name: p.learner_name ?? "Learner",
      track_name: TRACK.name,
      project_title: p.unit_title,
      attempt: p.attempt,
      waiting_days: Math.floor((Date.now() - new Date(p.submitted_at).getTime()) / 86_400_000),
      second_review: SECOND_REVIEW_IDS.has(p.id),
    }))
    .sort((a, b) => b.waiting_days - a.waiting_days),
);
route("GET", "/mentor/submissions/:id", ({ id }) => {
  const s = mentorPool().find((p) => p.id === id) ?? fail(404, "NOT_ASSIGNED", "This submission isn't assigned to you.");
  return { submission: s, brief: findUnit(s.unit_id).project! };
});
route("POST", "/mentor/reviews", (_p, o) => {
  const b = o.body as { submission_id: string; rubric_scores: Record<string, number>; criterion_comments: Record<string, string>; feedback: string; outcome: Review["outcome"] };
  const s = mentorPool().find((p) => p.id === b.submission_id) ?? fail(404, "NOT_ASSIGNED", "This submission isn't assigned to you.");
  const brief = findUnit(s.unit_id).project!;
  const scores = brief.rubric.map((c) => b.rubric_scores[c.id]);
  if (scores.some((v) => !v || v < 1 || v > 4)) fail(400, "RUBRIC_INCOMPLETE", "Score every criterion from 1 to 4.");
  if (!b.feedback.trim()) fail(400, "FEEDBACK_REQUIRED", "Add written feedback for the learner.");
  const total = scores.reduce((a, v) => a! + v!, 0)!;
  const meetsRule = scores.every((v) => v! >= 2) && total >= 15;
  if (b.outcome === "approve" && !meetsRule) fail(400, "PASS_RULE_NOT_MET", `Approval needs no criterion below 2 and a total of 15+. This total is ${total}.`);
  const review: Review = { id: uid("rev"), mentor_name: "Ama Mensah", rubric_scores: b.rubric_scores, criterion_comments: b.criterion_comments, feedback: b.feedback, outcome: b.outcome, created_at: now() };
  s.reviews = [...s.reviews, review];
  s.status = b.outcome === "approve" ? "approved" : "changes_requested";
  s.history = [...s.history, { status: s.status, at: now(), note: b.outcome === "approve" ? undefined : b.feedback.slice(0, 80) }];
  if (s.status === "approved") markComplete(s.unit_id, 150);
  save();
  return review;
});
route("GET", "/mentor/stats", () => ({ reviews_this_month: 14, avg_hours_to_review: 31, agreement_rate: 0.92, capacity_per_week: 5, assigned_open: mentorPool().length }));

/* admin */
route("GET", "/admin/:area", ({ area }) => {
  const a = area as AdminArea;
  if (!(a in ADMIN_ACTIONS)) fail(404, "AREA_NOT_FOUND", "Unknown admin area.");
  const rows =
    a === "audit"
      ? state.audit.map((e) => ({ id: e.id, actor: e.actor, action: e.action, target: e.target, reason: e.reason, at: e.at.slice(0, 16).replace("T", " "), ip: e.ip }))
      : state.admin[a];
  return { area: a, rows, actions: ADMIN_ACTIONS[a].actions, create: ADMIN_ACTIONS[a].create };
});
route("POST", "/admin/:area/:row/actions/:action", ({ area, row, action }, o) => {
  const a = area as AdminArea;
  const def = [...ADMIN_ACTIONS[a].actions, ...(ADMIN_ACTIONS[a].create ? [ADMIN_ACTIONS[a].create!] : [])].find((x) => x.id === action) ?? fail(404, "ACTION_NOT_FOUND", "Unknown action.");
  const b = o.body as { reason?: string; fields?: Record<string, string> };
  if (def.requires_reason && !(b.reason ?? "").trim()) fail(400, "REASON_REQUIRED", "A reason is required for this action.", { field: "reason" });
  for (const f of def.fields ?? []) if (!(b.fields?.[f.name] ?? "").trim()) fail(400, "FIELD_REQUIRED", `${f.label} is required.`, { field: f.name });
  const rows = state.admin[a];
  const target = rows.find((r) => r.id === row);
  if (a === "access" && action === "transition" && target) target.state = b.fields!.to!;
  if (a === "access" && action === "grant_pause" && target) target.pause_tokens_left = Number(target.pause_tokens_left) + 1;
  if (a === "certificates" && action === "revoke" && target) target.status = "revoked";
  if (a === "payments" && action === "refund" && target) target.status = "refunded";
  if (a === "users" && action === "deactivate" && target) target.status = "deactivated";
  if (a === "users" && action === "change_role" && target) target.roles = b.fields!.role!;
  if (a === "exams" && action === "release" && target) target.status = "released";
  if (a === "exams" && action === "withhold" && target) target.status = "withheld";
  if (a === "mentors" && action === "approve" && target) target.approved = true;
  if (a === "mentors" && action === "capacity" && target) target.capacity = Number(b.fields!.capacity);
  if (a === "projects" && action === "assign" && target) target.mentor = b.fields!.mentor_id!;
  if (a === "gamification" && action === "edit_xp" && target) target.xp = Number(b.fields!.xp);
  if (a === "cohorts" && action === "create") rows.unshift({ id: uid("coh"), name: b.fields!.name!, track: b.fields!.track!, start_date: b.fields!.start_date!, end_date: "", learners: 0, weekly_active: "—" });
  state.audit.unshift({ id: uid("aud"), actor: "you@cohort", action: `${a}.${action}`, target: row === "_" ? "—" : row!, reason: b.reason?.trim() || null, at: now(), ip: "127.0.0.1" });
  save();
  return { ok: true };
});

/* CMS */
const CMS_USER = "Fiifi Ankrah";
route("GET", "/cms/catalogue", () => ({
  tracks: [
    {
      id: TRACK.id,
      slug: TRACK.slug,
      name: TRACK.name,
      exam_code: TRACK.flagship_exam_code,
      units: UNITS.filter((u) => u.type === "lesson" || u.type === "practice" || u.type === "lab").map((u) => ({
        id: u.id,
        kind: u.type as "lesson" | "practice" | "lab",
        title: u.title,
        level: LEVELS.find((l) => MODULES.some((m) => m.id === u.module_id && m.level_id === l.id))?.name ?? "",
        module: MODULES.find((m) => m.id === u.module_id)?.title ?? "",
        draft_id: null,
      })),
    },
  ],
  exam_codes: ["SY0-701", "CCST", "CKA", "AZ-900", "PL-300"],
}));
route("GET", "/cms/items", (_p, o) => {
  const kind = o.query?.kind as ContentKind | undefined;
  return state.cms.filter((i) => !kind || i.kind === kind);
});
route("GET", "/cms/items/:id", ({ id }) => state.cms.find((i) => i.id === id) ?? fail(404, "ITEM_NOT_FOUND", "Content not found."));
route("POST", "/cms/items", (_p, o) => {
  const b = o.body as { kind: ContentKind; title: string };
  if (!b.title?.trim()) fail(400, "TITLE_REQUIRED", "Give it a title.", { field: "title" });
  const bodies: Record<ContentKind, ContentItem["body"]> = {
    lesson: { kind: "lesson", blocks: [{ type: "text", text: "" }], check_questions: [] },
    practice: { kind: "practice", instructions: "", languages: ["python"], starter: { python: "" }, solution: "", sample_tests: [], hidden_tests: [], cpu_seconds: 2, memory_mb: 256, hints: [] },
    lab: { kind: "lab", image: "", setup_script: "", checker_script: "", time_limit_minutes: 60, instructions: "" },
    question: { kind: "question", type: "single", exam_code: "SY0-701", domain: "", objective: "", difficulty: 2, stem: "", options: [], scoring: "all_or_nothing", original_confirmed: false },
  };
  const item: ContentItem = { id: uid("cms"), kind: b.kind, title: b.title.trim(), track_slug: TRACK.slug, module_title: "Unassigned", status: "draft", version: 1, author: CMS_USER, reviewer: null, updated_at: now(), objective_tags: [], body: bodies[b.kind] };
  state.cms.unshift(item);
  save();
  return item;
});
route("PUT", "/cms/items/:id", ({ id }, o) => {
  const item = state.cms.find((i) => i.id === id) ?? fail(404, "ITEM_NOT_FOUND", "Content not found.");
  const b = o.body as Pick<ContentItem, "title" | "objective_tags" | "body">;
  if (item.status === "published" || item.status === "approved") {
    // editing approved or published content starts a new draft version
    item.status = "draft";
    item.reviewer = null;
  }
  Object.assign(item, { title: b.title, objective_tags: b.objective_tags, body: b.body, updated_at: now() });
  state.cmsSolutionPassed[item.id] = false;
  save();
  return item;
});
route("POST", "/cms/items/:id/transition", ({ id }, o) => {
  const item = state.cms.find((i) => i.id === id) ?? fail(404, "ITEM_NOT_FOUND", "Content not found.");
  const { to } = o.body as { to: ContentItem["status"] };
  const allowed: Record<ContentItem["status"], ContentItem["status"][]> = {
    draft: ["in_review"],
    in_review: ["approved", "draft"],
    approved: ["published", "draft"],
    published: ["draft"],
  };
  if (!allowed[item.status].includes(to)) fail(409, "INVALID_TRANSITION", `Can't move from ${item.status} to ${to}.`);
  if (to === "in_review" && item.body.kind === "question" && !(item.body as QuestionDraft).original_confirmed)
    fail(400, "ORIGINAL_NOT_CONFIRMED", "Confirm this is an original question, not a real or leaked exam item.");
  if (to === "approved" && item.author === CMS_USER) fail(403, "SECOND_REVIEWER_REQUIRED", "Another author must approve your own content.");
  if (to === "published" && item.kind === "practice" && !state.cmsSolutionPassed[item.id])
    fail(400, "SOLUTION_NOT_VERIFIED", "Run the solution against the tests. It must pass before publishing.");
  if (to === "approved") item.reviewer = CMS_USER;
  if (to === "published") item.version += 1;
  item.status = to;
  item.updated_at = now();
  save();
  return item;
});
route("POST", "/cms/items/:id/run-solution", async ({ id }) => {
  const item = state.cms.find((i) => i.id === id) ?? fail(404, "ITEM_NOT_FOUND", "Content not found.");
  if (item.body.kind !== "practice") return fail(400, "NOT_A_TASK", "Only practice tasks have solutions.");
  const body = item.body;
  const tests = [...body.sample_tests, ...body.hidden_tests];
  if (!tests.length) fail(400, "NO_TESTS", "Add at least one test.");
  await sleep(800);
  let results: TestResult[];
  if (grader) {
    results = await grader({ language: body.languages[0]!, code: body.solution, tests });
  } else {
    // Admin app has no in-browser runner: the real check runs on Judge0. Mock: empty solution fails.
    const ok = body.solution.trim().length > 0;
    results = tests.map((t) => ({ test_id: t.id, name: t.name, passed: ok, expected: t.expected, actual: ok ? t.expected : "", runtime_ms: 40, error: ok ? undefined : "Solution is empty" }));
  }
  const passed = results.every((r) => r.passed);
  state.cmsSolutionPassed[item.id] = passed;
  save();
  return { passed, tests: results };
});
route("GET", "/cms/coverage/:exam", ({ exam }) => ({ exam_code: exam, rows: COVERAGE }));
route("POST", "/cms/questions/import", (_p, o) => {
  const { csv } = o.body as { csv: string };
  const lines = csv.trim().split(/\r?\n/);
  const header = (lines.shift() ?? "").split(",").map((h) => h.trim());
  const required = ["type", "exam_code", "domain", "objective", "difficulty", "stem", "option_a", "option_b", "correct", "original_confirmed"];
  const missing = required.filter((r) => !header.includes(r));
  if (missing.length) fail(400, "CSV_HEADER", `Missing columns: ${missing.join(", ")}`);
  const res: CsvImportResult = { imported: 0, errors: [] };
  lines.forEach((line, i) => {
    const cells = line.split(",");
    const row = Object.fromEntries(header.map((h, j) => [h, (cells[j] ?? "").trim()]));
    const rowNo = i + 2;
    if (!["single", "multi", "fill"].includes(row.type!)) return res.errors.push({ row: rowNo, message: `Unknown type "${row.type}"` });
    const diff = Number(row.difficulty);
    if (!(diff >= 1 && diff <= 5)) return res.errors.push({ row: rowNo, message: "Difficulty must be 1 to 5" });
    if (!row.stem) return res.errors.push({ row: rowNo, message: "Stem is empty" });
    if (!/^[a-d](\|[a-d])*$/.test(row.correct ?? "")) return res.errors.push({ row: rowNo, message: "Correct must be a letter a–d (use | for several)" });
    if (row.original_confirmed?.toLowerCase() !== "yes") return res.errors.push({ row: rowNo, message: "original_confirmed must be yes" });
    res.imported++;
    state.cms.unshift({
      id: uid("cms"),
      kind: "question",
      title: row.stem!.slice(0, 60),
      track_slug: TRACK.slug,
      module_title: "Imported",
      status: "draft",
      version: 1,
      author: CMS_USER,
      reviewer: null,
      updated_at: now(),
      objective_tags: [`${row.exam_code} ${row.objective}`],
      body: {
        kind: "question",
        type: row.type as QuestionDraft["type"],
        exam_code: row.exam_code!,
        domain: row.domain!,
        objective: row.objective!,
        difficulty: diff as QuestionDraft["difficulty"],
        stem: row.stem!,
        options: (["a", "b", "c", "d"] as const)
          .filter((k) => row[`option_${k}`])
          .map((k) => ({ id: k, text: row[`option_${k}`]!, correct: row.correct!.split("|").includes(k), explanation: "" })),
        scoring: "all_or_nothing",
        original_confirmed: true,
      },
    });
    return undefined;
  });
  save();
  return res;
});

/* ---------- transport ---------- */

export const mockTransport: Transport = async <T,>(method: Method, path: string, opts: RequestOptions = {}): Promise<T> => {
  await sleep(30 + Math.random() * 70);
  const clean = path.split("?")[0]!;
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = clean.match(r.pattern);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1]!)]));
    const out = await r.handler(params, opts);
    // return copies so screens can't mutate mock state by accident
    return (out === undefined ? undefined : structuredClone(out)) as T;
  }
  throw new ApiRequestError(404, "NOT_FOUND", `Mock has no route for ${method} ${clean}`);
};

export { SOLUTIONS };
