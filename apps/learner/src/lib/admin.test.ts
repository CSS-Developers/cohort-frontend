import { expect, test } from "vitest";
import {
  accessTransition,
  adminGate,
  adminSections,
  auditActors,
  canAuthor,
  canReviewContent,
  demoAudit,
  demoMentors,
  demoPayments,
  demoUsers,
  demoWindows,
  duplicateAccounts,
  filterAudit,
  formatPesewas,
  freezeOverlaps,
  mentorLoad,
  progressPercent,
  refundable,
  reviewSlaBreaches,
  searchUsers,
  seatsLeft,
  supportBundle,
  transitionReasonProblem,
  windowState,
  xpProblem,
} from "./admin";

const learner = (over: Partial<{ role: string; twoFactor: boolean }> = {}) => ({
  roles: [{ role: over.role ?? "learner" }],
  two_factor_enabled: over.twoFactor ?? false,
});

test("the admin gate demands the admin role and a two-factor session", () => {
  expect(adminGate(null).state).toBe("no-role");
  expect(adminGate(learner({ role: "author", twoFactor: true })).state).toBe("no-role");
  expect(adminGate(learner({ role: "admin", twoFactor: false })).state).toBe("no-2fa");
  const ok = adminGate(learner({ role: "admin", twoFactor: true }));
  expect(ok).toMatchObject({ ok: true, state: "ok" });
  expect(ok.body).toContain("IP allowlisting");
});

test("authors and reviewers are recognised by role, learners are not", () => {
  expect(canAuthor([{ role: "author" }])).toBe(true);
  expect(canAuthor([{ role: "admin" }])).toBe(true);
  expect(canAuthor([{ role: "learner" }])).toBe(false);
  expect(canReviewContent([{ role: "reviewer" }])).toBe(true);
  expect(canReviewContent([{ role: "support" }])).toBe(false);
});

test("every admin area from the spec is present exactly once", () => {
  const keys = adminSections.map(section => section.key);
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys).toEqual([
    "users",
    "access",
    "cohorts",
    "exams",
    "certificates",
    "payments",
    "mentors",
    "gamification",
    "support",
    "audit",
  ]);
  for (const section of adminSections) {
    expect(section.capabilities.length).toBeGreaterThan(0);
  }
  expect(adminSections.filter(section => section.live).map(section => section.key)).toEqual([
    "users",
    "access",
    "mentors",
    "support",
    "audit",
  ]);
});

test("user search matches name, email or phone and ignores case", () => {
  expect(searchUsers(demoUsers, "  KWAME ").map(user => user.id)).toEqual(["u-2"]);
  expect(searchUsers(demoUsers, "+233 27").map(user => user.id)).toEqual(["u-4"]);
  expect(searchUsers(demoUsers, "")).toHaveLength(demoUsers.length);
  expect(searchUsers(demoUsers, "nobody")).toEqual([]);
});

test("duplicate accounts are detected by exact email, never by name", () => {
  const duplicates = duplicateAccounts([
    ...demoUsers,
    { ...demoUsers[0], id: "u-9", name: "Akosua D." },
  ]);
  expect(duplicates).toHaveLength(1);
  expect(duplicates[0].source.id).toBe("u-9");
  expect(duplicates[0].target.id).toBe("u-1");
  expect(duplicateAccounts(demoUsers)).toEqual([]);
  expect(progressPercent(demoUsers[1])).toBe(23);
  expect(progressPercent({ unitsDone: 0, unitsTotal: 0 })).toBe(0);
});

test("manual access transitions refuse the shortcuts an admin should not have", () => {
  expect(accessTransition("at_risk", "active").allowed).toBe(false);
  expect(accessTransition("lapsed", "active").allowed).toBe(false);
  expect(accessTransition("paused", "active").allowed).toBe(true);
  expect(accessTransition("comeback", "active").allowed).toBe(true);
  expect(accessTransition("active", "active").allowed).toBe(false);
  expect(accessTransition("active", "paused").allowed).toBe(true);
});

test("a transition reason must be substantial because the learner reads it", () => {
  expect(transitionReasonProblem("paused")).toContain("at least 10");
  expect(transitionReasonProblem("Medical pause agreed with the learner.")).toBeNull();
  expect(transitionReasonProblem("x".repeat(501))).toContain("under 500");
});

test("freeze periods refuse overlaps so a learner cannot be frozen twice", () => {
  const periods = [{ id: "f1", startsOn: "2026-12-01", endsOn: "2026-12-14", reason: "Break", by: "admin" }];
  expect(freezeOverlaps(periods, { startsOn: "2026-12-10", endsOn: "2026-12-20" })).toBe(true);
  expect(freezeOverlaps(periods, { startsOn: "2026-12-15", endsOn: "2026-12-20" })).toBe(false);
});

test("exam windows know whether they are upcoming, open or closed", () => {
  const window = demoWindows[0];
  expect(windowState(window, new Date("2026-11-20T09:00:00Z"))).toBe("upcoming");
  expect(windowState(window, new Date("2026-11-21T10:00:00Z"))).toBe("open");
  expect(windowState(window, new Date("2026-11-22T10:00:00Z"))).toBe("closed");
  expect(seatsLeft({ seats: 10, booked: 12 })).toBe(0);
  expect(seatsLeft(demoWindows[0])).toBe(24);
});

test("only real charges can be refunded, and sponsored grants are revoked instead", () => {
  const succeeded = demoPayments[0];
  expect(refundable(succeeded)).toEqual({ ok: true });
  expect(refundable(demoPayments[1]).reason).toContain("succeeded");
  expect(refundable(demoPayments[2]).reason).toContain("Sponsored");
  expect(refundable(demoPayments[3]).reason).toContain("Already refunded");
  expect(formatPesewas(12000)).toBe("GHS 120.00");
});

test("mentor load and service-level breaches are visible before assignment", () => {
  expect(mentorLoad(demoMentors[0])).toBe("free");
  expect(mentorLoad(demoMentors[1])).toBe("full");
  expect(mentorLoad({ ...demoMentors[0], activeReviews: 12, weeklyCapacity: 8 })).toBe("over");
  expect(reviewSlaBreaches(demoMentors).map(mentor => mentor.id)).toEqual([]);
  expect(
    reviewSlaBreaches([...demoMentors, { ...demoMentors[0], id: "m-9", avgHoursToReview: 200 }]).map(
      mentor => mentor.id,
    ),
  ).toEqual(["m-9"]);
});

test("XP edits are bounded so one action cannot dominate a level", () => {
  expect(xpProblem(-1)).toContain("negative");
  expect(xpProblem(Number.NaN)).toContain("number");
  expect(xpProblem(5000)).toContain("1000");
  expect(xpProblem(40)).toBeNull();
});

test("the audit log filters by free text, actor and date range, newest first", () => {
  expect(filterAudit(demoAudit, {}).map(entry => entry.id)).toEqual(["a-1", "a-2", "a-3", "a-4", "a-5"]);
  expect(filterAudit(demoAudit, { search: "refund" }).map(entry => entry.id)).toEqual(["a-4"]);
  expect(filterAudit(demoAudit, { actor: "u-3" }).map(entry => entry.id)).toEqual(["a-3", "a-5"]);
  expect(
    filterAudit(demoAudit, { from: "2026-11-16T00:00:00Z" }).map(entry => entry.id),
  ).toEqual(["a-1"]);
  expect(
    filterAudit(demoAudit, { from: "2026-11-13T00:00:00Z", to: "2026-11-15T23:59:00Z" }).map(
      entry => entry.id,
    ),
  ).toEqual(["a-2", "a-3"]);
  expect(auditActors(demoAudit)).toEqual([
    { id: "u-4", name: "Kofi Boateng" },
    { id: "u-3", name: "Ama Mensah" },
  ]);
});

test("a support bundle always resolves, even for a user with no history", () => {
  const known = supportBundle("u-2");
  expect(known.notifications.length).toBeGreaterThan(0);
  expect(known.errors[0].requestId).toMatch(/^req_/);
  expect(supportBundle("u-404")).toEqual({ userId: "u-404", notifications: [], errors: [] });
});
