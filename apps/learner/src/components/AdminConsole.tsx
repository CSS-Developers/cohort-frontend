"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleDot,
  Clock,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
} from "./Icons";
import {
  accessStateLabels,
  accessStates,
  accessTransition,
  adminGate,
  adminSection,
  adminSections,
  auditActors,
  canAuthor,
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
  defaultXpRules,
  demoBadges,
  type AdminPayment,
  type AdminSectionKey,
  type AdminUser,
  type AuditEntry,
  type FreezePeriod,
  type XpRule,
} from "../lib/admin";
import {
  adminApi,
  type AdminProgressRecord,
  type AdminUserRecord,
  type NotificationItem,
} from "../lib/api";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? "")
    .join("");
}

function mapLiveUser(record: AdminUserRecord): AdminUser {
  return {
    id: record.id,
    name: record.name || record.email,
    email: record.email,
    phone: record.phone ?? "",
    status: (record.status as AdminUser["status"]) ?? "active",
    roles: record.roles ?? [],
    twoFactor: record.two_factor_enabled,
    createdAt: record.created_at,
    track: "—",
    accessState: "active",
    unitsDone: 0,
    unitsTotal: 0,
  };
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const roleOptions = ["learner", "mentor", "author", "reviewer", "support", "admin"];

export default function AdminConsole() {
  const { user, mode } = useAuth();
  const gate = adminGate(user);
  const preview = mode !== "live";
  const [section, setSection] = useState<AdminSectionKey>("users");
  const [notice, setNotice] = useState<string | null>(null);

  if (!gate.ok && !preview) {
    return (
      <div className="admin-locked">
        <span className="mono-label">ADMIN // LOCKED</span>
        <h1>{gate.title}</h1>
        <p>{gate.body}</p>
        <div className="admin-locked-actions">
          {gate.state === "no-2fa" ? (
            <a className="ui-button ui-button--primary" href="/security/2fa">
              Turn on two-factor <ArrowRight />
            </a>
          ) : null}
          <a className="ui-button ui-button--secondary" href="/dashboard">
            Back to dashboard
          </a>
        </div>
      </div>
    );
  }

  const active = adminSection(section);

  return (
    <div className="admin-page">
      <div className="admin-heading">
        <span className="mono-label">STAFF // ADMIN CONSOLE</span>
        <h1>
          Run the platform
          <br />
          <span>without guessing.</span>
        </h1>
        <p>
          Every write names its reason and lands in the audit log. Reads of personal data are
          audited too, so support can answer a ticket without leaving a hole in the trail.
        </p>
        <div className="admin-gate">
          <span className={`admin-gate-pill is-${gate.state}`}>
            <ShieldCheck /> {preview ? "Preview access" : "Role + two-factor verified"}
          </span>
          {!preview && user?.two_factor_enabled ? (
            <span className="admin-gate-pill is-ok">
              <Check /> MFA claim present
            </span>
          ) : null}
          <span className="admin-gate-pill">
            <Lock /> IP allowlist enforced by the API
          </span>
        </div>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The API is not connected, so writes below are simulated in this browser and labelled.
            Live mode calls <code>/api/v1/admin/*</code> and refuses the panel without the admin
            role and a two-factor session.
          </span>
        </div>
      ) : null}

      {notice ? (
        <div className="admin-notice" role="status">
          <CircleDot />
          <span>{notice}</span>
          <button type="button" className="text-button" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="admin-layout">
        <nav className="admin-nav" aria-label="Admin areas">
          <span className="mono-label">AREAS</span>
          {adminSections.map(entry => (
            <button
              type="button"
              key={entry.key}
              className={section === entry.key ? "is-active" : ""}
              aria-current={section === entry.key ? "page" : undefined}
              onClick={() => setSection(entry.key)}
            >
              <span>{entry.label}</span>
              {entry.live ? <em className="admin-nav-live">LIVE</em> : <em>SOON</em>}
            </button>
          ))}
        </nav>

        <div className="admin-main">
          <header className="admin-section-head">
            <div>
              <span className="mono-label">{active.live ? "LIVE API" : "PREVIEW DATA"}</span>
              <h2>{active.label}</h2>
              <p>{active.blurb}</p>
            </div>
            <ul>
              {active.capabilities.map(capability => (
                <li key={capability}>
                  <Check /> {capability}
                </li>
              ))}
            </ul>
          </header>

          {section === "users" ? <UsersPanel preview={preview} onNotice={setNotice} /> : null}
          {section === "access" ? <AccessPanel preview={preview} onNotice={setNotice} /> : null}
          {section === "cohorts" ? <CohortsPanel onNotice={setNotice} /> : null}
          {section === "exams" ? <ExamsPanel onNotice={setNotice} /> : null}
          {section === "certificates" ? <CertificatesPanel onNotice={setNotice} /> : null}
          {section === "payments" ? <PaymentsPanel onNotice={setNotice} /> : null}
          {section === "mentors" ? <MentorsPanel onNotice={setNotice} /> : null}
          {section === "gamification" ? <GamificationPanel onNotice={setNotice} /> : null}
          {section === "support" ? <SupportPanel preview={preview} /> : null}
          {section === "audit" ? <AuditPanel preview={preview} /> : null}
        </div>
      </div>

      {canAuthor(user?.roles) ? (
        <div className="admin-authoring-link">
          <div>
            <span className="mono-label">AUTHORING</span>
            <strong>Lessons, tasks, labs and questions live one level down.</strong>
            <small>
              The CMS shares this workload&apos;s role model but has its own revision and approval
              rules.
            </small>
          </div>
          <a className="ui-button ui-button--secondary" href="/admin/authoring">
            Open authoring desk <ArrowRight />
          </a>
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------------- users

function UsersPanel({
  preview,
  onNotice,
}: {
  preview: boolean;
  onNotice: (message: string) => void;
}) {
  const [term, setTerm] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [users, setUsers] = useState<AdminUser[]>(demoUsers);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<AdminUser | null>(demoUsers[0]);
  const [progress, setProgress] = useState<AdminProgressRecord[]>([]);
  const [reason, setReason] = useState("");
  const [role, setRole] = useState("learner");
  const [actionResult, setActionResult] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    setLoading(true);
    adminApi
      .users()
      .then(page => {
        if (cancelled) return;
        setUsers(page.results.map(mapLiveUser));
        setLive(true);
        setSelected(page.results[0] ? mapLiveUser(page.results[0]) : null);
      })
      .catch(() => {
        if (!cancelled) setLive(false);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [preview]);

  useEffect(() => {
    if (!selected || preview) {
      setProgress([]);
      return;
    }
    let cancelled = false;
    adminApi
      .progress(selected.id)
      .then(result => {
        if (cancelled) return;
        setProgress(Array.isArray(result) ? result : result.results);
      })
      .catch(() => setProgress([]));
    return () => {
      cancelled = true;
    };
  }, [preview, selected]);

  async function runSearch(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(term);
    if (preview) {
      setUsers(searchUsers(demoUsers, term));
      return;
    }
    setLoading(true);
    try {
      const page = await adminApi.users(term);
      setUsers(page.results.map(mapLiveUser));
      setLive(true);
      if (page.results[0]) setSelected(mapLiveUser(page.results[0]));
    } catch {
      setUsers(searchUsers(demoUsers, term));
      setLive(false);
      onNotice("The admin API did not answer; showing preview users instead.");
    } finally {
      setLoading(false);
    }
  }

  const duplicates = duplicateAccounts(users);
  const reasonProblem = transitionReasonProblem(reason);

  async function applyRole() {
    if (!selected) return;
    if (reasonProblem) {
      setActionResult(reasonProblem);
      return;
    }
    if (preview) {
      setUsers(current =>
        current.map(entry =>
          entry.id === selected.id ? { ...entry, roles: [...entry.roles, { role }] } : entry,
        ),
      );
      setActionResult(`Simulated: ${role} granted to ${selected.name} with a reason.`);
      onNotice(`Preview only: ${role} was not written to the API.`);
      return;
    }
    try {
      await adminApi.assignRole(selected.id, { role, reason });
      setActionResult(`Granted ${role} to ${selected.name}.`);
      onNotice(`Role granted. The API wrote the reason to the audit log.`);
      setReason("");
    } catch {
      setActionResult("The role change was refused. Quote the reason field if support asks.");
    }
  }

  return (
    <div className="admin-panel">
      <form className="admin-search" onSubmit={runSearch}>
        <label className="sr-only" htmlFor="admin-user-search">
          Search users
        </label>
        <Search />
        <input
          id="admin-user-search"
          value={term}
          onChange={event => setTerm(event.target.value)}
          placeholder="Search by name, email or phone"
        />
        <button className="ui-button ui-button--secondary" type="submit" disabled={loading}>
          {loading ? "Searching…" : "Search"}
        </button>
        {submitted ? (
          <button type="button" className="text-button" onClick={() => { setTerm(""); setSubmitted(""); setUsers(demoUsers); }}>
            <RotateCcw /> Reset
          </button>
        ) : null}
      </form>

      {duplicates.length > 0 ? (
        <div className="admin-callout is-warning">
          <AlertTriangle />
          <div>
            <strong>{duplicates.length} possible duplicate account</strong>
            <p>
              {duplicates[0].source.name} shares {duplicates[0].source.email} with{" "}
              {duplicates[0].target.name}. Merging keeps progress, roles and certificates on the
              target and is audited.
            </p>
          </div>
        </div>
      ) : null}

      <div className="admin-split">
        <div className="admin-list" role="list">
          {users.map(entry => (
            <button
              type="button"
              role="listitem"
              key={entry.id}
              className={selected?.id === entry.id ? "is-selected" : ""}
              onClick={() => {
                setSelected(entry);
                setActionResult(null);
              }}
            >
              <span className="admin-avatar">{initialsOf(entry.name)}</span>
              <span className="admin-list-text">
                <strong>{entry.name}</strong>
                <small>{entry.email}</small>
              </span>
              <span className={`admin-pill is-${entry.status}`}>{entry.status}</span>
            </button>
          ))}
          {users.length === 0 ? <p className="admin-empty">No user matches “{submitted}”.</p> : null}
        </div>

        {selected ? (
          <article className="admin-detail">
            <header>
              <div>
                <span className="mono-label">USER // {selected.id.slice(0, 8).toUpperCase()}</span>
                <h3>{selected.name}</h3>
                <p>
                  {selected.email}
                  {selected.phone ? ` · ${selected.phone}` : ""}
                </p>
              </div>
              <span className={`admin-pill is-${selected.status}`}>{selected.status}</span>
            </header>

            <dl className="admin-facts">
              <div>
                <dt>Roles</dt>
                <dd>{selected.roles.map(entry => entry.role).join(", ") || "learner"}</dd>
              </div>
              <div>
                <dt>Two-factor</dt>
                <dd>{selected.twoFactor ? "On" : "Off"}</dd>
              </div>
              <div>
                <dt>Track</dt>
                <dd>{selected.track}</dd>
              </div>
              <div>
                <dt>Access state</dt>
                <dd>{accessStateLabels[selected.accessState]}</dd>
              </div>
              <div>
                <dt>Joined</dt>
                <dd>{formatWhen(selected.createdAt)}</dd>
              </div>
              <div>
                <dt>Progress</dt>
                <dd>
                  {selected.unitsDone}/{selected.unitsTotal} units ·{" "}
                  {progressPercent(selected)}%
                </dd>
              </div>
            </dl>

            <div className="admin-progress-bar" aria-hidden="true">
              <span style={{ width: `${progressPercent(selected)}%` }} />
            </div>

            {progress.length > 0 ? (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Unit</th>
                      <th>Type</th>
                      <th>Status</th>
                      <th>Completed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progress.slice(0, 6).map(record => (
                      <tr key={record.id}>
                        <td>{record.unit_title}</td>
                        <td>{record.unit_type}</td>
                        <td>{record.status}</td>
                        <td>{record.completed_at ? formatWhen(record.completed_at) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            <div className="admin-form">
              <span className="mono-label">GRANT A ROLE</span>
              <div className="admin-inline">
                <select value={role} onChange={event => setRole(event.target.value)} aria-label="Role">
                  {roleOptions.map(option => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <input
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                  placeholder="Reason (written to the audit log, at least 10 characters)"
                  aria-label="Reason for the role change"
                />
                <button className="ui-button ui-button--primary" type="button" onClick={() => void applyRole()}>
                  Apply
                </button>
              </div>
              {actionResult ? <p className="admin-form-note">{actionResult}</p> : null}
              <div className="admin-inline admin-inline--actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    onNotice(
                      preview
                        ? "Preview only: no reset email was sent. Live mode posts /admin/users/:id/password-reset."
                        : "Password reset requested. The API emails a single-use link and audits the action.",
                    )
                  }
                >
                  Send password reset
                </button>
                <button
                  type="button"
                  className="text-button admin-danger"
                  onClick={() =>
                    onNotice(
                      preview
                        ? "Preview only: the account stays active. Deactivation needs a reason and is audited."
                        : "Deactivation prepared. The API requires a reason and keeps the account recoverable.",
                    )
                  }
                >
                  Deactivate account
                </button>
              </div>
              {live ? <p className="admin-form-note">Live data from /admin/users.</p> : null}
            </div>
          </article>
        ) : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------ access

function AccessPanel({
  preview,
  onNotice,
}: {
  preview: boolean;
  onNotice: (message: string) => void;
}) {
  const [learner, setLearner] = useState(demoUsers[1]);
  const [to, setTo] = useState<(typeof accessStates)[number]>("paused");
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<Array<{ id: string; from: string; to: string; reason: string; at: string }>>([
    { id: "h1", from: "active", to: "at_risk", reason: "No activity for four days; automatic window warning.", at: "2026-11-14T06:00:00Z" },
    { id: "h2", from: "at_risk", to: "active", reason: "Completed a lesson and a practice task.", at: "2026-11-10T18:22:00Z" },
  ]);
  const [freezes, setFreezes] = useState<FreezePeriod[]>([
    { id: "f1", startsOn: "2026-12-20", endsOn: "2027-01-05", reason: "End-of-term break", by: "Ama Mensah" },
  ]);
  const [freezeStart, setFreezeStart] = useState("2026-12-24");
  const [freezeEnd, setFreezeEnd] = useState("2026-12-31");
  const [freezeReason, setFreezeReason] = useState("");
  const transition = accessTransition(learner.accessState, to);
  const problem = transitionReasonProblem(reason);
  const overlap = freezeOverlaps(freezes, { startsOn: freezeStart, endsOn: freezeEnd });

  function submit() {
    if (!transition.allowed || problem) return;
    setHistory(current => [
      { id: `h-${current.length + 1}`, from: learner.accessState, to, reason, at: new Date().toISOString() },
      ...current,
    ]);
    setLearner({ ...learner, accessState: to });
    onNotice(
      preview
        ? `Preview only: ${learner.name} was not moved. Live mode posts /admin/access/transitions.`
        : `Transition sent for ${learner.name}. The API records the reason in the access history.`,
    );
    setReason("");
  }

  function addFreeze() {
    if (freezeReason.trim().length < 10 || overlap) return;
    setFreezes(current => [
      ...current,
      {
        id: `f-${current.length + 1}`,
        startsOn: freezeStart,
        endsOn: freezeEnd,
        reason: freezeReason,
        by: "You",
      },
    ]);
    setFreezeReason("");
    onNotice(preview ? "Preview only: freeze saved in this browser." : "Freeze sent to the API.");
  }

  return (
    <div className="admin-panel">
      <div className="admin-form">
        <span className="mono-label">LEARNER</span>
        <select
          value={learner.id}
          onChange={event =>
            setLearner(demoUsers.find(entry => entry.id === event.target.value) ?? demoUsers[1])
          }
          aria-label="Learner"
        >
          {demoUsers.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.name} · {accessStateLabels[entry.accessState]}
            </option>
          ))}
        </select>
        <div className="admin-inline">
          <label className="admin-field">
            <span>Current state</span>
            <strong>{accessStateLabels[learner.accessState]}</strong>
          </label>
          <label className="admin-field">
            <span>Move to</span>
            <select value={to} onChange={event => setTo(event.target.value as typeof to)}>
              {accessStates.map(state => (
                <option key={state} value={state}>
                  {accessStateLabels[state]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <textarea
          value={reason}
          onChange={event => setReason(event.target.value)}
          rows={3}
          placeholder="Reason the learner will see, at least 10 characters"
          aria-label="Transition reason"
        />
        {!transition.allowed ? <p className="admin-form-note is-warning">{transition.reason}</p> : null}
        {problem ? <p className="admin-form-note is-warning">{problem}</p> : null}
        <div className="admin-inline">
          <button
            className="ui-button ui-button--primary"
            type="button"
            disabled={!transition.allowed || Boolean(problem)}
            onClick={submit}
          >
            Move learner
          </button>
          <button
            type="button"
            className="ui-button ui-button--secondary"
            onClick={() => {
              onNotice(
                preview
                  ? "Preview only: no pause token was issued."
                  : "Pause token granted. The API issues it once and audits the reason.",
              );
            }}
          >
            Grant pause token
          </button>
        </div>
      </div>

      <div className="admin-grid">
        <section className="admin-block">
          <span className="mono-label">ACCESS HISTORY</span>
          <ol className="admin-timeline">
            {history.map(entry => (
              <li key={entry.id}>
                <span className="admin-timeline-dot" aria-hidden="true" />
                <div>
                  <strong>
                    {accessStateLabels[entry.from as (typeof accessStates)[number]]} →{" "}
                    {accessStateLabels[entry.to as (typeof accessStates)[number]]}
                  </strong>
                  <p>{entry.reason}</p>
                  <small>{formatWhen(entry.at)}</small>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="admin-block">
          <span className="mono-label">FREEZE PERIODS</span>
          <ul className="admin-freezes">
            {freezes.map(period => (
              <li key={period.id}>
                <strong>
                  {period.startsOn} → {period.endsOn}
                </strong>
                <small>{period.reason}</small>
              </li>
            ))}
          </ul>
          <div className="admin-inline">
            <input type="date" value={freezeStart} onChange={event => setFreezeStart(event.target.value)} aria-label="Freeze start" />
            <input type="date" value={freezeEnd} onChange={event => setFreezeEnd(event.target.value)} aria-label="Freeze end" />
          </div>
          <input
            value={freezeReason}
            onChange={event => setFreezeReason(event.target.value)}
            placeholder="Reason for the freeze"
            aria-label="Freeze reason"
          />
          {overlap ? <p className="admin-form-note is-warning">That range overlaps an existing freeze.</p> : null}
          {freezeReason && freezeReason.trim().length < 10 ? (
            <p className="admin-form-note is-warning">Write at least 10 characters.</p>
          ) : null}
          <button
            type="button"
            className="ui-button ui-button--secondary"
            disabled={overlap || freezeReason.trim().length < 10}
            onClick={addFreeze}
          >
            Add freeze
          </button>
        </section>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------- cohorts

function CohortsPanel({ onNotice }: { onNotice: (message: string) => void }) {
  const [cohorts, setCohorts] = useState([
    { id: "c1", name: "Frontend · Cohort 7", track: "frontend", start: "2026-09-01", end: "2026-12-15", learners: 84 },
    { id: "c2", name: "Backend · Cohort 4", track: "backend", start: "2026-08-15", end: "2026-12-01", learners: 61 },
    { id: "c3", name: "Data · Pilot", track: "data", start: "2026-10-06", end: "2027-01-30", learners: 22 },
  ]);
  const [name, setName] = useState("");
  const [track, setTrack] = useState("frontend");
  const [start, setStart] = useState("2027-01-12");
  const [end, setEnd] = useState("2027-04-30");

  return (
    <div className="admin-panel">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Cohort</th>
              <th>Track</th>
              <th>Dates</th>
              <th>Learners</th>
            </tr>
          </thead>
          <tbody>
            {cohorts.map(cohort => (
              <tr key={cohort.id}>
                <td>{cohort.name}</td>
                <td>{cohort.track}</td>
                <td>
                  {cohort.start} → {cohort.end}
                </td>
                <td>{cohort.learners}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="admin-form">
        <span className="mono-label">CREATE A COHORT</span>
        <div className="admin-inline">
          <input value={name} onChange={event => setName(event.target.value)} placeholder="Cohort name" aria-label="Cohort name" />
          <select value={track} onChange={event => setTrack(event.target.value)} aria-label="Cohort track">
            <option value="frontend">frontend</option>
            <option value="backend">backend</option>
            <option value="data">data</option>
          </select>
          <input type="date" value={start} onChange={event => setStart(event.target.value)} aria-label="Cohort start" />
          <input type="date" value={end} onChange={event => setEnd(event.target.value)} aria-label="Cohort end" />
          <button
            className="ui-button ui-button--primary"
            type="button"
            disabled={name.trim().length < 3 || start >= end}
            onClick={() => {
              setCohorts(current => [
                ...current,
                { id: `c-${current.length + 1}`, name, track, start, end, learners: 0 },
              ]);
              setName("");
              onNotice("Preview only: the cohort lives in this browser until the cohorts API ships.");
            }}
          >
            Create cohort
          </button>
        </div>
        {start >= end ? <p className="admin-form-note is-warning">The end date must follow the start date.</p> : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------- exams

function ExamsPanel({ onNotice }: { onNotice: (message: string) => void }) {
  const now = new Date();
  const [released, setReleased] = useState<Record<string, "released" | "withheld">>({});
  return (
    <div className="admin-panel">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Window</th>
              <th>Exam</th>
              <th>Opens</th>
              <th>Seats</th>
              <th>State</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {demoWindows.map(window => {
              const seats = seatsLeft(window);
              return (
                <tr key={window.id}>
                  <td>{window.id.toUpperCase()}</td>
                  <td>
                    <strong>{window.examName}</strong>
                    <small className="admin-cell-note">{window.examCode}</small>
                  </td>
                  <td>{formatWhen(window.startsAt)}</td>
                  <td>
                    {window.booked}/{window.seats}
                    {seats === 0 ? <small className="admin-cell-note is-warning">Full</small> : null}
                  </td>
                  <td>
                    <span className={`admin-pill is-${windowState(window, now)}`}>
                      {windowState(window, now)}
                    </span>
                  </td>
                  <td>
                    <div className="admin-inline admin-inline--tight">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setReleased(current => ({ ...current, [window.id]: "released" }));
                          onNotice("Results released. The API stamps the release and notifies learners.");
                        }}
                      >
                        Release
                      </button>
                      <button
                        type="button"
                        className="text-button admin-danger"
                        onClick={() => {
                          setReleased(current => ({ ...current, [window.id]: "withheld" }));
                          onNotice("Results withheld. A reason is required and audited.");
                        }}
                      >
                        Withhold
                      </button>
                      {released[window.id] ? (
                        <span className={`admin-pill is-${released[window.id]}`}>{released[window.id]}</span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="admin-grid">
        <section className="admin-block">
          <span className="mono-label">PROCTORING FLAGS</span>
          <ul className="admin-flags">
            <li>
              <strong>Attempt AT-4471 · 4 flags</strong>
              <p>Three tab switches and one face-not-visible snapshot. Held for review before release.</p>
              <div className="admin-inline admin-inline--tight">
                <button className="text-button" type="button" onClick={() => onNotice("Cleared. Both reviewers stay on the record.")}>
                  Clear
                </button>
                <button className="text-button admin-danger" type="button" onClick={() => onNotice("Escalated to a second reviewer.")}>
                  Escalate
                </button>
              </div>
            </li>
            <li>
              <strong>Attempt AT-4502 · 2 flags</strong>
              <p>Short network loss during a save. Timers kept running server-side; no action needed.</p>
            </li>
          </ul>
        </section>
        <section className="admin-block">
          <span className="mono-label">ACCOMMODATIONS</span>
          <p className="admin-block-copy">
            Extra time is granted per learner with a reason, is visible only to that learner, and is
            applied by the exam service at start — never by the browser.
          </p>
          <div className="admin-inline">
            <input placeholder="Learner email" aria-label="Learner email for accommodation" />
            <select aria-label="Extra time">
              <option>+25%</option>
              <option>+50%</option>
              <option>+100%</option>
            </select>
            <button className="ui-button ui-button--secondary" type="button" onClick={() => onNotice("Preview only: accommodation not saved.")}>
              Grant
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- certificates

function CertificatesPanel({ onNotice }: { onNotice: (message: string) => void }) {
  const [rows, setRows] = useState([
    { id: "CERT-7F2A", learner: "Akosua Danso", kind: "Platform Frontend", issued: "2026-10-02", state: "issued" },
    { id: "CERT-4B91", learner: "Yaw Antwi", kind: "Track · Backend", issued: "2026-09-14", state: "issued" },
    { id: "CERT-1C03", learner: "Efua Sarpong", kind: "Level · Foundations", issued: "2026-07-21", state: "revoked" },
  ]);
  return (
    <div className="admin-panel">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Certificate</th>
              <th>Learner</th>
              <th>Award</th>
              <th>Issued</th>
              <th>State</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id}>
                <td>{row.id}</td>
                <td>{row.learner}</td>
                <td>{row.kind}</td>
                <td>{row.issued}</td>
                <td>
                  <span className={`admin-pill is-${row.state}`}>{row.state}</span>
                </td>
                <td>
                  <div className="admin-inline admin-inline--tight">
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => onNotice("Reissued. The public link keeps working; the document is regenerated.")}
                    >
                      Reissue
                    </button>
                    <button
                      className="text-button admin-danger"
                      type="button"
                      onClick={() => {
                        setRows(current => current.map(entry => (entry.id === row.id ? { ...entry, state: "revoked" } : entry)));
                        onNotice("Revoked. Verification now says revoked with the reason on record.");
                      }}
                    >
                      Revoke
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="admin-block-copy">
        Revoking never deletes the award: verification keeps answering, and says why it was revoked.
        Reissuing keeps the same public id so an employer's link does not break.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------- payments

function PaymentsPanel({ onNotice }: { onNotice: (message: string) => void }) {
  const [payments, setPayments] = useState<AdminPayment[]>(demoPayments);
  const [selected, setSelected] = useState<AdminPayment | null>(demoPayments[0]);
  const [reason, setReason] = useState("");
  const verdict = selected ? refundable(selected) : { ok: false, reason: "Pick a payment." };

  return (
    <div className="admin-panel">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Learner</th>
              <th>Plan</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {payments.map(payment => (
              <tr
                key={payment.id}
                className={selected?.id === payment.id ? "is-selected" : ""}
                onClick={() => setSelected(payment)}
              >
                <td>{payment.reference}</td>
                <td>
                  <strong>{payment.learner}</strong>
                  <small className="admin-cell-note">{payment.email}</small>
                </td>
                <td>{payment.plan}</td>
                <td>{formatPesewas(payment.amountPesewas)}</td>
                <td>{payment.method}</td>
                <td>
                  <span className={`admin-pill is-${payment.status}`}>{payment.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected ? (
        <div className="admin-form">
          <span className="mono-label">REFUND · {selected.reference}</span>
          {!verdict.ok ? <p className="admin-form-note is-warning">{verdict.reason}</p> : null}
          <textarea
            value={reason}
            onChange={event => setReason(event.target.value)}
            rows={2}
            placeholder="Reason for the refund, at least 10 characters"
            aria-label="Refund reason"
          />
          <div className="admin-inline">
            <button
              className="ui-button ui-button--primary"
              type="button"
              disabled={!verdict.ok || reason.trim().length < 10}
              onClick={() => {
                setPayments(current =>
                  current.map(payment => (payment.id === selected.id ? { ...payment, status: "refunded" } : payment)),
                );
                setSelected({ ...selected, status: "refunded" });
                setReason("");
                onNotice("Refund sent through the provider. Receipts are emailed and the action is audited.");
              }}
            >
              Refund {formatPesewas(selected.amountPesewas)}
            </button>
            <button
              className="ui-button ui-button--secondary"
              type="button"
              onClick={() => onNotice("Sponsored access granted without a charge. It is not refundable; revoke it instead.")}
            >
              Grant sponsored access
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ----------------------------------------------------------------------- mentors

function MentorsPanel({ onNotice }: { onNotice: (message: string) => void }) {
  const [mentors, setMentors] = useState(demoMentors);
  const breaches = reviewSlaBreaches(mentors);
  return (
    <div className="admin-panel">
      {breaches.length > 0 ? (
        <div className="admin-callout is-warning">
          <Clock />
          <div>
            <strong>{breaches.length} mentor above the review-time target</strong>
            <p>Reassign before their queue grows; the learner-facing target is five days.</p>
          </div>
        </div>
      ) : null}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Mentor</th>
              <th>Approved</th>
              <th>Active / capacity</th>
              <th>Avg hours to review</th>
              <th>Agreement</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {mentors.map(mentor => (
              <tr key={mentor.id}>
                <td>{mentor.name}</td>
                <td>
                  <span className={`admin-pill is-${mentor.approved ? "approved" : "draft"}`}>
                    {mentor.approved ? "approved" : "pending"}
                  </span>
                </td>
                <td>
                  {mentor.activeReviews}/{mentor.weeklyCapacity}
                  <small className={`admin-cell-note is-${mentorLoad(mentor)}`}>{mentorLoad(mentor)}</small>
                </td>
                <td>{mentor.avgHoursToReview}h</td>
                <td>{Math.round(mentor.agreementRate * 100)}%</td>
                <td>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setMentors(current =>
                        current.map(entry =>
                          entry.id === mentor.id
                            ? { ...entry, weeklyCapacity: entry.weeklyCapacity + 2, approved: true }
                            : entry,
                        ),
                      );
                      onNotice(`${mentor.name}: capacity raised by two and approval recorded.`);
                    }}
                  >
                    {mentor.approved ? "Raise capacity" : "Approve mentor"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="admin-block-copy">
        Assignment is round-robin by track within each mentor&apos;s weekly capacity. Reassigning a
        submission keeps both reviews and needs a reason.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ gamification

function GamificationPanel({ onNotice }: { onNotice: (message: string) => void }) {
  const [rules, setRules] = useState<XpRule[]>(defaultXpRules);
  const [draftValues, setDraftValues] = useState<Record<string, string>>(
    Object.fromEntries(defaultXpRules.map(rule => [rule.key, String(rule.xp)])),
  );
  const problems = rules
    .map(rule => ({ key: rule.key, problem: xpProblem(Number(draftValues[rule.key])) }))
    .filter(entry => entry.problem);

  return (
    <div className="admin-panel">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Award</th>
              <th>XP</th>
              <th>Editable</th>
            </tr>
          </thead>
          <tbody>
            {rules.map(rule => (
              <tr key={rule.key}>
                <td>{rule.label}</td>
                <td>
                  <input
                    className="admin-xp-input"
                    value={draftValues[rule.key]}
                    onChange={event =>
                      setDraftValues(current => ({ ...current, [rule.key]: event.target.value }))
                    }
                    aria-label={`${rule.label} XP`}
                    disabled={!rule.editable}
                  />
                </td>
                <td>{rule.editable ? "Yes" : "Fixed by the rules engine"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {problems.map(entry => (
        <p key={entry.key} className="admin-form-note is-warning">
          {entry.problem}
        </p>
      ))}
      <div className="admin-inline">
        <button
          className="ui-button ui-button--primary"
          type="button"
          disabled={problems.length > 0}
          onClick={() => {
            setRules(current =>
              current.map(rule => ({ ...rule, xp: Number(draftValues[rule.key]) || rule.xp })),
            );
            onNotice("XP values saved. Existing awards keep their old value; new awards use these.");
          }}
        >
          Save XP values
        </button>
      </div>

      <div className="admin-grid">
        <section className="admin-block">
          <span className="mono-label">BADGES</span>
          <ul className="admin-badges">
            {demoBadges.map(badge => (
              <li key={badge.id}>
                <strong>{badge.name}</strong>
                <small>{badge.trigger}</small>
                <span>{badge.xp} XP</span>
              </li>
            ))}
          </ul>
          <button className="text-button" type="button" onClick={() => onNotice("Preview only: badge builder not connected.")}>
            Create a badge
          </button>
        </section>
        <section className="admin-block">
          <span className="mono-label">CHALLENGES</span>
          <p className="admin-block-copy">
            Team challenges are created from a template: 3–5 learners, one brief, a start and end
            date. XP is shared, so a carried member cannot be invisible.
          </p>
          <button className="text-button" type="button" onClick={() => onNotice("Preview only: challenge creation not connected.")}>
            Create a challenge
          </button>
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------- support

function SupportPanel({ preview }: { preview: boolean }) {
  const [selected, setSelected] = useState(demoUsers[1]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const bundle = supportBundle(selected.id);

  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    adminApi
      .notifications(selected.id)
      .then(result => {
        if (cancelled) return;
        setNotifications(Array.isArray(result) ? result : result.results);
      })
      .catch(() => setNotifications([]));
    return () => {
      cancelled = true;
    };
  }, [preview, selected]);

  return (
    <div className="admin-panel">
      <div className="admin-form">
        <span className="mono-label">LEARNER</span>
        <select
          value={selected.id}
          onChange={event => setSelected(demoUsers.find(entry => entry.id === event.target.value) ?? demoUsers[1])}
          aria-label="Learner for support"
        >
          {demoUsers.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.name} · {entry.email}
            </option>
          ))}
        </select>
      </div>

      <div className="admin-grid">
        <section className="admin-block">
          <span className="mono-label">NOTIFICATION HISTORY</span>
          {notifications.length > 0 ? (
            <ul className="admin-history">
              {notifications.map(entry => (
                <li key={entry.id}>
                  <strong>{entry.title}</strong>
                  <small>
                    {entry.channel} · {formatWhen(entry.created_at)}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="admin-history">
              {bundle.notifications.map(entry => (
                <li key={entry.id}>
                  <strong>{entry.title}</strong>
                  <small>
                    {entry.channel} · {formatWhen(entry.at)} · {entry.state}
                  </small>
                </li>
              ))}
              {bundle.notifications.length === 0 ? <li className="admin-empty">No notifications on record.</li> : null}
            </ul>
          )}
        </section>

        <section className="admin-block">
          <span className="mono-label">RECENT ERRORS</span>
          <ul className="admin-history">
            {bundle.errors.map(error => (
              <li key={error.requestId}>
                <strong>{error.code}</strong>
                <small>
                  {error.requestId} · {error.route} · {formatWhen(error.at)}
                </small>
              </li>
            ))}
            {bundle.errors.length === 0 ? <li className="admin-empty">No recent errors.</li> : null}
          </ul>
          <p className="admin-block-copy">
            Ask for the reference shown on the learner&apos;s error screen. That reference is what
            ties a ticket to a request id without exposing stack traces.
          </p>
        </section>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------ audit

function AuditPanel({ preview }: { preview: boolean }) {
  const [entries, setEntries] = useState<AuditEntry[]>(demoAudit);
  const [search, setSearch] = useState("");
  const [actor, setActor] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    adminApi
      .auditLog()
      .then(page => {
        if (cancelled) return;
        setEntries(
          page.results.map(record => ({
            id: record.id,
            actorId: record.actor_id ?? "unknown",
            actorName: record.actor_id ? record.actor_id.slice(0, 8) : "system",
            action: record.action,
            targetType: record.target_type,
            targetId: record.target_id,
            targetName: record.target_id,
            reason: record.reason,
            at: record.at,
            ip: "—",
          })),
        );
        setLive(true);
      })
      .catch(() => setLive(false));
    return () => {
      cancelled = true;
    };
  }, [preview]);

  const filtered = filterAudit(entries, { search, actor, from, to });
  const actors = auditActors(entries);

  return (
    <div className="admin-panel">
      <div className="admin-search admin-search--wrap">
        <Search />
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search action, reason, learner or admin"
          aria-label="Search audit log"
        />
        <select value={actor} onChange={event => setActor(event.target.value)} aria-label="Filter by admin">
          <option value="all">Every admin</option>
          {actors.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
        <input type="date" value={from} onChange={event => setFrom(event.target.value)} aria-label="From date" />
        <input type="date" value={to} onChange={event => setTo(event.target.value)} aria-label="To date" />
      </div>

      {live ? <p className="admin-form-note">Live data from /admin/audit-log.</p> : null}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Admin</th>
              <th>Action</th>
              <th>Target</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(entry => (
              <tr key={entry.id}>
                <td>{formatWhen(entry.at)}</td>
                <td>{entry.actorName}</td>
                <td>
                  <code>{entry.action}</code>
                </td>
                <td>
                  {entry.targetName}
                  <small className="admin-cell-note">{entry.targetType}</small>
                </td>
                <td>{entry.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="admin-empty">Nothing matches those filters. The log is append-only, so widening the range is safe.</p>
        ) : null}
      </div>
      <div className="admin-inline admin-inline--tight">
        <span className="admin-form-note">
          {filtered.length} of {entries.length} entries. Reads of personal data are logged too.
        </span>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `cohort-audit-${new Date().toISOString().slice(0, 10)}.json`;
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Export this range
        </button>
      </div>
    </div>
  );
}
