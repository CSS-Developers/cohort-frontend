/*
 * Admin areas (§9.3) on the Django API. The staff app keeps one shared table-and-form template;
 * this file tells it, per area, which backend list fills the table and which backend route each
 * action calls. The backend declares no actions itself, so they are defined here, with a reason
 * wherever the backend requires one (it audits every admin change).
 *
 * Areas the backend can act on but not list (access, certificates, gamification) get page-level
 * tools and a notice. Areas with no backend routes yet say so.
 */
import type { components, operations } from "./generated/schema";
import { ApiRequestError, type Transport } from "./transport";
import type { AdminAction, AdminArea, AdminResource, AdminRow, AuditEntry } from "./types";

type W = components["schemas"];
type Revenue = operations["reports_revenue"]["responses"][200]["content"]["application/json"];

const ROLES = ["learner", "mentor", "author", "reviewer", "support", "admin"];
const ACCESS_STATES = ["active", "at_risk", "paused", "lapsed", "comeback", "paid"];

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

export function createAdminAdapter(t: Transport, all: <T>(path: string, max?: number) => Promise<T[]>) {
  const page = async <T>(path: string) => (await t<{ results: T[] }>("GET", path, { query: { limit: 100 } })).results;

  const AREAS: Partial<Record<AdminArea, () => Promise<Omit<AdminResource, "area">>>> = {
    users: async () => ({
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
            { name: "track_id", label: "Track ID (leave empty for all tracks)", type: "text", optional: true },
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
      ],
    }),

    access: async () => ({
      rows: [],
      actions: [],
      notice: "The API can't list enrollments yet. Find a learner's enrollment ID under Users, in their learning progress.",
      tools: [
        {
          id: "transition",
          label: "Change access state",
          requires_reason: true,
          fields: [
            { name: "enrollment_id", label: "Enrollment ID", type: "text" },
            { name: "to_state", label: "New state", type: "select", options: ACCESS_STATES },
          ],
        },
        { id: "grant_pause", label: "Grant a pause token", requires_reason: true, fields: [{ name: "enrollment_id", label: "Enrollment ID", type: "text" }] },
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
      rows: [],
      actions: [],
      notice: "The API can't list certificates yet, so revoke or reissue one by its certificate ID.",
      tools: [
        { id: "revoke", label: "Revoke a certificate", requires_reason: true, danger: true, fields: [{ name: "certificate_id", label: "Certificate ID", type: "text" }] },
        { id: "reissue", label: "Reissue a certificate", requires_reason: true, fields: [{ name: "certificate_id", label: "Certificate ID", type: "text" }] },
      ],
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

    mentors: async () => ({
      rows: (await all<W["AdminProjectQueueOutput"]>("/admin/projects/review-queue", 3)).map((p) => ({
        id: p.id,
        repository: p.repo_url,
        attempt: p.attempt,
        status: p.status,
        repo_check: p.validation_status,
        mentor_id: p.assigned_mentor_id,
        second_mentor_id: p.assigned_second_mentor_id,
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
            { name: "mentor_id", label: "Mentor user ID", type: "text" },
            { name: "second", label: "Second review", type: "select", options: ["no", "yes"], optional: true },
          ],
        },
        { id: "resolve", label: "Resolve disagreement", requires_reason: true, fields: [{ name: "outcome", label: "Outcome", type: "select", options: ["approved", "changes_requested"] }] },
      ],
      tools: [
        {
          id: "capacity",
          label: "Set mentor capacity",
          requires_reason: false,
          fields: [
            { name: "mentor_id", label: "Mentor user ID", type: "text" },
            { name: "active_review_limit", label: "Open reviews at once", type: "number" },
            { name: "weekly_capacity", label: "New reviews per week (empty for no limit)", type: "number", optional: true },
            { name: "approved", label: "Approved to review", type: "select", options: ["yes", "no"] },
          ],
        },
      ],
      notice: "This is the project review queue. A list of mentors isn't in the API yet; use their user ID from Users.",
    }),

    gamification: async () => ({
      rows: [],
      actions: [],
      notice: "XP rules and badge rules can't be edited through the API yet.",
      tools: [
        {
          id: "challenge",
          label: "Create a team challenge",
          requires_reason: false,
          fields: [
            { name: "cohort_id", label: "Cohort ID", type: "text" },
            { name: "name", label: "Name", type: "text" },
            { name: "starts_at", label: "Starts", type: "datetime-local" },
            { name: "ends_at", label: "Ends", type: "datetime-local" },
            { name: "instructions", label: "Instructions", type: "text" },
          ],
        },
        { id: "hide_thread", label: "Hide a discussion post", requires_reason: true, danger: true, fields: [{ name: "thread_id", label: "Post ID", type: "text" }] },
      ],
    }),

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
        await post("/admin/access/transitions", { reason, enrollment_id: required(f, "enrollment_id", "Enrollment ID"), to_state: required(f, "to_state", "New state") });
        break;
      case "access.grant_pause":
        await post("/admin/access/pause-tokens", { reason, enrollment_id: required(f, "enrollment_id", "Enrollment ID") });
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
        await post(`/admin/certificates/${required(f, "certificate_id", "Certificate ID")}/revoke`, { reason });
        break;
      case "certificates.reissue":
        await post(`/admin/certificates/${required(f, "certificate_id", "Certificate ID")}/reissue`, { reason }, newKey());
        break;
      case "mentors.assign":
        await post(`/admin/projects/${id}/assign`, { mentor_id: required(f, "mentor_id", "Mentor user ID"), reason, is_second_review: f?.second === "yes" });
        break;
      case "mentors.resolve":
        await post(`/admin/projects/${id}/resolve`, { outcome: required(f, "outcome", "Outcome"), reason });
        break;
      case "mentors.capacity": {
        const weekly = (f?.weekly_capacity ?? "").trim();
        await t<unknown>("PUT", `/admin/mentors/${required(f, "mentor_id", "Mentor user ID")}/capacity`, {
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
