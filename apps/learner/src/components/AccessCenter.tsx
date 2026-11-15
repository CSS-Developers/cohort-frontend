"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, accessApi, paymentApi, type AccessSummary, type Payment, type Plan } from "../lib/api";
import { loadEnrollmentChoices, type EnrollmentChoice } from "../lib/catalogue";
import {
  IDLE_LAPSE_DAYS,
  accessPlaybook,
  channelLabel,
  daysFromNow,
  demoAccess,
  demoAccessEvents,
  demoPayments,
  demoPlans,
  formatDay,
  formatPesewas,
  idleWarnings,
  notQualifying,
  paymentStatusTone,
  planInterval,
  qualifyingActivity,
  stateMetaFor,
  warningsSent,
  type AccessEventView,
} from "../lib/access";
import PaymentDialog, { type PaymentResult } from "./PaymentDialog";
import {
  ArrowRight,
  Check,
  CircleDot,
  Clock,
  Lock,
  RotateCcw,
} from "./Icons";

function newEvent(from: string, to: string, reason: string): AccessEventView {
  return {
    id: `session-${Date.now()}`,
    at: new Date().toISOString(),
    from,
    to,
    reason,
  };
}

export default function AccessCenter() {
  const { mode } = useAuth();
  const live = mode === "live";

  const [enrollments, setEnrollments] = useState<EnrollmentChoice[]>([]);
  const [enrollmentId, setEnrollmentId] = useState("");
  const [summary, setSummary] = useState<AccessSummary>(demoAccess);
  const [loading, setLoading] = useState(live);
  const [preview, setPreview] = useState(!live);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "pause" | "resume" | "comeback">("");
  const [pauseDays, setPauseDays] = useState(14);
  const [events, setEvents] = useState<AccessEventView[]>(live ? [] : demoAccessEvents);

  const [plans, setPlans] = useState<Plan[]>(demoPlans);
  const [payments, setPayments] = useState<Payment[]>(demoPayments);
  const [billingPreview, setBillingPreview] = useState(!live);
  const [payOpen, setPayOpen] = useState(false);

  const meta = stateMetaFor(summary.state);
  const idle = summary.idle_days;
  const warnings = warningsSent(idle);
  const canPause =
    (summary.state === "active" || summary.state === "at_risk") &&
    summary.pause_tokens_remaining > 0;

  /* -------------------------------------------------------------- loading */
  useEffect(() => {
    if (!live) {
      setPreview(true);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError("");

    (async () => {
      try {
        const choices = await loadEnrollmentChoices();
        if (!active) return;
        setEnrollments(choices);
        if (choices.length === 0) {
          setPreview(true);
          setSummary(demoAccess);
          return;
        }
        setEnrollmentId(choices[0].id);
        const next = await accessApi.summary(choices[0].id);
        if (!active) return;
        setSummary(next);
        setPreview(false);
      } catch (requestError) {
        if (!active) return;
        const status = requestError instanceof ApiError ? requestError.status : 0;
        if (status === 0 || status === 404 || status === 401) {
          setPreview(true);
          setSummary(demoAccess);
        } else {
          setLoadError(
            requestError instanceof ApiError
              ? requestError.message
              : "Unable to load your access state.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [live]);

  useEffect(() => {
    if (!live) return;
    let active = true;

    paymentApi
      .history()
      .then(page => {
        if (!active) return;
        setPayments(page.results);
        setBillingPreview(false);
      })
      .catch(() => {
        if (active) setBillingPreview(true);
      });

    paymentApi
      .plans()
      .then(result => {
        if (!active) return;
        const list = Array.isArray(result) ? result : result.results;
        if (list.length > 0) setPlans(list);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [live]);

  const refreshSummary = useCallback(async (id: string) => {
    const next = await accessApi.summary(id);
    setSummary(next);
    setPreview(false);
    return next;
  }, []);

  async function changeEnrollment(id: string) {
    setEnrollmentId(id);
    setError("");
    setNotice("");
    if (preview || !id) return;
    setLoading(true);
    try {
      await refreshSummary(id);
      setEvents([]);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "That enrollment's access state could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  /* ------------------------------------------------------------ transitions */
  async function transition(kind: "pause" | "resume" | "comeback") {
    setError("");
    setNotice("");

    if (kind === "pause" && (!canPause || pauseDays < 1 || pauseDays > 14)) {
      setError(
        summary.pause_tokens_remaining === 0
          ? "No pause tokens are left for this level. Unused tokens do not carry over."
          : "Pauses run from 1 to 14 days.",
      );
      return;
    }
    if (kind === "resume" && summary.state !== "paused") {
      setError("There is no active pause to end.");
      return;
    }
    if (kind === "comeback" && !summary.comeback_available) {
      setError("The comeback challenge is not available for this enrollment right now.");
      return;
    }

    setBusy(kind);
    try {
      if (preview) {
        const endsAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
        if (kind === "pause") {
          const pauseEnds = new Date(Date.now() + pauseDays * 86_400_000).toISOString();
          setSummary(previous => ({
            ...previous,
            state: "paused",
            is_read_only: true,
            idle_days: 0,
            days_until_lapse: null,
            pause_ends_at: pauseEnds,
            pause_tokens_remaining: Math.max(0, previous.pause_tokens_remaining - 1),
          }));
          pushEvent("paused", `Pause token used for ${pauseDays} day${pauseDays === 1 ? "" : "s"}.`);
          setNotice(
            `Paused for ${pauseDays} day${pauseDays === 1 ? "" : "s"} in this preview. You can resume early at any time.`,
          );
        } else if (kind === "resume") {
          setSummary(previous => ({
            ...previous,
            state: "active",
            is_read_only: false,
            idle_days: 0,
            days_until_lapse: IDLE_LAPSE_DAYS,
            pause_ends_at: null,
          }));
          pushEvent("active", "Resumed early. The idle clock reset to zero.");
          setNotice("Pause ended in this preview. The idle clock restarts at zero.");
        } else {
          setSummary(previous => ({
            ...previous,
            state: "comeback",
            is_read_only: false,
            idle_days: 0,
            days_until_lapse: null,
            comeback_available: false,
            comeback_ends_at: endsAt,
          }));
          pushEvent("comeback", "Seven-day comeback challenge started.");
          setNotice("Comeback started in this preview. Full access for seven days.");
        }
        return;
      }

      const next =
        kind === "pause"
          ? await accessApi.pause(summary.enrollment_id, pauseDays)
          : kind === "resume"
            ? await accessApi.resume(summary.enrollment_id)
            : await accessApi.comeback(summary.enrollment_id);

      setSummary(next);
      pushEvent(
        next.state,
        kind === "pause"
          ? `Pause token used for ${pauseDays} day${pauseDays === 1 ? "" : "s"}.`
          : kind === "resume"
            ? "Resumed early. The idle clock reset to zero."
            : "Seven-day comeback challenge started.",
      );
      setNotice(
        kind === "pause"
          ? "Paused. Read-only until you resume; your progress is kept."
          : kind === "resume"
            ? "Back to active. The idle clock starts again at zero."
            : "Comeback started. Full access for seven days.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "The access state could not be changed. Try again.",
      );
    } finally {
      setBusy("");
    }
  }

  function pushEvent(to: string, reason: string) {
    setEvents(previous => [newEvent(summary.state, to, reason), ...previous].slice(0, 6));
  }

  function onPaymentCreated(result: PaymentResult) {
    setNotice(
      result.preview
        ? "Preview payment started. No money moved and access is unchanged."
        : "Payment started. Access changes only after the provider confirms it server to server.",
    );
    if (!result.preview) {
      void refreshSummary(summary.enrollment_id).catch(() => undefined);
    }
  }

  /* ------------------------------------------------------------------ view */
  if (loading) {
    return (
      <main className="access-page shell" aria-busy="true">
        <span className="ui-skeleton access-skeleton" />
        <span className="ui-skeleton access-skeleton" />
        <span className="ui-skeleton access-skeleton" />
      </main>
    );
  }

  return (
    <main className="access-page shell">
      <div className="access-page-heading">
        <div>
          <span className="mono-label">ACCOUNT // ACCESS</span>
          <h1>
            Keep your
            <br />
            <span>momentum.</span>
          </h1>
          <p>
            One state per enrollment, derived from your activity, pauses and payments. Nothing is
            ticked by hand, and nothing is locked without three warnings.
          </p>
        </div>
        <span className={`access-state-chip ${meta.tone}`}>{meta.chip}</span>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {live
              ? "The access service is not answering or there is no active enrollment, so this is a sample state. Buttons change the sample only."
              : "Connect the API to see your live access state. This sample shows the idle clock, pause tokens and comeback route."}
          </span>
        </div>
      ) : null}

      {loadError ? (
        <p className="path-source path-source--warn" role="alert">
          {loadError} Refresh to try again.
        </p>
      ) : null}

      {notice ? (
        <p className="access-notice" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {enrollments.length > 1 ? (
        <label className="access-enrollment">
          <span className="mono-label">ENROLLMENT</span>
          <select value={enrollmentId} onChange={event => void changeEnrollment(event.target.value)}>
            {enrollments.map(enrollment => (
              <option value={enrollment.id} key={enrollment.id}>
                {enrollment.track_name} · started {formatDay(enrollment.started_at)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <section className={`access-hero ${meta.tone}`}>
        <div className="access-hero-top">
          <div>
            <span className="mono-label">{meta.label}</span>
            <h2>{meta.title}</h2>
            <p>{meta.body}</p>
          </div>
          <div className="access-hero-actions">
            {summary.state === "paused" ? (
              <button
                type="button"
                className="ui-button ui-button--primary"
                onClick={() => void transition("resume")}
                disabled={Boolean(busy)}
              >
                {busy === "resume" ? "Resuming…" : "Resume now"} <ArrowRight />
              </button>
            ) : null}
            {summary.comeback_available ? (
              <button
                type="button"
                className="ui-button ui-button--primary"
                onClick={() => void transition("comeback")}
                disabled={Boolean(busy)}
              >
                {busy === "comeback" ? "Starting…" : "Start comeback"} <RotateCcw />
              </button>
            ) : null}
            {summary.state !== "paused" ? (
              <button
                type="button"
                className="ui-button ui-button--secondary"
                onClick={() => setPayOpen(true)}
              >
                <Lock /> {summary.state === "paid" ? "Renew access" : "Pay for access"}
              </button>
            ) : null}
          </div>
        </div>

        <div className="access-metrics">
          <div>
            <span className="mono-label">IDLE DAYS</span>
            <strong>{idle}</strong>
            <small>
              {summary.state === "active" || summary.state === "at_risk"
                ? `of ${IDLE_LAPSE_DAYS} before lapse`
                : "Clock stopped in this state"}
            </small>
          </div>
          <div>
            <span className="mono-label">DAYS UNTIL LAPSE</span>
            <strong>{summary.days_until_lapse ?? "—"}</strong>
            <small>
              {summary.days_until_lapse === null
                ? "No idle clock running"
                : summary.days_until_lapse === 0
                  ? "Read-only from today"
                  : "Qualifying activity resets it"}
            </small>
          </div>
          <div>
            <span className="mono-label">PAUSE TOKENS</span>
            <strong>{summary.pause_tokens_remaining}</strong>
            <small>Two per level, up to 14 days each</small>
          </div>
          <div>
            <span className="mono-label">
              {summary.paid_until
                ? "PAID UNTIL"
                : summary.pause_ends_at
                  ? "PAUSED UNTIL"
                  : summary.comeback_ends_at
                    ? "CHALLENGE ENDS"
                    : "ACCESS"}
            </span>
            <strong className="access-metric-date">
              {formatDay(summary.paid_until ?? summary.pause_ends_at ?? summary.comeback_ends_at)}
            </strong>
            <small>
              {summary.paid_until
                ? `${daysFromNow(summary.paid_until) ?? 0} days remaining`
                : summary.pause_ends_at
                  ? "You can resume early"
                  : summary.comeback_ends_at
                    ? `${daysFromNow(summary.comeback_ends_at) ?? 0} days left`
                    : "Free access"}
            </small>
          </div>
        </div>

        {summary.state === "active" || summary.state === "at_risk" ? (
          <div className="idle-clock">
            <div className="idle-clock-head">
              <span className="mono-label">IDLE CLOCK</span>
              <span className="mono-label">
                DAY {idle} OF {IDLE_LAPSE_DAYS} · {warnings} OF 3 WARNINGS SENT
              </span>
            </div>
            <div className="idle-track">
              <span
                className="idle-track-fill"
                style={{ width: `${Math.min(100, Math.round((idle / IDLE_LAPSE_DAYS) * 100))}%` }}
              />
              {idleWarnings.map(warning => (
                <i
                  key={warning.day}
                  className={idle >= warning.day ? "is-fired" : ""}
                  style={{ left: `${(warning.day / IDLE_LAPSE_DAYS) * 100}%` }}
                  aria-hidden="true"
                />
              ))}
            </div>
            <ul className="idle-warnings">
              {idleWarnings.map(warning => (
                <li className={idle >= warning.day ? "is-fired" : ""} key={warning.day}>
                  {idle >= warning.day ? <Check /> : <CircleDot />}
                  <div>
                    <strong>{warning.label}</strong>
                    <small>{warning.detail}</small>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="access-state-note">
            <Clock />
            <p>
              {summary.state === "paused" && summary.pause_ends_at
                ? `Paused until ${formatDay(summary.pause_ends_at)}. Resuming early resets the idle clock to zero.`
                : summary.state === "comeback" && summary.comeback_ends_at
                  ? `Comeback runs until ${formatDay(summary.comeback_ends_at)}. Finish the required week's units to return to active for free.`
                  : summary.state === "lapsed"
                    ? "Lapsed: you can still read everything. Pay to restore full access, or start the free seven-day comeback challenge (once per level)."
                    : summary.state === "paid"
                      ? `Paid access runs until ${formatDay(summary.paid_until)}. There is no 14-day idle rule while paid; when the paid period ends without renewal, access lapses.`
                      : meta.body}
            </p>
          </div>
        )}
      </section>

      <div className="access-grid">
        <section className="access-panel">
          <span className="mono-label">
            PAUSE TOKENS // {summary.pause_tokens_remaining} AVAILABLE
          </span>
          <h2>Take a deliberate break</h2>
          <p>
            Two tokens per level, each up to 14 days. Paused means read-only: you can browse but not
            submit. End a pause early and the idle clock resets to zero.
          </p>

          {canPause ? (
            <label className="access-pause-days">
              How long?
              <select
                value={pauseDays}
                onChange={event => setPauseDays(Number(event.target.value))}
              >
                {[7, 10, 14].map(days => (
                  <option value={days} key={days}>
                    {days} days
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <button
            type="button"
            className="ui-button ui-button--secondary"
            onClick={() => void transition("pause")}
            disabled={!canPause || Boolean(busy)}
          >
            {busy === "pause" ? "Pausing…" : "Use a pause token"}
          </button>
          {summary.pause_tokens_remaining === 0 ? (
            <p className="field-hint">
              No tokens left for this level. Unused tokens do not carry over.
            </p>
          ) : null}
          {summary.state === "paused" && summary.pause_ends_at ? (
            <p className="field-hint">Paused until {formatDay(summary.pause_ends_at)}.</p>
          ) : null}
        </section>

        <section className="access-panel">
          <span className="mono-label">COMEBACK ROUTE</span>
          <h2>Return with a small win</h2>
          <p>
            Lapsed learners get one free comeback per level: seven days to finish the required
            week&apos;s units. Finish and you return to active at no cost.
          </p>

          {summary.state === "comeback" && summary.comeback_ends_at ? (
            <>
              <p className="check-feedback is-correct">
                <Check /> Challenge active. {daysFromNow(summary.comeback_ends_at) ?? 0} days left.
              </p>
              <a className="ui-button ui-button--secondary" href="/learn/software-engineering">
                Go to your units <ArrowRight />
              </a>
            </>
          ) : summary.comeback_available ? (
            <button
              type="button"
              className="ui-button ui-button--primary"
              onClick={() => void transition("comeback")}
              disabled={Boolean(busy)}
            >
              {busy === "comeback" ? "Starting…" : "Start the 7-day comeback"} <RotateCcw />
            </button>
          ) : summary.state === "lapsed" ? (
            <p className="field-hint">
              You have already used the comeback for this level. Paying restores full access
              immediately.
            </p>
          ) : (
            <p className="field-hint">
              Available if you lapse. Until then, the idle clock and warnings give you room to
              recover.
            </p>
          )}
        </section>
      </div>

      <section className="access-billing">
        <div className="panel-heading">
          <div>
            <span className="mono-label">BILLING</span>
            <h2>Plan and payment history</h2>
          </div>
          <a href="/pricing">
            Compare plans <ArrowRight />
          </a>
        </div>

        <div className="billing-grid">
          <div className="billing-plan">
            <span className="mono-label">CURRENT PLAN</span>
            <strong>
              {summary.state === "paid" ? "Paid access" : "Free access"}
            </strong>
            <p>
              {summary.state === "paid"
                ? `Paid until ${formatDay(summary.paid_until)}. Renew before then to avoid a lapse.`
                : "Free access with the full path. Paying restores access after a lapse or adds a paid period."}
            </p>
            <div className="billing-plan-list">
              {plans.slice(0, 2).map(plan => (
                <div key={plan.code}>
                  <span>{plan.name}</span>
                  <strong>{formatPesewas(plan.amount_pesewas, plan.currency)}</strong>
                  <small>{planInterval(plan.interval_days)}</small>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="ui-button ui-button--primary"
              onClick={() => setPayOpen(true)}
            >
              {summary.state === "paid" ? "Renew" : "Choose a plan"} <ArrowRight />
            </button>
          </div>

          <div className="billing-history">
            <div className="billing-history-head">
              <span className="mono-label">PAYMENTS</span>
              {billingPreview ? <span className="mono-label">PREVIEW</span> : null}
            </div>
            {billingPreview ? (
              <p className="field-hint">
                The payments service is not switched on, so this history is a sample. In live mode
                every row is a provider-verified payment.
              </p>
            ) : null}
            {payments.length === 0 ? (
              <p className="panel-muted">No payments yet.</p>
            ) : (
              <ul className="payment-history">
                {payments.map(payment => (
                  <li key={payment.id}>
                    <div>
                      <strong>{formatPesewas(payment.amount_pesewas, payment.currency)}</strong>
                      <small>
                        {formatDay(payment.created_at)} · {channelLabel(payment.channel)}
                      </small>
                    </div>
                    <code>{payment.reference}</code>
                    <span className={`project-status ${paymentStatusTone(payment.status)}`}>
                      {payment.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="billing-note">
              Only a verified webhook or a server-side re-check records a payment. A browser redirect
              alone never grants access.
            </p>
          </div>
        </div>
      </section>

      <section className="access-history">
        <div className="panel-heading">
          <div>
            <span className="mono-label">ACCESS HISTORY</span>
            <h2>What changed and why</h2>
          </div>
          <span className="mono-label">THIS SESSION</span>
        </div>

        {events.length === 0 ? (
          <p className="panel-muted">
            Actions you take on this page appear here. The full append-only audit trail lives in the
            access engine and is available to support for disputes.
          </p>
        ) : (
          <ol className="access-timeline">
            {events.map(event => (
              <li key={event.id}>
                <span className="access-timeline-date">{formatDay(event.at)}</span>
                <div>
                  <strong>
                    {stateMetaFor(event.from).chip} → {stateMetaFor(event.to).chip}
                  </strong>
                  <small>{event.reason}</small>
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="billing-note">
          Every transition is an append-only row: learner, from, to, reason, actor and timestamp.
          Nothing changes access state outside the access engine.
        </p>
      </section>

      <section className="access-policy">
        <div className="panel-heading">
          <div>
            <span className="mono-label">POLICY</span>
            <h2>Six states, one clock</h2>
          </div>
          <span className="mono-label">COMPUTED DAILY AT 00:30</span>
        </div>

        <div className="policy-table">
          <div className="policy-row policy-row--head">
            <span>State</span>
            <span>Access</span>
            <span>You enter when</span>
            <span>You leave when</span>
          </div>
          {accessPlaybook.map(row => (
            <div className="policy-row" key={row.state}>
              <strong>{row.state}</strong>
              <span>{row.access}</span>
              <span>{row.enter}</span>
              <span>{row.leave}</span>
            </div>
          ))}
        </div>

        <div className="policy-definitions">
          <div>
            <span className="mono-label">QUALIFYING ACTIVITY</span>
            <ul>
              {qualifyingActivity.map(item => (
                <li key={item}>
                  <Check /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <span className="mono-label">DOES NOT COUNT</span>
            <ul>
              {notQualifying.map(item => (
                <li key={item}>
                  <CircleDot /> {item}
                </li>
              ))}
            </ul>
            <p className="field-hint">
              Idle days are counted at midnight in your local time zone. Exam freezes pause the
              clock for everyone.
            </p>
          </div>
        </div>
      </section>

      <PaymentDialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        plans={plans}
        enrollmentId={summary.enrollment_id}
        preview={!live || billingPreview}
        onCreated={onPaymentCreated}
      />
    </main>
  );
}

