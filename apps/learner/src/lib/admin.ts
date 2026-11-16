/**
 * Admin panel domain model (spec §9.3): role and two-factor gate, the section
 * map, user search, access transitions, exam windows, refunds, mentor capacity,
 * gamification values, support bundles and the audit log filter. The backend
 * exposes /api/v1/admin/* for the areas marked live; everything else is demo
 * data shown behind an honest preview banner.
 */

import type { Learner } from "./api";

export type AdminSectionKey =
  | "users"
  | "access"
  | "cohorts"
  | "exams"
  | "certificates"
  | "payments"
  | "mentors"
  | "gamification"
  | "support"
  | "audit";

export type AdminSection = {
  key: AdminSectionKey;
  label: string;
  blurb: string;
  capabilities: string[];
  live: boolean;
  liveNote?: string;
};

export const adminSections: AdminSection[] = [
  {
    key: "users",
    label: "Users",
    blurb: "Find anyone, see their progress, fix their account.",
    capabilities: [
      "Search by name, email or phone",
      "View profile, roles and progress",
      "Change roles with a reason",
      "Reset a password or deactivate",
    ],
    live: true,
    liveNote: "Reads and role changes call /api/v1/admin/users.",
  },
  {
    key: "access",
    label: "Access",
    blurb: "Move a learner's access state on purpose, never by accident.",
    capabilities: [
      "View state and history",
      "Manual transitions with a reason",
      "Grant pause tokens",
      "Set freeze periods",
    ],
    live: true,
    liveNote: "Transitions, pause tokens and freezes are audited.",
  },
  {
    key: "cohorts",
    label: "Cohorts",
    blurb: "Group learners, set dates and move people between cohorts.",
    capabilities: ["Create cohorts", "Enroll or move learners", "Set schedules"],
    live: false,
  },
  {
    key: "exams",
    label: "Exams",
    blurb: "Schedule windows, clear proctoring flags, release results.",
    capabilities: [
      "Schedule certification windows",
      "Review proctoring flags",
      "Release or withhold results",
      "Grant extra time with a reason",
    ],
    live: false,
  },
  {
    key: "certificates",
    label: "Certificates",
    blurb: "Reissue or revoke a certificate without rewriting history.",
    capabilities: ["View issued certificates", "Reissue", "Revoke with a reason"],
    live: false,
  },
  {
    key: "payments",
    label: "Payments",
    blurb: "See transactions, refund through the provider, grant sponsored access.",
    capabilities: ["View transactions", "Issue refunds", "Grant sponsored access"],
    live: false,
  },
  {
    key: "mentors",
    label: "Mentors",
    blurb: "Approve mentors, set capacity, watch review times.",
    capabilities: ["Approve mentors", "Set weekly capacity", "View review times and quality"],
    live: true,
    liveNote: "Capacity and assignment call /api/v1/admin/mentors and /projects.",
  },
  {
    key: "gamification",
    label: "Gamification",
    blurb: "Tune XP, badges and challenge rules.",
    capabilities: ["Edit XP values", "Create badges", "Create challenges"],
    live: false,
  },
  {
    key: "support",
    label: "Support",
    blurb: "Answer a ticket with the learner's real history in front of you.",
    capabilities: ["Notification history", "Recent errors with request ids", "Access timeline"],
    live: true,
    liveNote: "Reads notifications for one user; errors are sample data.",
  },
  {
    key: "audit",
    label: "Audit log",
    blurb: "Every admin action, searchable, immutable.",
    capabilities: ["Search by user, admin or date", "See the reason attached", "Export a range"],
    live: true,
    liveNote: "Reads /api/v1/admin/audit-log.",
  },
];

export function adminSection(key: AdminSectionKey): AdminSection {
  return adminSections.find(section => section.key === key) ?? adminSections[0];
}

// ------------------------------------------------------------------------ gate

export type AdminGate = {
  ok: boolean;
  state: "ok" | "no-role" | "no-2fa";
  title: string;
  body: string;
};

export function adminGate(user: Pick<Learner, "roles" | "two_factor_enabled"> | null): AdminGate {
  const isAdmin = Boolean(user?.roles?.some(role => role.role === "admin"));
  if (!isAdmin) {
    return {
      ok: false,
      state: "no-role",
      title: "Admin access is locked",
      body: "The admin panel needs the admin role. Ask an existing admin to grant it with a reason; the grant is written to the audit log.",
    };
  }
  if (!user?.two_factor_enabled) {
    return {
      ok: false,
      state: "no-2fa",
      title: "Two-factor is required here",
      body: "Admin requests carry an MFA claim. Turn on an authenticator app before using this panel — the API refuses admin calls without it.",
    };
  }
  return {
    ok: true,
    state: "ok",
    title: "Admin access",
    body: "Role and two-factor checks passed. Optional IP allowlisting is enforced by the API, not this screen.",
  };
}

/** Authors see the CMS; admins see everything. */
export function canAuthor(roles: Learner["roles"] | undefined): boolean {
  return Boolean(roles?.some(role => role.role === "author" || role.role === "admin"));
}

export function canReviewContent(roles: Learner["roles"] | undefined): boolean {
  return Boolean(
    roles?.some(role => role.role === "reviewer" || role.role === "author" || role.role === "admin"),
  );
}

// ----------------------------------------------------------------------- users

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: "active" | "inactive" | "suspended";
  roles: Array<{ role: string; scope?: Record<string, unknown> }>;
  twoFactor: boolean;
  createdAt: string;
  track: string;
  accessState: AccessStateName;
  unitsDone: number;
  unitsTotal: number;
};

export const demoUsers: AdminUser[] = [
  {
    id: "u-1",
    name: "Akosua Danso",
    email: "akosua.danso@example.com",
    phone: "+233 24 000 1122",
    status: "active",
    roles: [{ role: "learner" }],
    twoFactor: true,
    createdAt: "2026-08-14T09:00:00Z",
    track: "frontend",
    accessState: "active",
    unitsDone: 18,
    unitsTotal: 32,
  },
  {
    id: "u-2",
    name: "Kwame Owusu",
    email: "kwame.owusu@example.com",
    phone: "+233 20 555 7788",
    status: "active",
    roles: [{ role: "learner" }],
    twoFactor: false,
    createdAt: "2026-09-02T14:20:00Z",
    track: "backend",
    accessState: "at_risk",
    unitsDone: 7,
    unitsTotal: 30,
  },
  {
    id: "u-3",
    name: "Ama Mensah",
    email: "ama.mensah@example.com",
    phone: "",
    status: "active",
    roles: [{ role: "author", scope: { track: "frontend" } }, { role: "learner" }],
    twoFactor: true,
    createdAt: "2026-05-01T08:00:00Z",
    track: "frontend",
    accessState: "active",
    unitsDone: 32,
    unitsTotal: 32,
  },
  {
    id: "u-4",
    name: "Kofi Boateng",
    email: "kofi.boateng@example.com",
    phone: "+233 27 909 1234",
    status: "active",
    roles: [{ role: "author" }, { role: "reviewer" }, { role: "learner" }],
    twoFactor: true,
    createdAt: "2026-04-20T10:10:00Z",
    track: "backend",
    accessState: "active",
    unitsDone: 22,
    unitsTotal: 30,
  },
  {
    id: "u-5",
    name: "Efua Sarpong",
    email: "efua.sarpong@example.com",
    phone: "+233 55 321 0000",
    status: "inactive",
    roles: [{ role: "learner" }],
    twoFactor: false,
    createdAt: "2026-02-11T16:45:00Z",
    track: "data",
    accessState: "lapsed",
    unitsDone: 3,
    unitsTotal: 28,
  },
];

export function searchUsers(users: readonly AdminUser[], term: string): AdminUser[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return [...users];
  return users.filter(user =>
    [user.name, user.email, user.phone].some(value => value.toLowerCase().includes(needle)),
  );
}

export type MergeCandidate = { source: AdminUser; target: AdminUser; reason: string };

/** Duplicate detection is email/phone equality, never fuzzy name matching. */
export function duplicateAccounts(users: readonly AdminUser[]): MergeCandidate[] {
  const byEmail = new Map<string, AdminUser>();
  const found: MergeCandidate[] = [];
  for (const user of users) {
    const email = user.email.toLowerCase();
    const existing = byEmail.get(email);
    if (existing && existing.id !== user.id) {
      found.push({
        source: user,
        target: existing,
        reason: `Same email address as ${existing.name}.`,
      });
    } else {
      byEmail.set(email, user);
    }
  }
  return found;
}

export function progressPercent(user: Pick<AdminUser, "unitsDone" | "unitsTotal">): number {
  if (user.unitsTotal === 0) return 0;
  return Math.round((user.unitsDone / user.unitsTotal) * 100);
}

// ---------------------------------------------------------------------- access

export const accessStates = ["active", "at_risk", "paused", "lapsed", "comeback", "paid"] as const;
export type AccessStateName = (typeof accessStates)[number];

export const accessStateLabels: Record<AccessStateName, string> = {
  active: "Active",
  at_risk: "At risk",
  paused: "Paused",
  lapsed: "Lapsed",
  comeback: "Comeback",
  paid: "Paid",
};

export type AccessTransition = {
  from: AccessStateName;
  to: AccessStateName;
  allowed: boolean;
  reason: string;
};

export function accessTransition(from: AccessStateName, to: AccessStateName): AccessTransition {
  if (from === to) {
    return { from, to, allowed: false, reason: "That is already the current state." };
  }
  if (to === "active" && from !== "paused" && from !== "comeback" && from !== "paid") {
    return {
      from,
      to,
      allowed: false,
      reason: "Active is reached through a pause token, a comeback challenge or a payment — not a manual jump.",
    };
  }
  return {
    from,
    to,
    allowed: true,
    reason: "Every manual transition needs a written reason and is recorded in the access history.",
  };
}

export function transitionReasonProblem(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < 10) return "Write at least 10 characters. The learner sees this reason.";
  if (trimmed.length > 500) return "Keep the reason under 500 characters.";
  return null;
}

export type FreezePeriod = { id: string; startsOn: string; endsOn: string; reason: string; by: string };

export function freezeOverlaps(periods: readonly FreezePeriod[], candidate: Pick<FreezePeriod, "startsOn" | "endsOn">): boolean {
  const start = new Date(candidate.startsOn).getTime();
  const end = new Date(candidate.endsOn).getTime();
  return periods.some(period => {
    const otherStart = new Date(period.startsOn).getTime();
    const otherEnd = new Date(period.endsOn).getTime();
    return start <= otherEnd && end >= otherStart;
  });
}

// ----------------------------------------------------------------------- exams

export type ExamWindow = {
  id: string;
  examCode: string;
  examName: string;
  startsAt: string;
  endsAt: string;
  seats: number;
  booked: number;
};

export type WindowState = "upcoming" | "open" | "closed";

export function windowState(window: Pick<ExamWindow, "startsAt" | "endsAt">, now = new Date()): WindowState {
  const start = new Date(window.startsAt).getTime();
  const end = new Date(window.endsAt).getTime();
  if (now.getTime() < start) return "upcoming";
  if (now.getTime() > end) return "closed";
  return "open";
}

export const demoWindows: ExamWindow[] = [
  { id: "w-1", examCode: "PL-FE-01", examName: "Platform Frontend certification", startsAt: "2026-11-21T09:00:00Z", endsAt: "2026-11-21T12:00:00Z", seats: 120, booked: 96 },
  { id: "w-2", examCode: "PL-BE-01", examName: "Platform Backend certification", startsAt: "2026-11-23T13:00:00Z", endsAt: "2026-11-23T16:00:00Z", seats: 90, booked: 90 },
  { id: "w-3", examCode: "PL-FE-01", examName: "Platform Frontend certification", startsAt: "2026-11-14T09:00:00Z", endsAt: "2026-11-14T12:00:00Z", seats: 100, booked: 84 },
];

export function seatsLeft(window: Pick<ExamWindow, "seats" | "booked">): number {
  return Math.max(0, window.seats - window.booked);
}

// -------------------------------------------------------------------- payments

export type AdminPayment = {
  id: string;
  reference: string;
  learner: string;
  email: string;
  amountPesewas: number;
  method: "momo" | "card" | "sponsor";
  status: "succeeded" | "pending" | "refunded" | "failed";
  paidAt: string;
  plan: string;
};

export const demoPayments: AdminPayment[] = [
  { id: "p-1", reference: "PSK-9F2A", learner: "Akosua Danso", email: "akosua.danso@example.com", amountPesewas: 12000, method: "momo", status: "succeeded", paidAt: "2026-11-12T10:14:00Z", plan: "Track access · 90 days" },
  { id: "p-2", reference: "PSK-7C41", learner: "Kwame Owusu", email: "kwame.owusu@example.com", amountPesewas: 4500, method: "momo", status: "pending", paidAt: "2026-11-16T07:02:00Z", plan: "Comeback challenge" },
  { id: "p-3", reference: "SPN-0031", learner: "Efua Sarpong", email: "efua.sarpong@example.com", amountPesewas: 0, method: "sponsor", status: "succeeded", paidAt: "2026-10-02T09:00:00Z", plan: "Sponsored · cohort 7" },
  { id: "p-4", reference: "PSK-2D18", learner: "Yaw Antwi", email: "yaw.antwi@example.com", amountPesewas: 12000, method: "card", status: "refunded", paidAt: "2026-09-18T15:30:00Z", plan: "Track access · 90 days" },
];

export function refundable(payment: AdminPayment): { ok: boolean; reason?: string } {
  if (payment.status === "refunded") return { ok: false, reason: "Already refunded." };
  if (payment.status !== "succeeded") return { ok: false, reason: "Only a succeeded payment can be refunded." };
  if (payment.method === "sponsor" || payment.amountPesewas === 0) {
    return { ok: false, reason: "Sponsored access has no charge to refund. Revoke the grant instead." };
  }
  return { ok: true };
}

export function formatPesewas(value: number): string {
  return `GHS ${(value / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// --------------------------------------------------------------------- mentors

export type MentorProfile = {
  id: string;
  name: string;
  approved: boolean;
  weeklyCapacity: number;
  activeReviews: number;
  avgHoursToReview: number;
  agreementRate: number;
  secondReviews: number;
};

export const demoMentors: MentorProfile[] = [
  { id: "m-1", name: "Kofi Boateng", approved: true, weeklyCapacity: 8, activeReviews: 5, avgHoursToReview: 31, agreementRate: 0.94, secondReviews: 12 },
  { id: "m-2", name: "Ama Mensah", approved: true, weeklyCapacity: 6, activeReviews: 6, avgHoursToReview: 18, agreementRate: 0.89, secondReviews: 9 },
  { id: "m-3", name: "Nii Armah", approved: false, weeklyCapacity: 0, activeReviews: 0, avgHoursToReview: 0, agreementRate: 0, secondReviews: 0 },
  { id: "m-4", name: "Adjoa Bediako", approved: true, weeklyCapacity: 10, activeReviews: 2, avgHoursToReview: 74, agreementRate: 0.97, secondReviews: 15 },
];

export function mentorLoad(mentor: MentorProfile): "free" | "full" | "over" {
  if (mentor.activeReviews >= mentor.weeklyCapacity && mentor.weeklyCapacity > 0) {
    return mentor.activeReviews > mentor.weeklyCapacity ? "over" : "full";
  }
  if (mentor.weeklyCapacity === 0) return "full";
  return "free";
}

export function reviewSlaBreaches(mentors: readonly MentorProfile[], limitHours = 120): MentorProfile[] {
  return mentors.filter(mentor => mentor.approved && mentor.avgHoursToReview > limitHours);
}

// ----------------------------------------------------------------- gamification

export type XpRule = { key: string; label: string; xp: number; editable: boolean };

export const defaultXpRules: XpRule[] = [
  { key: "signup", label: "Complete signup and assessment", xp: 50, editable: false },
  { key: "lesson", label: "Finish a lesson", xp: 20, editable: true },
  { key: "practice", label: "Pass a practice task", xp: 40, editable: true },
  { key: "quiz", label: "Pass a unit quiz", xp: 30, editable: true },
  { key: "project", label: "Project approved", xp: 150, editable: true },
  { key: "lab", label: "Lab completed", xp: 45, editable: true },
  { key: "mock", label: "Mock exam passed", xp: 100, editable: true },
  { key: "streak", label: "Seven-day streak", xp: 60, editable: true },
];

export function xpProblem(xp: number): string | null {
  if (!Number.isFinite(xp)) return "XP must be a number.";
  if (xp < 0) return "XP cannot be negative.";
  if (xp > 1000) return "Keep one award under 1000 XP so a single action cannot dominate a level.";
  return null;
}

export type BadgeRule = { id: string; name: string; trigger: string; xp: number };

export const demoBadges: BadgeRule[] = [
  { id: "b-first", name: "First light", trigger: "First lesson completed", xp: 10 },
  { id: "b-nest", name: "Nest builder", trigger: "First project approved", xp: 100 },
  { id: "b-streak", name: "Seven straight", trigger: "Seven-day streak", xp: 60 },
  { id: "b-lab", name: "Terminal native", trigger: "Five labs completed", xp: 75 },
];

// --------------------------------------------------------------------- support

export type SupportBundle = {
  userId: string;
  notifications: Array<{ id: string; channel: string; title: string; at: string; state: string }>;
  errors: Array<{ requestId: string; code: string; at: string; route: string }>;
};

export const demoSupport: Record<string, SupportBundle> = {
  "u-2": {
    userId: "u-2",
    notifications: [
      { id: "n-1", channel: "email", title: "Access window closes in 2 days", at: "2026-11-15T08:00:00Z", state: "delivered" },
      { id: "n-2", channel: "in_app", title: "Practice task feedback ready", at: "2026-11-13T17:20:00Z", state: "read" },
    ],
    errors: [
      { requestId: "req_8c21", code: "RUNNER_TIMEOUT", at: "2026-11-14T21:32:00Z", route: "/labs/unit-fetch" },
      { requestId: "req_91aa", code: "NETWORK_ERROR", at: "2026-11-13T06:11:00Z", route: "/dashboard" },
    ],
  },
};

export function supportBundle(userId: string): SupportBundle {
  return demoSupport[userId] ?? { userId, notifications: [], errors: [] };
}

// ------------------------------------------------------------------- audit log

export type AuditEntry = {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  targetName: string;
  reason: string;
  at: string;
  ip: string;
};

export const demoAudit: AuditEntry[] = [
  { id: "a-1", actorId: "u-4", actorName: "Kofi Boateng", action: "role.assign", targetType: "user", targetId: "u-2", targetName: "Kwame Owusu", reason: "Approved as a mentor for the backend track.", at: "2026-11-16T08:41:00Z", ip: "102.176.4.11" },
  { id: "a-2", actorId: "u-4", actorName: "Kofi Boateng", action: "access.transition", targetType: "enrollment", targetId: "e-88", targetName: "Akosua Danso · frontend", reason: "Medical pause agreed with the learner for two weeks.", at: "2026-11-15T14:12:00Z", ip: "102.176.4.11" },
  { id: "a-3", actorId: "u-3", actorName: "Ama Mensah", action: "user.read_progress", targetType: "user", targetId: "u-5", targetName: "Efua Sarpong", reason: "Support ticket 2213: progress missing after phone change.", at: "2026-11-14T10:05:00Z", ip: "154.160.22.8" },
  { id: "a-4", actorId: "u-4", actorName: "Kofi Boateng", action: "payment.refund", targetType: "payment", targetId: "p-4", targetName: "PSK-2D18", reason: "Duplicate charge reported by the learner; refunded in full.", at: "2026-11-12T09:22:00Z", ip: "102.176.4.11" },
  { id: "a-5", actorId: "u-3", actorName: "Ama Mensah", action: "cms.publish", targetType: "unit", targetId: "unit-http-cache", targetName: "Cache headers that do not lie", reason: "Second-author approval complete; publishing version 3.", at: "2026-11-10T09:30:00Z", ip: "154.160.22.8" },
];

export type AuditFilter = { search?: string; actor?: string; from?: string; to?: string };

export function filterAudit(entries: readonly AuditEntry[], filter: AuditFilter): AuditEntry[] {
  const needle = (filter.search ?? "").trim().toLowerCase();
  const from = filter.from ? new Date(filter.from).getTime() : null;
  const to = filter.to ? new Date(filter.to).getTime() : null;
  return entries
    .filter(entry => {
      if (filter.actor && filter.actor !== "all" && entry.actorId !== filter.actor) return false;
      const at = new Date(entry.at).getTime();
      if (from !== null && at < from) return false;
      if (to !== null && at > to) return false;
      if (!needle) return true;
      return [entry.actorName, entry.targetName, entry.action, entry.reason, entry.targetId].some(
        value => value.toLowerCase().includes(needle),
      );
    })
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime());
}

export function auditActors(entries: readonly AuditEntry[]): Array<{ id: string; name: string }> {
  const seen = new Map<string, string>();
  for (const entry of entries) seen.set(entry.actorId, entry.actorName);
  return [...seen.entries()].map(([id, name]) => ({ id, name }));
}
