/*
 * Admin areas (§9.3) on the Django API. The staff app keeps one shared table-and-form template;
 * this file tells it, per area, which backend list fills the table and which backend route each
 * action calls. The backend declares no actions itself, so they are defined here, with a reason
 * wherever the backend requires one (it audits every admin change).
 *
 * Fields that name a record (a mentor, a cohort, a track) are selects filled from the backend's
 * admin lists, so staff pick by name instead of pasting IDs. Areas with no backend routes yet say so.
 */
import type { components, operations } from "./generated/schema";
import { ApiRequestError, type Transport } from "./transport";
import type { AdminAction, AdminArea, AdminOption, AdminResource, AdminRow, AuditEntry } from "./types";

type W = components["schemas"];
type Revenue = operations["reports_revenue"]["responses"][200]["content"]["application/json"];

const ROLES = ["learner", "mentor", "author", "reviewer", "support", "admin"];
// The states an admin may move an enrollment to (pause and comeback are the learner's own steps).
const ACCESS_STATES = ["active", "at_risk", "lapsed", "paid"];

/** "2026-11-17T14:03:22Z" → "2026-11-17 14:03" (UTC; staff tables are dense). */
const when = (iso: string | null | undefined) => (iso ? iso.slice(0, 16).replace("T", " ") : "");
const required = (fields: Record<string, string> | undefined, name: string, label: string) => {
  const v = (fields?.[name] ?? "").trim();
  if (!v) throw new ApiRequestError(400, "FIELD_REQUIRED", `${label} is required.`, { field: name });
  return v;
};
const unavailable = (what: string): never => {
  throw new ApiRequestError(501, "NOT_AVAILABLE_YET", `${what} isn't available in the API yet.`);
};
const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const reasonOnly = (id: string, label: string, danger = false): AdminAction => ({ id, label, requires_reason: true, danger });
const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");
const mentorLabel = (m: W["AdminMentor"]) => `${m.name || m.email}${m.name && m.email ? ` · ${m.email}` : ""}`;
const cohortLabel = (c: W["AdminCohort"]) => `${c.name} · ${c.track_name} (${c.start_date})`;

export function createAdminAdapter(t: Transport, all: <T>(path: string, max?: number) => Promise<T[]>) {
  const page = async <T>(path: string) => (await t<{ results: T[] }>("GET", path, { query: { limit: 100 } })).results;
  /** Track names by ID from the catalogue. Empty when the catalogue is off: callers fall back to IDs. */
  const trackNames = async () => new Map((await all<W["TrackOutput"]>("/tracks", 2).catch(() => [] as W["TrackOutput"][])).map((tr) => [tr.id, tr.name]));
  const mentors = () => all<W["AdminMentor"]>("/admin/mentors", 5);
  const cohorts = () => all<W["AdminCohort"]>("/admin/cohorts", 5);
  const enrollmentRow = (e: W["AdminEnrollment"]): AdminRow => ({
    id: e.id,
    learner: e.user_name || e.user_email,
    email: e.user_email,
    track: e.track_name,
    cohort: e.cohort_name ?? "",
    state: e.access_state,
    status: e.status,
    started: day(e.started_at),
  });

  const AREAS: Partial<Record<AdminArea, () => Promise<Omit<AdminResource, "area">>>> = {
    users: async () => {
      const tracks = await trackNames();
      return {
      rows: (await all<W["AdminUser"]>("/admin/users", 5)).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        roles: u.roles.map((r) => r.role).join(", "),
        status: u.status,
        two_factor: u.two_factor_enabled,
        verified: !!(u.email_verified_at || u.phone_verified_at),
        joined: when(u.created_at),
      })),
      actions: [
        {
          id: "add_role",
          label: "Add role",
          requires_reason: true,
          fields: [
            { name: "role", label: "Role", type: "select", options: ROLES },
            tracks.size
              ? { name: "track_id", label: "Track (leave empty for all tracks)", type: "select", options: [...tracks].map(([value, label]) => ({ value, label })), optional: true }
              : { name: "track_id", label: "Track ID (leave empty for all tracks)", type: "text", optional: true },
          ],
        },
        { id: "remove_role", label: "Remove role", requires_reason: true, fields: [{ name: "role", label: "Role", type: "select", options: ROLES }] },
        reasonOnly("reset_password", "Send password reset"),
        reasonOnly("deactivate", "Deactivate", true),
      ],
      related: [
        {
          title: "Learning progress",
          load: async (id) =>
            (await page<W["AdminProgress"]>(`/admin/users/${id}/progress`)).map((p) => ({
              id: p.id,
              track: p.track,
              unit: p.unit_title,
              type: p.unit_type,
              status: p.status,
              enrollment_id: p.enrollment,
              completed: when(p.completed_at),
            })),
        },
        {
          title: "Messages sent",
          load: async (id) =>
            (await page<W["AdminNotification"]>(`/admin/users/${id}/notifications`)).map((n) => ({
              id: n.id,
              message: n.template || n.type,
              channel: n.channel,
              status: n.status,
              error: n.error,
              sent: when(n.sent_at ?? n.created_at),
            })),
        },
        {
          title: "Enrollments",
          load: async (id) => (await page<W["AdminEnrollment"]>(`/admin/enrollments?user_id=${encodeURIComponent(id)}`)).map(enrollmentRow),
        },
      ],
      };
    },

    access: async () => ({
      rows: (await all<W["AdminEnrollment"]>("/admin/enrollments", 5)).map(enrollmentRow),
      actions: [
        { id: "transition", label: "Change access state", requires_reason: true, fields: [{ name: "to_state", label: "New state", type: "select", options: ACCESS_STATES }] },
        reasonOnly("grant_pause", "Grant a pause token"),
      ],
      related: [
        {
          title: "Access history",
          load: async (id) =>
            (await page<W["AdminAccessEvent"]>(`/admin/access/${id}/events`)).map((e) => ({
              id: e.id,
              from: e.from_state,
              to: e.to_state,
              transition: e.transition,
              reason: e.reason,
              at: when(e.at),
            })),
        },
      ],
      tools: [
        {
          id: "freeze",
          label: "Schedule a freeze period",
          requires_reason: true,
          fields: [
            { name: "starts_on", label: "Starts on", type: "date" },
            { name: "ends_on", label: "Ends on", type: "date" },
          ],
        },
      ],
    }),

    cohorts: async () => ({
      rows: (await cohorts()).map((c) => ({
        id: c.id,
        name: c.name,
        track: c.track_name,
        phase: c.phase,
        starts: c.start_date,
        ends: c.end_date,
        enrolled: c.enrollment_count,
        active: c.active_enrollment_count,
        leaderboard_timezone: c.leaderboard_timezone,
      })),
      actions: [],
      related: [
        {
          title: "Enrollments",
          load: async (id) => (await page<W["AdminEnrollment"]>(`/admin/enrollments?cohort_id=${encodeURIComponent(id)}`)).map(enrollmentRow),
        },
      ],
      notice: "Creating cohorts, changing schedules and moving learners between cohorts aren't in the API yet.",
    }),

    exams: async () => ({
      rows: (await all<W["QueueAttempt"]>("/admin/attempts/review", 3)).map((a) => ({
        id: a.id,
        learner: a.user_email,
        exam: a.exam_code,
        status: a.status,
        flags: a.flag_count,
        submitted: when(a.submitted_at),
        outcome: a.review_outcome,
      })),
      actions: [
        reasonOnly("release", "Release result"),
        reasonOnly("invalidate", "Invalidate result", true),
        { id: "extra_time", label: "Give extra time", requires_reason: true, fields: [{ name: "minutes", label: "Extra minutes", type: "number" }] },
      ],
      related: [
        {
          title: "Proctoring events",
          load: async (id) =>
            (await t<W["AttemptDetail"] & { events: Array<{ id: string; type: string; at: string; media_url: string | null }> }>("GET", `/admin/attempts/${id}`)).events.map(
              (e) => ({ id: e.id, event: e.type, at: when(e.at), snapshot: e.media_url ?? "" }),
            ),
        },
      ],
      tools: [
        {
          id: "window",
          label: "Schedule an exam window",
          requires_reason: false,
          fields: [
            { name: "blueprint", label: "Exam blueprint ID", type: "text" },
            { name: "starts_at", label: "Starts", type: "datetime-local" },
            { name: "ends_at", label: "Ends", type: "datetime-local" },
            { name: "in_person", label: "In person", type: "select", options: ["no", "yes"], optional: true },
            { name: "note", label: "Note", type: "text", optional: true },
          ],
        },
      ],
    }),

    identity: async () => ({
      rows: (await all<W["IdentityCheckStaff"]>("/admin/identity-checks", 3)).map((c) => ({
        id: c.id,
        learner: c.user_email,
        status: c.status,
        submitted: when(c.created_at),
        reviewed: when(c.reviewed_at),
        reason: c.reason,
      })),
      actions: [
        { id: "approve", label: "Approve", requires_reason: false },
        reasonOnly("reject", "Reject", true),
      ],
      notice: "Viewing the ID photo and selfie needs the evidence endpoint, which the API hasn't built yet.",
    }),

    results: async () => ({
      rows: (await all<W["OfficialResultStaff"]>("/admin/official-results", 3)).map((r) => ({
        id: r.id,
        learner: r.user_email,
        exam: r.exam_code,
        passed: r.passed,
        score: r.score,
        status: r.status,
        evidence: r.evidence_url ?? "",
        submitted: when(r.created_at),
      })),
      actions: [
        { id: "verify", label: "Verify", requires_reason: false },
        reasonOnly("reject", "Reject", true),
      ],
    }),

    certificates: async () => ({
      rows: (await all<W["AdminCertificate"]>("/admin/certificates", 5)).map((c) => ({
        id: c.id,
        certificate: c.public_id,
        holder: c.holder_name,
        email: c.user_email,
        kind: c.kind,
        for: c.track_name || c.level_name || c.exam_code || "",
        status: c.status,
        issued: day(c.issued_at),
        revoked_reason: c.revoked_reason,
        replaced_by: c.replaced_by_id ?? "",
        replaces: c.replaces_id ?? "",
      })),
      actions: [reasonOnly("revoke", "Revoke", true), reasonOnly("reissue", "Reissue")],
    }),

    payments: async () => {
      const r = await t<Revenue>("GET", "/admin/reports/revenue");
      return {
        rows: [
          ...r.metrics.map((m) => ({ id: `total:${m.name}`, group: "All", metric: m.name, value: m.value, unit: m.unit })),
          ...r.breakdown.flatMap((b) => b.metrics.map((m) => ({ id: `${b.group}:${m.name}`, group: b.group, metric: m.name, value: m.value, unit: m.unit }))),
        ],
        actions: [],
        notice: "This is the revenue report. Payment records, refunds and sponsor grants aren't in the API yet.",
      };
    },

    mentors: async () => {
      const tracks = await trackNames();
      return {
        rows: (await mentors()).map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          approved: m.approved,
          open_reviews: m.open_reviews,
          open_review_limit: m.active_review_limit,
          weekly_capacity: m.weekly_capacity ?? "No limit",
          assigned_this_week: m.assigned_this_week,
          tracks: m.track_ids.length ? m.track_ids.map((id) => tracks.get(id) ?? id).join(", ") : "All tracks",
          status: m.status,
        })),
        actions: [
          {
            id: "capacity",
            label: "Set capacity",
            requires_reason: false,
            fields: [
              { name: "active_review_limit", label: "Open reviews at once", type: "number" },
              { name: "weekly_capacity", label: "New reviews per week (empty for no limit)", type: "number", optional: true },
              { name: "approved", label: "Approved to review", type: "select", options: ["yes", "no"] },
            ],
          },
        ],
        notice: "To make someone a mentor, add the mentor role under Users. Project reviews waiting for a mentor are under Project reviews.",
      };
    },

    projects: async () => {
      const [queue, staff] = await Promise.all([all<W["AdminProjectQueueOutput"]>("/admin/projects/review-queue", 3), mentors()]);
      const names = new Map(staff.map((m) => [m.id, mentorLabel(m)]));
      const options: AdminOption[] = staff
        .filter((m) => m.approved)
        .map((m) => ({ value: m.id, label: `${mentorLabel(m)} (${m.open_reviews}/${m.active_review_limit} open)` }));
      return {
        rows: queue.map((p) => ({
          id: p.id,
          repository: p.repo_url,
          attempt: p.attempt,
          status: p.status,
          repo_check: p.validation_status,
          mentor: p.assigned_mentor_id ? (names.get(p.assigned_mentor_id) ?? p.assigned_mentor_id) : "",
          second_mentor: p.assigned_second_mentor_id ? (names.get(p.assigned_second_mentor_id) ?? p.assigned_second_mentor_id) : "",
          over_5_days: p.waiting_over_five_days,
          disagreement: p.disagreement,
          submitted: when(p.created_at),
        })),
        actions: [
          {
            id: "assign",
            label: "Assign mentor",
            requires_reason: true,
            fields: [
              { name: "mentor_id", label: "Mentor", type: "select", options },
              { name: "second", label: "Second review", type: "select", options: ["no", "yes"], optional: true },
            ],
          },
          { id: "resolve", label: "Resolve disagreement", requires_reason: true, fields: [{ name: "outcome", label: "Outcome", type: "select", options: ["approved", "changes_requested"] }] },
        ],
        notice: options.length ? undefined : "No mentor is approved to review yet. Approve one under Mentors first.",
      };
    },

    gamification: async () => {
      const options: AdminOption[] = (await cohorts().catch(() => [] as W["AdminCohort"][])).filter((c) => c.phase !== "ended").map((c) => ({ value: c.id, label: cohortLabel(c) }));
      return {
      rows: [],
      actions: [],
      notice: "XP rules and badge rules can't be edited through the API yet.",
      tools: [
        {
          id: "challenge",
          label: "Create a team challenge",
          requires_reason: false,
          fields: [
            options.length ? { name: "cohort_id", label: "Cohort", type: "select", options } : { name: "cohort_id", label: "Cohort ID", type: "text" },
            { name: "name", label: "Name", type: "text" },
            { name: "starts_at", label: "Starts", type: "datetime-local" },
            { name: "ends_at", label: "Ends", type: "datetime-local" },
            { name: "instructions", label: "Instructions", type: "text" },
          ],
        },
        { id: "hide_thread", label: "Hide a discussion post", requires_reason: true, danger: true, fields: [{ name: "thread_id", label: "Post ID", type: "text" }] },
      ],
      };
    },

    support: async () => ({
      rows: [],
      actions: [],
      notice: "Each learner's messages are under Users. A support error log isn't in the API yet.",
    }),

    reports: async () => {
      const names = ["cohort-health", "drop-off", "content-quality", "exam-calibration", "mentor-performance", "revenue"];
      const settled = await Promise.allSettled(names.map((n) => t<W["ReportOutput"]>("GET", `/admin/reports/${n}`)));
      const rows: AdminRow[] = [];
      settled.forEach((s, i) => {
        if (s.status !== "fulfilled") return;
        const report = names[i]!.replace(/-/g, " ");
        for (const m of s.value.metrics) rows.push({ id: `${names[i]}:${m.name}`, report, metric: m.name.replace(/_/g, " "), value: m.value, unit: m.unit, generated: when(s.value.generated_at) });
      });
      if (!rows.length && settled.every((s) => s.status === "rejected")) throw (settled[0] as PromiseRejectedResult).reason;
      return { rows, actions: [] };
    },

    // The row keeps `target` (the ID) so a record's audit trail can filter on it; `target_name` is for reading.
    audit: async () => ({ rows: (await audit()) as unknown as AdminRow[], actions: [] }),
  };

  /** Staff read emails, not IDs: name actors and user targets from the user list. */
  async function people(): Promise<Map<string, string>> {
    const users = await all<W["AdminUser"]>("/admin/users", 5).catch(() => [] as W["AdminUser"][]);
    return new Map(users.map((u) => [u.id, u.email || u.phone || u.name]));
  }

  async function audit(target?: string): Promise<AuditEntry[]> {
    const path = target ? `/admin/audit-log?target_id=${encodeURIComponent(target)}` : "/admin/audit-log";
    const [entries, who] = await Promise.all([all<W["AuditLogEntry"]>(path, target ? 1 : 3), people()]);
    return entries.map((a) => ({
      id: a.id,
      actor: a.actor ? (who.get(a.actor) ?? a.actor) : "system",
      action: a.action,
      target: a.target_id,
      target_name: a.target_type === "user" ? (who.get(a.target_id) ?? "") : "",
      reason: a.reason || null,
      at: when(a.at),
      ip: a.ip ?? "",
    }));
  }

  async function adminAction(area: AdminArea, rowId: string | null, actionId: string, body: { reason?: string; fields?: Record<string, string> }) {
    const reason = (body.reason ?? "").trim();
    const f = body.fields;
    const post = (path: string, payload: unknown, idempotencyKey?: string) => t<unknown>("POST", path, { body: payload, idempotencyKey });
    const id = rowId ?? "";
    switch (`${area}.${actionId}`) {
      case "users.add_role":
        await post(`/admin/users/${id}/roles`, { reason, role: required(f, "role", "Role"), track_id: (f?.track_id ?? "").trim() || null });
        break;
      case "users.remove_role": {
        const role = required(f, "role", "Role");
        const user = await t<W["AdminUser"]>("GET", `/admin/users/${id}`);
        const assignment = user.roles.find((r) => r.role === role);
        if (!assignment) throw new ApiRequestError(400, "ROLE_NOT_ASSIGNED", `This person doesn't have the ${role} role.`, { field: "role" });
        await post(`/admin/users/${id}/roles/${assignment.id}/remove`, { reason });
        break;
      }
      case "users.reset_password":
        await post(`/admin/users/${id}/password-reset`, { reason });
        break;
      case "users.deactivate":
        await post(`/admin/users/${id}/deactivate`, { reason });
        break;
      case "access.transition":
        await post("/admin/access/transitions", { reason, enrollment_id: id, to_state: required(f, "to_state", "New state") });
        break;
      case "access.grant_pause":
        await post("/admin/access/pause-tokens", { reason, enrollment_id: id });
        break;
      case "access.freeze":
        await post("/admin/freeze-periods", { reason, starts_on: required(f, "starts_on", "Start date"), ends_on: required(f, "ends_on", "End date") });
        break;
      case "exams.release":
        await post(`/admin/attempts/${id}/decision`, { decision: "release", reason });
        break;
      case "exams.invalidate":
        await post(`/admin/attempts/${id}/decision`, { decision: "invalidate", reason });
        break;
      case "exams.extra_time":
        await post(`/admin/attempts/${id}/extra-time`, { seconds: Math.round(Number(required(f, "minutes", "Extra minutes")) * 60), reason });
        break;
      case "exams.window":
        await post("/admin/exam-windows", {
          blueprint: required(f, "blueprint", "Exam blueprint ID"),
          starts_at: new Date(required(f, "starts_at", "Start")).toISOString(),
          ends_at: new Date(required(f, "ends_at", "End")).toISOString(),
          in_person: f?.in_person === "yes",
          note: (f?.note ?? "").trim(),
        });
        break;
      case "identity.approve":
        await post(`/admin/identity-checks/${id}/review`, { decision: "approve", reason });
        break;
      case "identity.reject":
        await post(`/admin/identity-checks/${id}/review`, { decision: "reject", reason });
        break;
      case "results.verify":
        await post(`/admin/official-results/${id}/verify`, { decision: "verify", reason });
        break;
      case "results.reject":
        await post(`/admin/official-results/${id}/verify`, { decision: "reject", reason });
        break;
      case "certificates.revoke":
        await post(`/admin/certificates/${id}/revoke`, { reason });
        break;
      case "certificates.reissue":
        await post(`/admin/certificates/${id}/reissue`, { reason }, newKey());
        break;
      case "projects.assign":
        await post(`/admin/projects/${id}/assign`, { mentor_id: required(f, "mentor_id", "Mentor"), reason, is_second_review: f?.second === "yes" });
        break;
      case "projects.resolve":
        await post(`/admin/projects/${id}/resolve`, { outcome: required(f, "outcome", "Outcome"), reason });
        break;
      case "mentors.capacity": {
        const weekly = (f?.weekly_capacity ?? "").trim();
        await t<unknown>("PUT", `/admin/mentors/${id}/capacity`, {
          body: { active_review_limit: Number(required(f, "active_review_limit", "Open reviews at once")), weekly_capacity: weekly ? Number(weekly) : null, approved: f?.approved !== "no" },
        });
        break;
      }
      case "gamification.challenge":
        await post("/admin/challenges", {
          cohort_id: required(f, "cohort_id", "Cohort ID"),
          name: required(f, "name", "Name"),
          starts_at: new Date(required(f, "starts_at", "Start")).toISOString(),
          ends_at: new Date(required(f, "ends_at", "End")).toISOString(),
          instructions: required(f, "instructions", "Instructions"),
        });
        break;
      case "gamification.hide_thread":
        await post(`/admin/threads/${required(f, "thread_id", "Post ID")}/hide`, { reason });
        break;
      default:
        unavailable("This admin action");
    }
    return { ok: true as const };
  }

  return {
    adminResource: async (area: AdminArea): Promise<AdminResource> => {
      const load = AREAS[area];
      if (!load) unavailable(area === "cohorts" ? "Cohort management" : "This admin area");
      return { area, ...(await load!()) };
    },
    adminAction,
    adminAudit: (target?: string) => audit(target),
    setupTwoFactorWithToken: async (setupToken: string) =>
      t<W["TwoFASetupResponse"]>("POST", "/auth/2fa/setup", { headers: { "X-Setup-Token": setupToken }, noRefresh: true }),
    confirmTwoFactorWithToken: async (setupToken: string, code: string) =>
      (await t<{ backup_codes?: string[] }>("POST", "/auth/2fa/confirm", { body: { code }, headers: { "X-Setup-Token": setupToken }, noRefresh: true })) as { backup_codes: string[] },
  };
}
