/*
 * Mock of the account, onboarding, access, payments, exam engine, readiness,
 * gamification, certificates, community and notification endpoints.
 * It follows the rules the Django API must enforce; see docs/HANDOVER.md.
 */
import type {
  AccessState,
  AccessStatus,
  AppNotification,
  AttemptResult,
  AttemptState,
  Badge,
  Certificate,
  CohortOption,
  DomainScore,
  Enrollment,
  ExamInfo,
  IdCheckStatus,
  ItemResponse,
  Leaderboard,
  Me,
  MePatch,
  NotificationPreference,
  OnboardingAnswers,
  Payment,
  PaymentIntent,
  PaymentIntentBody,
  Plan,
  Post,
  ProctorEventType,
  QuestionView,
  Readiness,
  Recommendation,
  SignupBody,
  StreakInfo,
  Thread,
  ThreadDetail,
  XpEntry,
} from "../types";
import { fail, mockCore, now, route, trackPercent, uid } from "./server";
import { MODULES, OTHER_TRACKS, TRACK, UNITS } from "./seed-learning";
import { BLUEPRINTS, DOMAINS, QUESTIONS, type SeedBlueprint, type SeedQuestion } from "./seed-exams";

/* ---------- time helpers (learner time zone defaults to Africa/Accra = UTC, §6.2) ---------- */

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();
const daysAgo = (d: number) => iso(Date.now() - d * DAY);
const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
const startOfWeek = (t = Date.now()) => {
  const d = new Date(t);
  const diff = (d.getUTCDay() + 6) % 7; // Monday = 0
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff);
};

/* ---------- persisted state ---------- */

interface Account {
  id: string;
  name: string;
  nickname: string;
  email: string;
  phone: string;
  occupation: string;
  timezone: string;
  birth_year: number;
  password: string;
  onboarded: boolean;
  kobi_quiet: boolean;
  leaderboard_opt_in: boolean;
  portfolio_opt_in: boolean;
  handle: string;
  two_factor: boolean;
}

interface Attempt {
  id: string;
  blueprint_id: string;
  question_ids: string[];
  pilot_ids: string[];
  /** Shuffled option or item order per question (§4.3). */
  orders: Record<string, string[]>;
  responses: Record<number, ItemResponse | null>;
  flagged: number[];
  started_at: number;
  deadline: number | null;
  status: "in_progress" | "submitted";
  flags: number;
  result?: AttemptResult;
}

interface MockHistory {
  date: string;
  score: number;
  domains: DomainScore[];
}

interface XState {
  /** Completed mock exams, for the readiness gate. Seeded on first read. */
  mockHistory?: MockHistory[];
  /** Last 30 answer credits per domain, for mastery. Seeded on first read. */
  answers?: Record<string, number[]>;
  /** Badges are kept once earned, even if mastery dips later. Badge id → earned at. Seeded on first read. */
  badges?: Record<string, string>;
  signedIn: boolean;
  account: Account | null;
  enrollment: { id: string; track_slug: string; cohort_id: string; cohort_name: string } | null;
  access: {
    state: AccessState;
    idle_days: number;
    tokens: number;
    paused_until: string | null;
    comeback_used: boolean;
    comeback_ends: string | null;
    comeback_done: number;
    paid_until: string | null;
  };
  payments: Payment[];
  intents: Record<string, PaymentIntent & { created: number; phone?: string; key: string }>;
  attempts: Record<string, Attempt>;
  idChecks: Record<string, { status: IdCheckStatus; at: number }>;
  official: Readiness["official_result"];
  ledger: XpEntry[];
  activeDays: string[];
  certs: Certificate[];
  threads: Thread[];
  posts: Record<string, Post[]>;
  notifications: AppNotification[];
  prefs: NotificationPreference[];
  otp: Record<string, string>;
  verified: Record<string, boolean>;
  failedLogins: number;
  firstQuizPass: Record<string, boolean>;
}

const KEY = "cohort-mock-x-v1";

const DEMO_ACCOUNT: Account = {
  id: "usr-me",
  name: "Abena Ofori",
  nickname: "",
  email: "abena@example.com",
  phone: "0241234567",
  occupation: "Student",
  timezone: "Africa/Accra",
  birth_year: 2004,
  password: "demo-password",
  onboarded: true,
  kobi_quiet: false,
  leaderboard_opt_in: false,
  portfolio_opt_in: false,
  handle: "abena-ofori",
  two_factor: false,
};

const DEFAULT_PREFS: NotificationPreference[] = [
  { type: "access_warning", label: "Access warnings (days 5, 9 and 12)", essential: true, channels: { in_app: true, email: true, whatsapp: true, sms: true } },
  { type: "receipt", label: "Payment receipts", essential: true, channels: { in_app: true, email: true } },
  { type: "weekly_summary", label: "Weekly progress summary", essential: false, channels: { email: true } },
  { type: "streak_reminder", label: "Streak reminders", essential: false, channels: { push: true } },
  { type: "mentor_feedback", label: "Mentor feedback ready", essential: false, channels: { in_app: true, push: true, whatsapp: true } },
  { type: "exam_reminder", label: "Exam reminders", essential: false, channels: { in_app: true, email: true, whatsapp: true } },
  { type: "community_reply", label: "Replies to your questions", essential: false, channels: { in_app: true } },
];

function demoState(): XState {
  return {
    signedIn: true,
    account: { ...DEMO_ACCOUNT },
    enrollment: { id: "enr-me", track_slug: TRACK.slug, cohort_id: "coh-1", cohort_name: "Foundation · Jan 2027" },
    access: { state: "active_free", idle_days: 0, tokens: 2, paused_until: null, comeback_used: false, comeback_ends: null, comeback_done: 0, paid_until: null },
    payments: [],
    intents: {},
    attempts: {},
    idChecks: {},
    official: null,
    ledger: [
      { id: "xp-1", amount: 50, reason: "Mock exam completed", at: daysAgo(12) },
      { id: "xp-2", amount: 50, reason: "Mock exam: 85% or higher", at: daysAgo(12) },
      { id: "xp-3", amount: 10, reason: "How data moves: packets and ports", at: daysAgo(9) },
      { id: "xp-4", amount: 15, reason: "Spot the risky ports (1 hint used)", at: daysAgo(8) },
      { id: "xp-5", amount: 40, reason: "Lab: explore a Linux network", at: daysAgo(7) },
      { id: "xp-6", amount: 25, reason: "Domain badge: Security Operations", at: daysAgo(6) },
      { id: "xp-7", amount: 50, reason: "Mock exam completed", at: daysAgo(5) },
      { id: "xp-8", amount: 15, reason: "Answer marked helpful", at: daysAgo(3) },
      { id: "xp-9", amount: 15, reason: "Answer marked helpful", at: daysAgo(1) },
    ],
    activeDays: [1, 2, 3, 4, 6, 7, 8, 9, 12, 13, 16, 20, 21, 22, 27].map((d) => dayKey(Date.now() - d * DAY)),
    certs: [],
    threads: [
      { id: "th-1", module_id: "mod-1", module_title: "Networking basics", title: "Why is 443 safer than 80 if both are just ports?", author: "Kofi B.", created_at: daysAgo(6), reply_count: 2, solved: true },
      { id: "th-2", module_id: "mod-1", module_title: "Networking basics", title: "ss -tuln or netstat: which should I learn?", author: "Abena O.", created_at: daysAgo(2), reply_count: 1, solved: false },
      { id: "th-3", module_id: "mod-2", module_title: "Linux command line", title: "grep -c vs wc -l for counting failures?", author: "Akua D.", created_at: daysAgo(1), reply_count: 1, solved: false },
    ],
    posts: {
      "th-1": [
        { id: "p-1", author: "Kofi B.", body: "The lesson says 443 is HTTPS. But a port is just a number. What actually makes it safer?", created_at: daysAgo(6), helpful: false, mine: false },
        { id: "p-2", author: "Esi O.", body: "The port itself isn't safer. HTTPS on 443 encrypts the traffic with TLS, so people on the same Wi-Fi can't read it. Plain HTTP on 80 sends everything as readable text.", created_at: daysAgo(6), helpful: true, mine: false },
        { id: "p-3", author: "Yaw A.", body: "Also: you could run HTTPS on another port. 443 is just the default browsers expect.", created_at: daysAgo(5), helpful: false, mine: false },
      ],
      "th-2": [
        { id: "p-4", author: "Abena O.", body: "Some tutorials use netstat -tuln and the lab uses ss -tuln. Do I need both?", created_at: daysAgo(2), helpful: false, mine: true },
        { id: "p-5", author: "Yaw A.", body: "ss is the newer tool and is installed on most current Linux systems; netstat may not be. Learn ss, and you'll recognise netstat when you see it.", created_at: daysAgo(2), helpful: false, mine: false },
      ],
      "th-3": [
        { id: "p-6", author: "Akua D.", body: "Is there a difference between grep -c 'Failed password' and grep 'Failed password' | wc -l?", created_at: daysAgo(1), helpful: false, mine: false },
        { id: "p-7", author: "Kwame A.", body: "Same count for a single file. grep -c is one process instead of two, and with several files it prints a count per file.", created_at: daysAgo(1), helpful: false, mine: false },
      ],
    },
    notifications: [
      { id: "n-1", type: "community_reply", title: "Yaw replied to your question", body: "ss -tuln or netstat: which should I learn?", at: daysAgo(2), read: false, href: "/community/t/th-2" },
      { id: "n-2", type: "badge", title: "New badge: Security Operations", body: "You reached 75% mastery in Security Operations.", at: daysAgo(6), read: false, href: "/achievements" },
      { id: "n-3", type: "weekly_summary", title: "Your week in Cohort Learn", body: "3 units done, 90 XP. Keep going!", at: daysAgo(7), read: true },
      { id: "n-4", type: "welcome", title: "Welcome to Foundation · Jan 2027", body: "Your cohort's weekly schedule is on the track map.", at: daysAgo(30), read: true, href: "/learn/cybersecurity" },
    ],
    prefs: structuredClone(DEFAULT_PREFS),
    otp: {},
    verified: {},
    failedLogins: 0,
    firstQuizPass: {},
  };
}

const hasStorage = () => typeof window !== "undefined" && (() => { try { return !!window.localStorage; } catch { return false; } })();

let x: XState = (() => {
  if (!hasStorage()) return demoState();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...demoState(), ...(JSON.parse(raw) as Partial<XState>) } : demoState();
  } catch {
    return demoState();
  }
})();

function save() {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(x));
  } catch {
    /* storage full or blocked: keep in memory */
  }
}

mockCore.onReset(() => {
  x = demoState();
  save();
});

/* ---------- auth helpers ---------- */

function account(): Account {
  if (!x.signedIn || !x.account) fail(401, "UNAUTHENTICATED", "Please log in.");
  return x.account!;
}

const normalise = (c: string) => c.trim().toLowerCase().replace(/\s+/g, "");
const isEmail = (c: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.trim());
/** Ghana mobile numbers: 0XXXXXXXXX or +233XXXXXXXXX. */
const isPhone = (c: string) => /^(\+233|0)\d{9}$/.test(normalise(c));
const sameContact = (a: Account, c: string) => normalise(a.email) === normalise(c) || normalise(a.phone) === normalise(c).replace(/^\+233/, "0");

function me(): Me {
  const a = account();
  return {
    id: a.id,
    name: a.name,
    email: a.email,
    phone: a.phone,
    nickname: a.nickname ?? "",
    occupation: a.occupation,
    timezone: a.timezone,
    roles: [{ role: "learner" }],
    xp_total: xpTotal(),
    streak_days: streak().current,
    kobi_quiet: a.kobi_quiet,
    onboarded: a.onboarded,
    leaderboard_opt_in: a.leaderboard_opt_in,
    portfolio_opt_in: a.portfolio_opt_in,
    portfolio_handle: a.handle,
    two_factor_enabled: a.two_factor,
  };
}

/* ---------- XP, activity and access hooks ---------- */

const xpTotal = () => x.ledger.reduce((s, e) => s + e.amount, 0);

function award(amount: number, reason: string) {
  if (amount <= 0) return;
  x.ledger.unshift({ id: uid("xp"), amount, reason, at: now() });
}

/** Qualifying activity (§6.2): resets the idle clock, counts for streaks and comeback challenges. */
function activity() {
  const today = dayKey(Date.now());
  if (!x.activeDays.includes(today)) x.activeDays.push(today);
  const a = x.access;
  if (a.state === "at_risk" || a.state === "active_free") {
    a.state = "active_free";
    a.idle_days = 0;
  } else if (a.state === "comeback") {
    a.comeback_done += 1;
    if (a.comeback_done >= 5) {
      a.state = "active_free";
      a.idle_days = 0;
    }
  }
}

mockCore.onAward((amount, reason) => {
  if (!x.signedIn) return;
  award(amount, reason);
  activity();
  save();
});

mockCore.addWriteGuard(() => {
  if (!x.signedIn) return;
  const s = currentAccess().state;
  if (s === "paused") fail(403, "ACCESS_PAUSED", "Your access is paused. Resume it to submit work.");
  if (s === "lapsed") fail(403, "ACCESS_LAPSED", "Your free access has lapsed. Start a comeback challenge or choose a plan to keep submitting.");
});

function currentAccess() {
  const a = x.access;
  if (a.state === "paused" && a.paused_until && Date.parse(a.paused_until) < Date.now()) {
    a.state = "active_free";
    a.idle_days = 0;
    a.paused_until = null;
  }
  if (a.state === "comeback" && a.comeback_ends && Date.parse(a.comeback_ends) < Date.now() && a.comeback_done < 5) a.state = "lapsed";
  if (a.state === "active_paid" && a.paid_until && Date.parse(a.paid_until) < Date.now()) a.state = "lapsed";
  return a;
}

function accessStatus(): AccessStatus {
  const a = currentAccess();
  return {
    enrollment_id: x.enrollment?.id ?? "",
    state: a.state,
    idle_days: a.idle_days,
    at_risk_after_days: 5,
    lapse_after_days: 14,
    pause_tokens_left: a.tokens,
    pause_max_days: 14,
    paused_until: a.paused_until,
    comeback: { available: a.state === "lapsed" && !a.comeback_used, ends_at: a.comeback_ends, required_units: 5, completed_units: a.comeback_done },
    paid_until: a.paid_until,
    freeze: null,
    read_only: a.state === "paused" || a.state === "lapsed",
  };
}

/** Mock tools: show the onboarding screens again for the demo learner. */
export function replayMockOnboarding() {
  if (!x.account) return;
  x.account.onboarded = false;
  save();
}

/** Mock tools: put the learner in a given access state to see the banners and rules. */
export function setMockAccessState(state: AccessState) {
  const a = x.access;
  a.state = state;
  a.paused_until = null;
  a.comeback_ends = null;
  a.comeback_done = 0;
  if (state === "active_free") a.idle_days = 0;
  if (state === "at_risk") a.idle_days = 6;
  if (state === "lapsed") {
    a.idle_days = 14;
    a.comeback_used = false;
  }
  if (state === "paused") {
    a.paused_until = iso(Date.now() + 7 * DAY);
    a.tokens = Math.max(0, a.tokens - 1);
  }
  if (state === "comeback") {
    a.comeback_used = true;
    a.comeback_ends = iso(Date.now() + 5 * DAY);
    a.comeback_done = 2;
  }
  if (state === "active_paid") a.paid_until = iso(Date.now() + 30 * DAY);
  save();
}

/* ---------- auth routes (§13.2) ---------- */

route("POST", "/auth/otp/send", (_p, o) => {
  const b = o.body as { channel: "email" | "sms"; contact: string; purpose: string };
  const c = (b.contact ?? "").trim();
  if (b.channel === "email" ? !isEmail(c) : !isPhone(c))
    fail(400, "CONTACT_INVALID", b.channel === "email" ? "Enter a valid email address." : "Enter a Ghana mobile number, like 024 123 4567.", { field: "contact" });
  if (b.purpose === "signup" && x.account && sameContact(x.account, c)) fail(409, "ACCOUNT_EXISTS", "There's already an account with this. Log in instead.", { field: "contact" });
  x.otp[normalise(c)] = "123456";
  x.verified[normalise(c)] = false;
  save();
  return { sent: true, expires_in: 600, demo_code: "123456" };
});

route("POST", "/auth/otp/verify", (_p, o) => {
  const b = o.body as { contact: string; code: string };
  const k = normalise(b.contact ?? "");
  if (!x.otp[k] || x.otp[k] !== (b.code ?? "").trim()) fail(400, "OTP_INVALID", "That code isn't right. Check the latest message and try again.", { field: "code" });
  x.verified[k] = true;
  save();
  return { verified: true };
});

const WEAK = ["password", "password1", "password123", "123456789", "qwerty123", "iloveyou", "12345678", "abc12345"];

route("POST", "/auth/signup", (_p, o) => {
  const b = o.body as SignupBody;
  const k = normalise(b.contact ?? "");
  if (!x.verified[k]) fail(400, "CONTACT_NOT_VERIFIED", "Verify your email or phone first.", { field: "contact" });
  if (!(b.name ?? "").trim()) fail(400, "NAME_REQUIRED", "Tell us your name.", { field: "name" });
  if ((b.password ?? "").length < 10) fail(400, "PASSWORD_SHORT", "Use at least 10 characters.", { field: "password" });
  if (WEAK.includes(b.password.toLowerCase())) fail(400, "PASSWORD_BREACHED", "This password appears in known data breaches. Choose another.", { field: "password" });
  const year = new Date().getUTCFullYear();
  if (!b.birth_year || b.birth_year < year - 100 || b.birth_year > year - 10) fail(400, "BIRTH_YEAR_INVALID", "Enter the year you were born.", { field: "birth_year" });
  // Under 18: guardian consent (§15.4). The legal policy is still to be confirmed (§24 item 10).
  if (year - b.birth_year < 18 && !(b.guardian?.consent && b.guardian.name.trim() && b.guardian.contact.trim()))
    fail(400, "GUARDIAN_REQUIRED", "Learners under 18 need a parent or guardian's consent.", { field: "guardian" });
  if (!b.accepted_terms) fail(400, "TERMS_REQUIRED", "Accept the terms and privacy policy to continue.", { field: "accepted_terms" });
  const name = b.name.trim();
  x = {
    ...demoState(),
    account: {
      ...DEMO_ACCOUNT,
      id: uid("usr"),
      name,
      email: b.channel === "email" ? b.contact.trim() : "",
      phone: b.channel === "sms" ? b.contact.trim() : "",
      occupation: (b.occupation ?? "").trim(),
      birth_year: b.birth_year,
      password: b.password,
      onboarded: false,
      handle: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "learner",
    },
    enrollment: null,
    ledger: [],
    activeDays: [],
    notifications: [],
    threads: demoState().threads.filter((t) => t.author !== "Abena O."),
  };
  mockCore.freshLearner();
  save();
  return { access: "mock-access-token", user: me() };
});

route("POST", "/auth/login", (_p, o) => {
  const b = o.body as { contact: string; password: string; otp?: string };
  if (x.failedLogins >= 5) fail(429, "LOCKED_OUT", "Too many attempts. Wait 15 minutes, or reset your password.");
  const a = x.account;
  if (!a || !sameContact(a, b.contact ?? "") || a.password !== b.password) {
    x.failedLogins += 1;
    save();
    fail(401, "INVALID_CREDENTIALS", "That email, phone or password isn't right.");
  }
  // Optional two-factor for learners (§15.3): a code to the phone after the password.
  if (a!.two_factor) {
    const k = normalise(a!.phone || a!.email);
    if (!b.otp) {
      x.otp[k] = "123456";
      save();
      fail(401, "TWO_FACTOR_REQUIRED", "Enter the 6-digit code we sent to your phone.", { field: "otp", demo_code: "123456" });
    }
    if (x.otp[k] !== b.otp!.trim()) fail(401, "OTP_INVALID", "That code isn't right.", { field: "otp" });
  }
  x.failedLogins = 0;
  x.signedIn = true;
  save();
  return { access: "mock-access-token", user: me() };
});

route("POST", "/auth/refresh", () => (x.signedIn && x.account ? { access: "mock-access-token" } : fail(401, "UNAUTHENTICATED", "Please log in.")));

route("POST", "/auth/logout", () => {
  x.signedIn = false;
  save();
  return undefined;
});

route("POST", "/auth/password-reset", (_p, o) => {
  const b = o.body as { contact: string; code: string; password: string };
  const k = normalise(b.contact ?? "");
  if (!x.account || !sameContact(x.account, b.contact ?? "")) fail(404, "ACCOUNT_NOT_FOUND", "We couldn't find an account with that email or phone.", { field: "contact" });
  if (x.otp[k] !== (b.code ?? "").trim()) fail(400, "OTP_INVALID", "That code isn't right.", { field: "code" });
  if ((b.password ?? "").length < 10) fail(400, "PASSWORD_SHORT", "Use at least 10 characters.", { field: "password" });
  if (WEAK.includes(b.password.toLowerCase())) fail(400, "PASSWORD_BREACHED", "This password appears in known data breaches. Choose another.", { field: "password" });
  x.account!.password = b.password;
  x.failedLogins = 0;
  save();
  return { ok: true };
});

/* ---------- me and settings ---------- */

route("GET", "/me", () => me());
route("PATCH", "/me", (_p, o) => {
  const a = account();
  const b = o.body as MePatch;
  if (typeof b.name === "string") {
    if (!b.name.trim()) fail(400, "NAME_REQUIRED", "Your name can't be empty.", { field: "name" });
    a.name = b.name.trim();
  }
  if (typeof b.nickname === "string") {
    const n = b.nickname.trim().replace(/\s+/g, " ");
    if (n.length < 2 || n.length > 20) fail(400, "NICKNAME_LENGTH", "Pick a name between 2 and 20 characters.", { field: "nickname" });
    if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(n)) fail(400, "NICKNAME_CHARS", "Use letters, numbers, spaces, dots, dashes or underscores.", { field: "nickname" });
    if (PEERS.some((p) => p.toLowerCase() === n.toLowerCase())) fail(409, "NICKNAME_TAKEN", "Someone in your cohort already uses that name. Try another.", { field: "nickname" });
    a.nickname = n;
  }
  if (typeof b.occupation === "string") a.occupation = b.occupation.trim();
  if (typeof b.timezone === "string") a.timezone = b.timezone;
  if (typeof b.kobi_quiet === "boolean") a.kobi_quiet = b.kobi_quiet;
  if (typeof b.leaderboard_opt_in === "boolean") a.leaderboard_opt_in = b.leaderboard_opt_in;
  if (typeof b.portfolio_opt_in === "boolean") a.portfolio_opt_in = b.portfolio_opt_in;
  save();
  return me();
});

route("GET", "/me/export", () => {
  const a = account();
  const { password: _pw, ...profile } = a;
  return { exported_at: now(), profile, enrollment: x.enrollment, xp_ledger: x.ledger, payments: x.payments, certificates: x.certs, active_days: x.activeDays };
});

route("POST", "/me/delete", (_p, o) => {
  account();
  if ((o.body as { confirm?: string })?.confirm !== "DELETE") fail(400, "CONFIRM_REQUIRED", "Type DELETE to confirm.", { field: "confirm" });
  if (!(o.body as { password?: string })?.password) fail(400, "WRONG_PASSWORD", "That password isn't right.", { field: "password" });
  // Personal data goes; anonymised records for certificates and statistics stay (§15.4).
  x = { ...demoState(), signedIn: false, account: null, enrollment: null };
  save();
  return { ok: true };
});

route("POST", "/me/two-factor", (_p, o) => {
  const a = account();
  const contact = a.phone || a.email;
  if (x.otp[normalise(contact)] !== ((o.body as { code?: string })?.code ?? "").trim()) fail(400, "OTP_INVALID", "That code isn't right.", { field: "code" });
  a.two_factor = true;
  save();
  return me();
});
route("DELETE", "/me/two-factor", () => {
  account().two_factor = false;
  save();
  return me();
});

route("GET", "/me/notifications", () => {
  account();
  return [...x.notifications].sort((p, q) => q.at.localeCompare(p.at));
});
route("POST", "/me/notifications/read", (_p, o) => {
  account();
  const ids = (o.body as { ids?: string[] })?.ids;
  x.notifications.forEach((n) => {
    if (!ids || ids.includes(n.id)) n.read = true;
  });
  save();
  return { ok: true };
});
route("GET", "/me/notification-preferences", () => {
  account();
  return x.prefs;
});
route("PUT", "/me/notification-preferences", (_p, o) => {
  account();
  const next = o.body as NotificationPreference[];
  for (const p of next) {
    const cur = x.prefs.find((c) => c.type === p.type);
    if (!cur) continue;
    // Access warnings and receipts can't be turned off (§8.2).
    if (cur.essential && !Object.values(p.channels).some(Boolean)) fail(400, "ESSENTIAL_NOTIFICATION", `${cur.label} can't be turned off.`);
    cur.channels = { ...p.channels };
  }
  save();
  return x.prefs;
});

/* ---------- onboarding and enrollment (§19.1) ---------- */

const ALL_TRACKS = [TRACK, ...OTHER_TRACKS];
const COHORTS: CohortOption[] = [
  { id: "coh-3", name: "Pilot · Dec 2026", track_slug: TRACK.slug, start_date: "2026-12-01" },
  { id: "coh-1", name: "Foundation · Jan 2027", track_slug: TRACK.slug, start_date: "2027-01-11" },
];

route("POST", "/me/onboarding", (_p, o): Recommendation => {
  account();
  const b = o.body as OnboardingAnswers;
  if (!b.goal || !b.experience || !b.weekly_hours) fail(400, "ANSWERS_REQUIRED", "Answer all three questions.");
  const wanted = ALL_TRACKS.find((t) => t.slug === b.goal);
  const track = wanted ?? TRACK;
  const open = track.status === "open";
  const level = "Level 1 · Fundamentals (the 8-week Foundation)";
  const reason =
    b.goal === "unsure"
      ? "Foundation teaches skills every track uses: the command line, networking basics and Python. Start here and choose your track as you go."
      : b.experience === "working"
        ? `You already have some experience, so you'll move quickly through the early modules. Every ${track.name} learner still starts with Foundation so nothing is missed.`
        : `Every ${track.name} learner starts with Foundation: short lessons and lots of practice, from complete beginner.`;
  const weekly_plan =
    b.weekly_hours === "lt5"
      ? "About 4 hours a week. That's under the cohort's suggested 6, so plan your weeks and keep your 2 pause tokens for busy times."
      : b.weekly_hours === "5to10"
        ? "6 to 8 hours a week keeps you on the cohort schedule: about one module a week."
        : "10 or more hours a week. You can work ahead of your cohort; self-paced learners may finish early.";
  return {
    track_slug: track.slug,
    track_name: track.name,
    track_open: open,
    level_name: level,
    reason,
    weekly_plan,
    alternative: open ? undefined : { track_slug: TRACK.slug, track_name: TRACK.name, level_name: level },
    cohorts: COHORTS,
  };
});

route("POST", "/enrollments", (_p, o): Enrollment => {
  const a = account();
  const b = o.body as { track_slug: string; cohort_id: string; accepted_access_rules?: boolean };
  if (!b.accepted_access_rules) fail(400, "ACCESS_RULES_NOT_ACCEPTED", "Read and accept how free access works first.", { field: "accepted_access_rules" });
  const t = ALL_TRACKS.find((tr) => tr.slug === b.track_slug) ?? fail(404, "TRACK_NOT_FOUND", "Track not found.");
  if (t.status !== "open") fail(409, "TRACK_NOT_OPEN", `${t.name} opens with a later cohort.`);
  const c = COHORTS.find((co) => co.id === b.cohort_id) ?? fail(400, "COHORT_REQUIRED", "Choose a cohort.", { field: "cohort_id" });
  x.enrollment = { id: uid("enr"), track_slug: t.slug, cohort_id: c.id, cohort_name: c.name };
  x.access = { ...demoState().access };
  a.onboarded = true;
  x.notifications.unshift({ id: uid("n"), type: "welcome", title: `Welcome to ${c.name}`, body: "Your cohort's weekly schedule is on the track map.", at: now(), read: false, href: `/learn/${t.slug}` });
  save();
  return { id: x.enrollment.id, track_slug: t.slug, track_name: t.name, cohort_id: c.id, cohort_name: c.name, percent: trackPercent() };
});

route("GET", "/me/enrollments", (): Enrollment[] => {
  account();
  if (!x.enrollment) return [];
  const t = ALL_TRACKS.find((tr) => tr.slug === x.enrollment!.track_slug) ?? TRACK;
  return [{ id: x.enrollment.id, track_slug: t.slug, track_name: t.name, cohort_id: x.enrollment.cohort_id, cohort_name: x.enrollment.cohort_name, percent: trackPercent() }];
});

/* ---------- access (§6) ---------- */

route("GET", "/me/access", () => {
  account();
  const s = accessStatus();
  save();
  return s;
});
route("POST", "/me/access/pause", (_p, o) => {
  account();
  const a = currentAccess();
  const days = Number((o.body as { days?: number })?.days);
  if (a.state !== "active_free" && a.state !== "at_risk") fail(409, "PAUSE_NOT_ALLOWED", "You can pause only while your free access is active.");
  if (a.tokens <= 0) fail(409, "NO_PAUSE_TOKENS", "You've used both pause tokens for this level.");
  if (!(days >= 1 && days <= 14)) fail(400, "PAUSE_DAYS_INVALID", "Pause for 1 to 14 days.", { field: "days" });
  a.state = "paused";
  a.paused_until = iso(Date.now() + days * DAY);
  a.tokens -= 1;
  save();
  return accessStatus();
});
route("POST", "/me/access/resume", () => {
  account();
  const a = currentAccess();
  if (a.state !== "paused") fail(409, "NOT_PAUSED", "Your access isn't paused.");
  a.state = "active_free";
  a.idle_days = 0;
  a.paused_until = null;
  save();
  return accessStatus();
});
route("POST", "/me/access/comeback", () => {
  account();
  const a = currentAccess();
  if (a.state !== "lapsed" || a.comeback_used) fail(409, "COMEBACK_NOT_AVAILABLE", "A comeback challenge is available once per level, after free access lapses.");
  a.state = "comeback";
  a.comeback_used = true;
  a.comeback_ends = iso(Date.now() + 7 * DAY);
  a.comeback_done = 0;
  save();
  return accessStatus();
});

/* ---------- payments (§8.1) ---------- */

// Placeholder prices until the product lead sets them (§24 item 4). Amounts are integer pesewas.
const PLANS: Plan[] = [
  { id: "monthly", name: "Monthly", description: "Full access for 30 days. Renew whenever you like.", amount_pesewas: 5000, currency: "GHS", period: "month" },
  { id: "level", name: "Per level", description: "Full access until you finish your current level.", amount_pesewas: 15000, currency: "GHS", period: "level" },
];

route("GET", "/plans", () => PLANS);

const publicIntent = ({ created: _c, phone: _ph, key: _k, ...pub }: XState["intents"][string]): PaymentIntent => pub;

route("POST", "/payments/intents", (_p, o) => {
  account();
  // Each payment reference is processed once, even if the request repeats (§8.1, §13.1).
  const key = o.idempotencyKey ?? uid("key");
  const existing = Object.values(x.intents).find((i) => i.key === key);
  if (existing) return publicIntent(existing);
  const b = o.body as PaymentIntentBody;
  const plan = PLANS.find((p) => p.id === b.plan_id) ?? fail(400, "PLAN_INVALID", "Choose a plan.", { field: "plan_id" });
  if (b.channel === "momo") {
    if (!b.network) fail(400, "NETWORK_REQUIRED", "Choose your mobile money network.", { field: "network" });
    if (!isPhone(b.phone ?? "")) fail(400, "PHONE_INVALID", "Enter the 10-digit number on your MoMo wallet, like 024 123 4567.", { field: "phone" });
  }
  const reference = `CL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const intent = {
    reference,
    status: "pending" as const,
    amount_pesewas: plan.amount_pesewas,
    currency: "GHS" as const,
    plan_id: plan.id,
    channel: b.channel,
    message: b.channel === "momo" ? "Approve the payment on your phone. Enter your MoMo PIN there, never on this website." : "Complete the payment on the secure card page.",
    authorization_url: b.channel === "card" ? "about:blank" : undefined,
    created: Date.now(),
    phone: b.phone,
    key,
  };
  x.intents[reference] = intent;
  save();
  return publicIntent(intent);
});

/** The provider's webhook, simulated: verified a few seconds after the intent (§8.1 flow). */
function settle(ref: string) {
  const i = x.intents[ref];
  if (!i || i.status !== "pending" || Date.now() - i.created < 6000) return;
  // Test numbers ending in 0000 are declined, so the failure path can be checked.
  i.status = i.phone && normalise(i.phone).endsWith("0000") ? "failed" : "succeeded";
  if (i.status === "failed") {
    i.message = "The payment was declined on your phone, or it timed out. Nothing was charged.";
    return;
  }
  const plan = PLANS.find((p) => p.id === i.plan_id)!;
  const network = i.channel === "momo" ? "Mobile money" : "Card";
  x.payments.unshift({ reference: ref, plan_name: plan.name, amount_pesewas: i.amount_pesewas, currency: "GHS", method: network, status: "succeeded", created_at: now() });
  // recordPayment on the access engine (§6.3), only after server verification.
  x.access.state = "active_paid";
  x.access.paid_until = iso(Date.now() + (plan.period === "month" ? 30 : 70) * DAY);
  x.notifications.unshift({ id: uid("n"), type: "receipt", title: "Payment received", body: `GHS ${(i.amount_pesewas / 100).toFixed(2)} for ${plan.name}. Your receipt is in Billing.`, at: now(), read: false, href: "/billing" });
}

route("GET", "/payments/:reference", ({ reference }) => {
  account();
  settle(reference!);
  save();
  const intent = x.intents[reference!] ?? fail(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  return publicIntent(intent);
});
route("POST", "/payments/:reference/verify", ({ reference }) => {
  account();
  settle(reference!);
  save();
  const intent = x.intents[reference!] ?? fail(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  return publicIntent(intent);
});
// Demo numbers never ask for a one-time code, so there is nothing waiting for one here.
route("POST", "/payments/:reference/otp", ({ reference }) => {
  account();
  x.intents[reference!] ?? fail(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  return fail(422, "OTP_NOT_EXPECTED", "This payment is not waiting for a one-time code.");
});
route("GET", "/me/payments", () => {
  account();
  Object.keys(x.intents).forEach(settle);
  save();
  return x.payments;
});

/* ---------- exam engine (§4) ---------- */

const flag = (name: string) => {
  try {
    return typeof window !== "undefined" && localStorage.getItem(name) === "1";
  } catch {
    return false;
  }
};
const blueprint = (id: string) => BLUEPRINTS.find((b) => b.id === id) ?? fail(404, "EXAM_NOT_FOUND", "Exam not found.");
const question = (id: string) => QUESTIONS.find((q) => q.id === id)!;
const timeLimit = (bp: SeedBlueprint) => (bp.time_limit_minutes === null ? null : flag("cohort-mock-short-exams") ? 3 : bp.time_limit_minutes);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Largest-remainder split of the question count across domain weights (§4.3). */
function perDomain(total: number): Record<string, number> {
  const raw = DOMAINS.map((d) => ({ code: d.code, exact: (total * d.weight) / 100 }));
  const out = Object.fromEntries(raw.map((r) => [r.code, Math.floor(r.exact)]));
  let left = total - Object.values(out).reduce((s, n) => s + n, 0);
  for (const r of [...raw].sort((p, q) => (q.exact % 1) - (p.exact % 1))) {
    if (left-- <= 0) break;
    out[r.code] = (out[r.code] ?? 0) + 1;
  }
  return out;
}

function draw(bp: SeedBlueprint): { ids: string[]; pilots: string[] } {
  if (bp.question_ids) return { ids: shuffle(bp.question_ids), pilots: [] };
  const pool = QUESTIONS.filter((q) => !q.id.startsWith("qz-"));
  const counts = perDomain(bp.question_count);
  const picked = DOMAINS.flatMap((d) => shuffle(pool.filter((q) => q.domain === d.code && !q.pilot)).slice(0, counts[d.code]));
  const pilots = shuffle(pool.filter((q) => q.pilot)).slice(0, bp.pilot_count).map((q) => q.id);
  return { ids: shuffle([...picked.map((q) => q.id), ...pilots]), pilots };
}

function viewFor(q: SeedQuestion, order: string[] | undefined): QuestionView {
  const v = q.view;
  const by = <T extends { id: string }>(items: T[]) => (order ? order.map((id) => items.find((i) => i.id === id)!).filter(Boolean) : items);
  switch (v.type) {
    case "single":
    case "multi":
      return { ...v, options: by(v.options) };
    case "order":
    case "match":
      return { ...v, items: by(v.items) };
    default:
      return v;
  }
}

function orderable(q: SeedQuestion): string[] | null {
  const v = q.view;
  if (v.type === "single" || v.type === "multi") return v.options.map((o) => o.id);
  if (v.type === "order" || v.type === "match") return v.items.map((i) => i.id);
  return null;
}

const attemptsFor = (bpId: string) => Object.values(x.attempts).filter((a) => a.blueprint_id === bpId);

function examInfo(bp: SeedBlueprint): ExamInfo {
  const done = attemptsFor(bp.id).filter((a) => a.status === "submitted");
  const last = done.sort((p, q) => q.started_at - p.started_at)[0];
  const cooldownEnds = last && bp.cooldown_hours ? last.started_at + bp.cooldown_hours * 3_600_000 : 0;
  const inProgress = attemptsFor(bp.id).find((a) => a.status === "in_progress");
  // Scheduled windows (§4.5): Saturdays 9am to 1pm. Demo: always open.
  const sat = new Date();
  sat.setUTCDate(sat.getUTCDate() + ((6 - sat.getUTCDay() + 7) % 7 || 7));
  sat.setUTCHours(9, 0, 0, 0);
  return {
    id: bp.id,
    kind: bp.kind,
    title: bp.title,
    exam_code: bp.exam_code,
    question_count: bp.question_count + bp.pilot_count, // what the learner sees, trial items included
    time_limit_minutes: timeLimit(bp),
    pass_mark: bp.pass_mark,
    attempts_allowed: bp.attempts_allowed,
    attempts_used: done.length,
    cooldown_hours: bp.cooldown_hours,
    next_attempt_at: cooldownEnds > Date.now() ? iso(cooldownEnds) : null,
    allow_flag: bp.allow_flag,
    show_answers: bp.show_answers,
    proctored: bp.proctored,
    windows: bp.proctored ? [0, 7].map((w) => ({ starts_at: iso(sat.getTime() + w * 7 * DAY), ends_at: iso(sat.getTime() + w * 7 * DAY + 4 * 3_600_000) })) : [],
    open_now: true,
    domains: DOMAINS,
    in_progress_attempt_id: inProgress?.id ?? null,
    extra_time_percent: 0,
    best_score: done.some((a) => a.result) ? Math.max(...done.map((a) => a.result?.score ?? 0)) : null,
    passed: done.some((a) => a.result?.passed),
  };
}

route("GET", "/exams/:id", ({ id }) => {
  account();
  return examInfo(blueprint(id!));
});

route("GET", "/exams/:id/id-check", ({ id }) => {
  account();
  const c = x.idChecks[id!];
  // An admin approves it (§4.5). Demo: approved automatically after a few seconds.
  if (c?.status === "pending" && Date.now() - c.at > 3000) c.status = "approved";
  save();
  return { status: c?.status ?? "none" };
});
route("POST", "/exams/:id/id-check", ({ id }, o) => {
  account();
  const b = o.body as { id_photo?: string; selfie?: string };
  if (!b.id_photo) fail(400, "ID_PHOTO_REQUIRED", "Add a photo of your student ID or national ID card.", { field: "id_photo" });
  if (!b.selfie) fail(400, "SELFIE_REQUIRED", "Take a selfie so it can be matched to your ID.", { field: "selfie" });
  x.idChecks[id!] = { status: "pending", at: Date.now() };
  save();
  return { status: "pending" };
});

route("POST", "/exams/:id/attempts", ({ id }) => {
  account();
  const bp = blueprint(id!);
  const open = attemptsFor(bp.id).find((a) => a.status === "in_progress");
  if (open) {
    expireIfDue(open);
    if (open.status === "in_progress")
      return { attempt_id: open.id, blueprint_id: bp.id, total: open.question_ids.length, deadline_at: open.deadline ? iso(open.deadline) : null, server_now: now(), resumed: true };
  }
  const s = currentAccess().state;
  if (s === "paused" || s === "lapsed") fail(403, s === "paused" ? "ACCESS_PAUSED" : "ACCESS_LAPSED", "Your access is read-only right now. Resume, start a comeback or choose a plan to sit exams.");
  const info = examInfo(bp);
  if (bp.proctored && x.idChecks[bp.id]?.status !== "approved") fail(403, "ID_CHECK_REQUIRED", "Your ID check must be approved before you start.");
  if (info.attempts_allowed !== null && info.attempts_used >= info.attempts_allowed) fail(409, "ATTEMPTS_USED", "You've used all attempts for this exam.");
  if (info.next_attempt_at) fail(409, "COOLDOWN", `You can try again after ${new Date(info.next_attempt_at).toLocaleString()}.`);
  const { ids, pilots } = draw(bp);
  const orders: Record<string, string[]> = {};
  for (const qid of ids) {
    const o2 = orderable(question(qid));
    if (o2) orders[qid] = shuffle(o2);
  }
  const limit = timeLimit(bp);
  const a: Attempt = {
    id: uid("att"),
    blueprint_id: bp.id,
    question_ids: ids,
    pilot_ids: pilots,
    orders,
    responses: {},
    flagged: [],
    started_at: Date.now(),
    deadline: limit === null ? null : Date.now() + limit * 60_000,
    status: "in_progress",
    flags: 0,
  };
  x.attempts[a.id] = a;
  save();
  return { attempt_id: a.id, blueprint_id: bp.id, total: ids.length, deadline_at: a.deadline ? iso(a.deadline) : null, server_now: now(), resumed: false };
});

const getAttempt = (id: string) => x.attempts[id] ?? fail(404, "ATTEMPT_NOT_FOUND", "Attempt not found.");

/** The server owns the timer (§4.4): past the deadline, saved answers are submitted. */
function expireIfDue(a: Attempt) {
  if (a.status === "in_progress" && a.deadline && Date.now() > a.deadline + 2000) void finish(a);
}

function attemptState(a: Attempt): AttemptState {
  return {
    id: a.id,
    blueprint_id: a.blueprint_id,
    kind: blueprint(a.blueprint_id).kind,
    status: a.status,
    total: a.question_ids.length,
    deadline_at: a.deadline ? iso(a.deadline) : null,
    server_now: now(),
    answered: Object.entries(a.responses).filter(([, r]) => r !== null).map(([n]) => Number(n)),
    flagged: a.flagged,
  };
}

route("GET", "/attempts/:id", ({ id }) => {
  account();
  const a = getAttempt(id!);
  expireIfDue(a);
  return attemptState(a);
});

route("GET", "/attempts/:id/items/:n", ({ id, n }) => {
  account();
  const a = getAttempt(id!);
  expireIfDue(a);
  if (a.status !== "in_progress") fail(409, "ATTEMPT_CLOSED", "This attempt has been submitted.");
  const i = Number(n);
  const qid = a.question_ids[i - 1] ?? fail(404, "ITEM_NOT_FOUND", "No such question.");
  const q = question(qid);
  // Question text is sent only when the question is shown; the answer key never is (§4.6).
  return { n: i, total: a.question_ids.length, domain: DOMAINS.find((d) => d.code === q.domain)!.name, question: viewFor(q, a.orders[qid]), response: a.responses[i] ?? null, flagged: a.flagged.includes(i) };
});

route("PUT", "/attempts/:id/items/:n", ({ id, n }, o) => {
  account();
  const a = getAttempt(id!);
  expireIfDue(a);
  if (a.status !== "in_progress") fail(409, "TIME_UP", "Time is up. Your saved answers were submitted.");
  const i = Number(n);
  if (!(i >= 1 && i <= a.question_ids.length)) fail(404, "ITEM_NOT_FOUND", "No such question.");
  const b = o.body as { response: ItemResponse | null; flagged: boolean };
  a.responses[i] = b.response ?? null;
  a.flagged = b.flagged ? [...new Set([...a.flagged, i])] : a.flagged.filter((f) => f !== i);
  save();
  return { saved_at: now() };
});

route("POST", "/attempts/:id/proctor-events", ({ id }, o) => {
  account();
  const a = getAttempt(id!);
  const type = (o.body as { type: ProctorEventType }).type;
  // Snapshots are stored privately for 30 days (§4.5); everything else is a flag.
  if (type !== "snapshot") a.flags += 1;
  save();
  return { flags: a.flags };
});

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

async function credit(q: SeedQuestion, r: ItemResponse | null): Promise<number> {
  if (!r) return 0;
  const k = q.key;
  switch (k.type) {
    case "single":
      return "choice" in r && r.choice === k.answer ? 1 : 0;
    case "multi":
      return "choices" in r && r.choices.length === k.answer.length && k.answer.every((c) => r.choices.includes(c)) ? 1 : 0;
    case "order":
      return "order" in r && r.order.join() === k.answer.join() ? 1 : 0;
    case "match":
      return "pairs" in r && Object.entries(k.answer).every(([item, cat]) => r.pairs[item] === cat) ? 1 : 0;
    case "fill": {
      if (!("text" in r)) return 0;
      const t = norm(r.text);
      return k.accept.some((a) => norm(a) === t) || (k.regex ? new RegExp(k.regex, "i").test(t) : false) ? 1 : 0;
    }
    case "pbq":
      return "text" in r && k.accept.some((a) => norm(a) === norm(r.text)) ? 1 : 0;
    case "scenario": {
      if (!("answers" in r)) return 0;
      const parts = Object.entries(k.answer);
      return parts.filter(([p, ans]) => r.answers[p] === ans).length / parts.length;
    }
    case "code": {
      if (!("code" in r) || !r.code.trim()) return 0;
      try {
        const results = await mockCore.grade(q.view.type === "code" ? q.view.language : "python", r.code, k.tests);
        return results.every((t) => t.passed) ? 1 : 0;
      } catch {
        return 0;
      }
    }
  }
}

function answerText(q: SeedQuestion): string {
  const v = q.view;
  const k = q.key;
  const text = (items: Array<{ id: string; text: string }>, id: string) => items.find((i) => i.id === id)?.text ?? id;
  if (k.type === "single" && v.type === "single") return text(v.options, k.answer);
  if (k.type === "multi" && v.type === "multi") return k.answer.map((a) => text(v.options, a)).join("; ");
  if (k.type === "order" && v.type === "order") return k.answer.map((a) => text(v.items, a)).join(" → ");
  if (k.type === "match" && v.type === "match") return Object.entries(k.answer).map(([i, c]) => `${text(v.items, i)} → ${text(v.categories, c)}`).join("; ");
  if (k.type === "fill" || k.type === "pbq") return k.accept[0]!;
  if (k.type === "scenario" && v.type === "scenario") return v.parts.map((p, idx) => `${idx + 1}. ${text(p.options, k.answer[p.id]!)}`).join("  ");
  return "Code that passes every test";
}

async function finish(a: Attempt): Promise<AttemptResult> {
  if (a.result) return a.result;
  a.status = "submitted";
  const bp = blueprint(a.blueprint_id);
  const scored: Array<{ q: SeedQuestion; n: number; c: number }> = [];
  for (const [idx, qid] of a.question_ids.entries()) {
    if (a.pilot_ids.includes(qid)) continue; // pilot items are unscored (§4.1)
    const q = question(qid);
    const c = await credit(q, a.responses[idx + 1] ?? null);
    scored.push({ q, n: idx + 1, c });
    remember(q.domain, c);
  }
  const score = Math.round((scored.reduce((s, i) => s + i.c, 0) / Math.max(1, scored.length)) * 100);
  const domain_scores: DomainScore[] = DOMAINS.filter((d) => scored.some((i) => i.q.domain === d.code)).map((d) => {
    const items = scored.filter((i) => i.q.domain === d.code);
    return { code: d.code, name: d.name, score: Math.round((items.reduce((s, i) => s + i.c, 0) / items.length) * 100) };
  });
  const passed = score >= bp.pass_mark;
  let xp = 0;
  if (bp.kind === "quiz" && passed && !x.firstQuizPass[bp.id]) {
    xp = 30 + (score === 100 ? 10 : 0);
    x.firstQuizPass[bp.id] = true;
  }
  if (bp.kind === "quiz" && xp) award(xp, `${bp.title}${score === 100 ? " (perfect score)" : ""}`);
  if (bp.kind === "mock") {
    xp = 50 + (score >= 85 ? 50 : 0);
    award(50, "Mock exam completed");
    if (score >= 85) award(50, "Mock exam: 85% or higher");
  }
  activity(); // submitting a quiz or sitting a mock exam is qualifying activity (§6.2)
  if (bp.unit_id && (bp.kind === "mock" || passed)) mockCore.complete(bp.unit_id, 0);
  if (bp.kind === "mock") x.mockHistory = [...(x.mockHistory ?? seedHistory()), { date: now(), score, domains: domain_scores }];
  const under_review = bp.proctored && a.flags > 3;
  a.result = {
    attempt_id: a.id,
    kind: bp.kind,
    title: bp.title,
    score,
    passed,
    pass_mark: bp.pass_mark,
    status: under_review ? "under_review" : "released",
    domain_scores,
    xp_awarded: xp,
    submitted_at: now(),
    review: bp.show_answers
      ? scored.map(({ q, n, c }) => ({ n, question: viewFor(q, a.orders[q.id]), response: a.responses[n] ?? null, correct: c === 1, correct_answer: answerText(q), explanation: q.explanation }))
      : undefined,
    unscored_count: a.pilot_ids.length,
  };
  if (under_review)
    x.notifications.unshift({ id: uid("n"), type: "exam", title: "Your exam result is under review", body: "An admin reviews flagged sessions before results are released.", at: now(), read: false });
  save();
  return a.result;
}

route("POST", "/attempts/:id/submit", async ({ id }) => {
  account();
  return finish(getAttempt(id!));
});
route("GET", "/attempts/:id/result", async ({ id }) => {
  account();
  const a = getAttempt(id!);
  expireIfDue(a);
  if (a.status !== "submitted") fail(409, "NOT_SUBMITTED", "This attempt is still in progress.");
  return finish(a);
});

/* ---------- readiness (§5.1) ---------- */

function seedHistory(): MockHistory[] {
  const dom = (s: number[]) => DOMAINS.map((d, i) => ({ code: d.code, name: d.name, score: s[i]! }));
  return [
    { date: daysAgo(12), score: 86, domains: dom([90, 80, 85, 92, 80]) },
    { date: daysAgo(5), score: 79, domains: dom([75, 62, 80, 88, 70]) },
  ];
}

/** Rolling mastery: the last 30 answers per domain (§5.1). Seeded with earlier practice. */
function remember(domain: string, c: number) {
  x.answers ??= seedAnswers();
  x.answers[domain] = [...(x.answers[domain] ?? []), c].slice(-30);
}
function seedAnswers(): Record<string, number[]> {
  const make = (pct: number, n: number) => Array.from({ length: n }, (_, i) => (i < Math.round(pct * n) ? 1 : 0));
  return { "1": make(0.8, 15), "2": make(0.62, 24), "3": make(0.74, 19), "4": make(0.81, 26), "5": make(0.6, 15) };
}

route("GET", "/me/readiness/:exam", ({ exam }): Readiness => {
  account();
  if (exam !== "SY0-701") fail(404, "READINESS_NOT_FOUND", "No readiness data for this exam yet.");
  const s = x;
  s.mockHistory ??= seedHistory();
  s.answers ??= seedAnswers();
  const history = s.mockHistory;
  const levelProjects = UNITS.filter((u) => u.type === "project" && MODULES.find((m) => m.id === u.module_id)?.level_id === "lvl-1");
  const approved = levelProjects.filter((u) => mockCore.state().projects.some((p) => p.unit_id === u.id && p.status === "approved")).length;
  const qualifying = history.filter((h) => h.score >= 85);
  const gapOk = qualifying.some((p) => qualifying.some((q) => Date.parse(q.date) - Date.parse(p.date) >= 7 * DAY));
  const latest = history[history.length - 1] ?? null;
  const domainsMet = !!latest && latest.domains.every((d) => d.score >= 75);
  const mastery = DOMAINS.map((d) => {
    const a = s.answers![d.code] ?? [];
    return { code: d.code, name: d.name, score: a.length ? Math.round((a.reduce((p, q) => p + q, 0) / a.length) * 100) : 0, seen: a.length };
  });
  const weakest = [...mastery].sort((p, q) => p.score - q.score).filter((m) => m.score < 75);
  const practise_next = weakest
    .flatMap((m) =>
      UNITS.filter((u) => u.objective_tags.some((t) => t.startsWith(`SY0-701 ${m.code}.`))).map((u) => ({
        objective: u.objective_tags.find((t) => t.startsWith(`SY0-701 ${m.code}.`))!,
        description: m.name,
        unit_id: u.id,
        unit_title: u.title,
      })),
    )
    .slice(0, 4);
  const gate = {
    projects: { approved, total: levelProjects.length, met: approved === levelProjects.length },
    mocks: { qualifying: qualifying.map((h) => ({ date: h.date, score: h.score })), needed: 2, min_score: 85, min_gap_days: 7, met: qualifying.length >= 2 && gapOk },
    domains: { threshold: 75, latest: latest?.domains ?? null, met: domainsMet },
  };
  save();
  return {
    exam_code: "SY0-701",
    exam_name: "CompTIA Security+ (SY0-701)",
    ready: gate.projects.met && gate.mocks.met && gate.domains.met,
    gate,
    mastery,
    practise_next,
    mock_history: history.map((h) => ({ date: h.date, score: h.score })),
    mock_blueprint_id: "bp-mock-sec",
    certification_blueprint_id: "bp-cert-sec",
    official_result: x.official,
  };
});

route("POST", "/me/official-results", (_p, o) => {
  account();
  const b = o.body as { exam_code: string; passed: boolean; score: number | null; evidence_name: string };
  if (!b.evidence_name) fail(400, "EVIDENCE_REQUIRED", "Upload your official score report or certificate.", { field: "evidence" });
  x.official = { passed: !!b.passed, score: b.score ?? null, status: "pending_verification" };
  save();
  return { ok: true };
});

/* ---------- gamification (§7) ---------- */

function streak(): StreakInfo {
  const days = new Set(x.activeDays);
  const today = Date.now();
  // A streak still counts today if the learner was active yesterday (it breaks at midnight).
  const offset = days.has(dayKey(today)) ? 0 : 1;
  let current = 0;
  while (days.has(dayKey(today - (offset + current) * DAY))) current++;
  let longest = 0;
  let run = 0;
  for (let d = 120; d >= 0; d--) {
    run = days.has(dayKey(today - d * DAY)) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let weekly = 0;
  for (let w = 0; w < 20; w++) {
    const ws = startOfWeek(today) - w * 7 * DAY;
    const n = Array.from({ length: 7 }, (_, i) => dayKey(ws + i * DAY)).filter((k) => days.has(k)).length;
    if (n >= 3) weekly++;
    else if (w > 0) break;
  }
  return {
    current,
    longest: Math.max(longest, current),
    weekly_current: weekly,
    active_days: [...days].filter((k) => Date.parse(k) > today - 84 * DAY).sort(),
    repair_available: current === 0 && days.has(dayKey(today - 2 * DAY)),
    frozen: x.access.state === "paused",
  };
}

route("GET", "/me/xp", () => {
  account();
  const week = startOfWeek();
  const ledger = [...x.ledger].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { total: xpTotal(), this_week: ledger.filter((e) => Date.parse(e.at) >= week).reduce((s, e) => s + e.amount, 0), ledger };
});
route("GET", "/me/streak", () => {
  account();
  return streak();
});

route("GET", "/me/badges", () => {
  account();
  const s = x;
  s.answers ??= seedAnswers();
  const core = mockCore.state();
  const done = (type: string) => UNITS.filter((u) => u.type === type && core.progress[u.id] === "completed").length;
  const helpful = x.ledger.filter((e) => e.reason === "Answer marked helpful").length;
  const st = streak();
  const domainScore = (code: string) => {
    const a = s.answers![code] ?? [];
    return a.length >= 10 ? Math.round((a.reduce((p, q) => p + q, 0) / a.length) * 100) : 0;
  };
  const defs: Array<Omit<Badge, "earned_at" | "progress"> & { current: number; target: number }> = [
    { id: "first-commit", name: "First Commit", family: "milestone", description: "Pass your first practice task.", current: done("practice"), target: 1 },
    { id: "ten-labs", name: "Ten Labs", family: "milestone", description: "Complete ten labs.", current: done("lab"), target: 10 },
    { id: "capstone", name: "Capstone Shipped", family: "milestone", description: "Get your capstone project approved.", current: 0, target: 1 },
    { id: "flame-7", name: "7-Day Flame", family: "streak", description: "Learn seven days in a row.", current: Math.max(st.current, st.longest), target: 7 },
    { id: "flame-30", name: "30-Day Flame", family: "streak", description: "Learn thirty days in a row.", current: Math.max(st.current, st.longest), target: 30 },
    ...DOMAINS.map((d) => ({ id: `domain-${d.code}`, name: d.name, family: "domain" as const, description: `75% mastery in ${d.name} over your last 30 questions.`, current: domainScore(d.code), target: 75 })),
    { id: "ready-secplus", name: "Ready to Book: Security+", family: "readiness", description: "Pass the readiness gate for Security+.", current: 0, target: 1 },
    { id: "helper", name: "Helper", family: "community", description: "Have three answers marked helpful.", current: helpful, target: 3 },
  ];
  // Seed: the demo learner already earned these (they match the seeded XP history).
  s.badges ??= { "first-commit": daysAgo(8), "domain-4": daysAgo(6) };
  let changed = false;
  for (const d of defs) {
    if (s.badges[d.id] || d.current < d.target) continue;
    s.badges[d.id] = now();
    if (d.family === "domain") award(25, `Domain badge: ${d.name}`);
    changed = true;
  }
  if (changed) save();
  const all: Badge[] = defs.map(({ current, target, ...b }) => {
    const earned_at = s.badges![b.id] ?? null;
    return { ...b, earned_at, progress: { current: earned_at ? target : Math.min(current, target), target } };
  });
  return { earned: all.filter((b) => b.earned_at), locked: all.filter((b) => !b.earned_at) };
});

const PEERS = [
  "Kofi B.", "Esi O.", "Yaw A.", "Akua D.", "Kwame A.", "Kojo A.", "Efua Q.", "Kwabena N.", "Adwoa S.", "Fiifi A.", "Ama M.", "Nhyira K.",
  "Selorm D.", "Dzifa A.", "Mawuli K.", "Abla T.", "Elikem F.", "Edem A.", "Afua P.", "Yaa B.", "Kweku M.", "Ekow J.", "Araba E.", "Naa L.",
  "Kafui G.", "Delali S.", "Senam H.", "Kobina O.", "Ewurabena A.", "Akosua F.", "Paa K.", "Nii T.", "Adjoa W.", "Kwesi E.",
];

route("GET", "/cohorts/:id/leaderboard", (): Leaderboard => {
  const a = account();
  const week = startOfWeek();
  const mine = x.ledger.filter((e) => Date.parse(e.at) >= week).reduce((s, e) => s + e.amount, 0);
  const rows = [...PEERS.map((name, i) => ({ name, xp: Math.max(0, 260 - i * 9 - ((i * 37) % 23)), me: false })), { name: a.nickname || a.name, xp: mine, me: true }]
    .sort((p, q) => q.xp - p.xp || (p.me ? -1 : q.me ? 1 : 0))
    .map((r, i) => ({ ...r, rank: i + 1 }));
  const meRow = rows.find((r) => r.me)!;
  const opted = a.leaderboard_opt_in;
  return {
    cohort_name: x.enrollment?.cohort_name ?? "Your cohort",
    week_starts: iso(week),
    opted_in: opted,
    size: rows.length,
    me: { rank: meRow.rank, xp: meRow.xp },
    // Learners who opt out see only their own rank (§7.4).
    top: opted ? rows.slice(0, 10) : [],
    around: opted ? rows.filter((r) => Math.abs(r.rank - meRow.rank) <= 2) : [meRow],
  };
});

/* ---------- certificates and portfolio (§5.2) ---------- */

const PUBLIC_CERTS: Certificate[] = [
  {
    id: "cert-1", public_id: "CHT-SEC-2027-04821", kind: "level", title: "Cybersecurity · Fundamentals", learner_name: "Kwame Addo", issued_at: "2026-11-14T10:00:00.000Z",
    status: "valid", revoked_at: null, exam_code: "SY0-701", objectives: ["SY0-701 3.2", "SY0-701 4.1", "SY0-701 4.4", "SY0-701 4.9"], projects: [{ title: "Home network inventory", url: "https://github.com/example/home-net-inventory" }],
  },
  {
    id: "cert-3", public_id: "CHT-SEC-2027-03110", kind: "exam", title: "Cohort Certified · Security Fundamentals", learner_name: "Kojo Antwi", issued_at: "2026-10-02T10:00:00.000Z",
    status: "revoked", revoked_at: "2026-10-07T10:00:00.000Z", exam_code: "SY0-701", objectives: [], projects: [],
  },
];

/** Mock tools: issue a sample level certificate so the certificate screens can be checked. */
export function issueSampleCertificate() {
  if (!x.account) return;
  x.certs.unshift({
    id: uid("cert"),
    public_id: `CHT-SEC-2027-${String(Math.floor(Math.random() * 90000) + 10000)}`,
    kind: "level",
    title: "Cybersecurity · Fundamentals",
    learner_name: x.account.name,
    issued_at: now(),
    status: "valid",
    revoked_at: null,
    exam_code: "SY0-701",
    objectives: ["SY0-701 3.2", "SY0-701 4.1", "SY0-701 4.4", "SY0-701 4.9"],
    projects: mockCore.state().projects.filter((p) => p.status === "approved").map((p) => ({ title: p.unit_title, url: p.repo_url })),
  });
  save();
}

route("GET", "/me/certificates", () => {
  account();
  return x.certs;
});
route("GET", "/verify/:publicId", ({ publicId }) => {
  // Public: no login needed (§2 public verifier).
  const c = [...x.certs, ...PUBLIC_CERTS].find((p) => p.public_id.toLowerCase() === publicId!.toLowerCase());
  return c ?? fail(404, "CERTIFICATE_NOT_FOUND", "No certificate has this ID. Check it against the PDF or QR code.");
});
route("GET", "/certificates/:id/pdf", () => {
  account();
  return fail(501, "PDF_SERVER_ONLY", "PDFs are generated on the server, which isn't connected in demo mode.");
});
route("GET", "/portfolio/:handle", ({ handle }) => {
  const a = x.account;
  if (!a || a.handle !== handle || !a.portfolio_opt_in) fail(404, "PORTFOLIO_NOT_FOUND", "This portfolio is private or doesn't exist.");
  return {
    name: a!.name,
    handle: a!.handle,
    projects: mockCore.state().projects.filter((p) => p.status === "approved").map((p) => ({ title: p.unit_title, repo_url: p.repo_url, live_url: p.live_url, approved_at: p.history[p.history.length - 1]?.at ?? now() })),
    certificates: x.certs.filter((c) => c.status === "valid"),
  };
});

/* ---------- community (§19.1) ---------- */

const shortName = (n: string) => {
  const [first, last] = n.split(" ");
  return last ? `${first} ${last[0]}.` : n;
};

route("GET", "/modules/:id/threads", ({ id }) => {
  account();
  if (!MODULES.some((m) => m.id === id)) fail(404, "MODULE_NOT_FOUND", "Module not found.");
  return x.threads.filter((t) => t.module_id === id).sort((p, q) => q.created_at.localeCompare(p.created_at));
});
route("POST", "/modules/:id/threads", ({ id }, o) => {
  const a = account();
  const b = o.body as { title: string; body: string };
  if ((b.title ?? "").trim().length < 8) fail(400, "TITLE_SHORT", "Write a question title of at least 8 characters.", { field: "title" });
  if ((b.body ?? "").trim().length < 10) fail(400, "BODY_SHORT", "Add a little more detail so people can help.", { field: "body" });
  const t: Thread = { id: uid("th"), module_id: id!, module_title: MODULES.find((m) => m.id === id)?.title ?? "", title: b.title.trim(), author: shortName(a.name), created_at: now(), reply_count: 0, solved: false };
  x.threads.unshift(t);
  x.posts[t.id] = [{ id: uid("p"), author: t.author, body: b.body.trim(), created_at: now(), helpful: false, mine: true }];
  save();
  return t;
});
route("GET", "/threads/:id", ({ id }): ThreadDetail => {
  account();
  const t = x.threads.find((th) => th.id === id) ?? fail(404, "THREAD_NOT_FOUND", "This discussion doesn't exist.");
  const [question, ...replies] = x.posts[t.id] ?? [];
  return { thread: t, question: question!, replies, can_mark_helpful: !!question?.mine };
});
route("POST", "/threads/:id/replies", ({ id }, o) => {
  const a = account();
  const t = x.threads.find((th) => th.id === id) ?? fail(404, "THREAD_NOT_FOUND", "This discussion doesn't exist.");
  const body = ((o.body as { body?: string })?.body ?? "").trim();
  if (body.length < 2) fail(400, "BODY_SHORT", "Write a reply first.", { field: "body" });
  const p: Post = { id: uid("p"), author: shortName(a.name), body, created_at: now(), helpful: false, mine: true };
  (x.posts[t.id] ??= []).push(p);
  t.reply_count += 1;
  save();
  return p;
});
route("POST", "/posts/:id/helpful", ({ id }) => {
  account();
  const t = x.threads.find((th) => (x.posts[th.id] ?? []).some((p) => p.id === id)) ?? fail(404, "POST_NOT_FOUND", "Post not found.");
  const [question, ...replies] = x.posts[t.id]!;
  if (!question?.mine) fail(403, "NOT_THREAD_AUTHOR", "Only the person who asked can mark an answer as helpful.");
  const p = replies.find((r) => r.id === id) ?? fail(400, "NOT_A_REPLY", "Mark a reply, not the question.");
  if (p.mine) fail(400, "OWN_POST", "You can't mark your own answer as helpful.");
  p.helpful = !p.helpful;
  t.solved = replies.some((r) => r.helpful);
  // The helper earns 15 XP, at most 3 a day (§7.1). In the demo the helpers are other learners.
  save();
  return p;
});
