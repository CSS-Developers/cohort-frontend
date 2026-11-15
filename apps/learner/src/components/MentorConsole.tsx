"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  FolderCode,
  RotateCcw,
} from "./Icons";
import { ApiError, apiRequest } from "../lib/api";
import {
  attemptLabel,
  demoMentorQueue,
  emptyScores,
  repositoryFacts,
  rubricBounds,
  scoreReview,
  scoreScale,
  sla,
  stageLabel,
  type MentorQueueItem,
  type MentorQueuePage,
  type MentorScores,
} from "../lib/mentor";

function repoName(url: string): string {
  const cleaned = url.replace(/\.git$/, "").replace(/\/$/, "");
  const parts = cleaned.split("/");
  return parts[parts.length - 1] || cleaned || "Repository";
}

function shortRepo(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\.git$/, "");
}

export default function MentorConsole() {
  const { mode, status, user } = useAuth();
  const live = mode === "live";
  const mentor = Boolean(user?.roles?.some(role => role.role === "mentor"));

  const [items, setItems] = useState<MentorQueueItem[]>([]);
  const [preview, setPreview] = useState(!live);
  const [previewReason, setPreviewReason] = useState("");
  const [loading, setLoading] = useState(live);
  const [selectedId, setSelectedId] = useState("");
  const [scores, setScores] = useState<MentorScores>({});
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<"approve" | "changes" | "">("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    if (!live) {
      setItems(demoMentorQueue);
      setPreview(true);
      setSelectedId(demoMentorQueue[0]?.id ?? "");
      return;
    }
    setLoading(true);
    try {
      const page = await apiRequest<MentorQueuePage>("/mentor/queue?limit=50");
      setItems(page.results);
      setPreview(false);
      setSelectedId(page.results[0]?.id ?? "");
    } catch (error) {
      const detail = error instanceof ApiError ? error : null;
      setItems(demoMentorQueue);
      setPreview(true);
      setSelectedId(demoMentorQueue[0]?.id ?? "");
      setPreviewReason(
        detail?.status === 403
          ? mentor
            ? "The review queue refused this session. Mentor reviews need two-factor sign-in and an approved review capacity."
            : "This account has no mentor role, so the queue is a local sample."
          : detail?.status === 409
            ? "Project reviews are switched off on this server right now, so the queue is a local sample."
            : "The review service did not answer, so the queue is a local sample.",
      );
    } finally {
      setLoading(false);
    }
  }, [live, mentor]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => items.find(item => item.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  );

  useEffect(() => {
    setScores(emptyScores(selected?.rubric));
    setFeedback("");
    setActionError("");
  }, [selected?.id, selected?.rubric]);

  const result = useMemo(() => scoreReview(selected?.rubric, scores), [selected?.rubric, scores]);
  const scale = useMemo(() => scoreScale(selected?.rubric), [selected?.rubric]);
  const { low } = useMemo(() => rubricBounds(selected?.rubric), [selected?.rubric]);

  async function record(outcome: "approved" | "changes_requested") {
    if (!selected) return;
    setActionError("");
    setNotice("");
    if (!feedback.trim()) {
      setActionError("Written feedback is required. Say what is working, and what has to change.");
      return;
    }
    if (outcome === "approved" && !result.passed) {
      setActionError("Approval needs every rubric rule met. Request changes instead, or fix the scores.");
      return;
    }
    const rubricScores: Record<string, number> = {};
    for (const criterion of selected.rubric.criteria) {
      const value = scores[criterion.id];
      if (typeof value === "number") rubricScores[criterion.id] = value;
    }

    setBusy(outcome === "approved" ? "approve" : "changes");
    try {
      if (!live) {
        setNotice(
          outcome === "approved"
            ? `Marked approved in preview. Nothing was sent, and ${repoName(selected.repo_url)} stays in the queue on refresh.`
            : `Marked changes requested in preview. Nothing was sent, and ${repoName(selected.repo_url)} stays in the queue on refresh.`,
        );
        setBusy("");
        return;
      }
      await apiRequest("/mentor/reviews", {
        method: "POST",
        body: JSON.stringify({
          submission_id: selected.id,
          rubric_scores: rubricScores,
          feedback: feedback.trim(),
          outcome,
        }),
      });
      const remaining = items.filter(item => item.id !== selected.id);
      setItems(remaining);
      setSelectedId(remaining[0]?.id ?? "");
      setNotice(
        outcome === "approved"
          ? "Review recorded. The learner is notified, and a second reviewer is sampled on one in ten approvals."
          : "Changes requested. The learner gets your feedback and one of their three resubmissions.",
      );
    } catch (error) {
      const detail = error instanceof ApiError ? error : null;
      setActionError(
        detail?.code === "PROJECT_REVIEW_CONFLICT"
          ? "This review was already recorded. It is immutable — reload the queue to see the saved version."
          : detail?.code === "PROJECT_RUBRIC_NOT_PASSED"
            ? "Approval needs every configured pass rule. Check the total and the per-criterion floors."
            : detail?.code === "REVIEW_FEEDBACK_REQUIRED"
              ? "Written feedback is required."
              : detail?.code === "PROJECT_SCORES_INVALID"
                ? "Score every criterion inside its bounds."
                : detail?.status === 403
                  ? "Mentor reviews need two-factor sign-in and an approved review capacity."
                  : detail?.status === 409
                    ? "Project reviews are switched off on this server right now."
                    : detail?.message || "The review did not save. Copy your feedback somewhere safe, then retry.",
      );
    } finally {
      setBusy("");
    }
  }

  const waiting = items.length;

  return (
    <div className="mentor-page">
      <header className="mentor-heading">
        <span className="mono-label">MENTOR DESK // REVIEW QUEUE</span>
        <h1>
          Read the work,
          <br />
          <span>not the clock.</span>
        </h1>
        <p>
          You only see submissions assigned to you, oldest validated attempt first. Five days is the
          service level: anything past it is flagged, not hidden.
        </p>
        <div className="mentor-heading-stats">
          <div>
            <span className="mono-label">ASSIGNED</span>
            <strong>{waiting}</strong>
          </div>
          <div>
            <span className="mono-label">OVERDUE</span>
            <strong>{items.filter(item => sla(item).tone === "is-overdue").length}</strong>
          </div>
          <div>
            <span className="mono-label">SECOND REVIEWS</span>
            <strong>{items.filter(item => stageLabel(item) === "Second review").length}</strong>
          </div>
        </div>
      </header>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {previewReason ||
              "The review queue is a local sample here. Scoring and outcomes behave exactly like the real endpoint, but nothing is saved."}
          </span>
        </div>
      ) : null}

      {notice ? (
        <p className="mentor-notice" role="status">
          <Check /> {notice}
        </p>
      ) : null}

      {status === "authenticated" && !loading && !mentor && live ? (
        <p className="mentor-gate">
          <AlertTriangle /> Your account is signed in but has no mentor role. The sample queue below
          shows the workflow; contact an admin to be approved for reviews.
        </p>
      ) : null}

      <div className="mentor-grid">
        <section className="mentor-queue" aria-label="Assigned submissions">
          <div className="mentor-queue-head">
            <span className="mono-label">OLDEST FIRST</span>
            <span className="mentor-count">{waiting}</span>
          </div>
          {loading ? (
            <>
              <span className="ui-skeleton mentor-skeleton" />
              <span className="ui-skeleton mentor-skeleton" />
              <span className="ui-skeleton mentor-skeleton" />
            </>
          ) : items.length === 0 ? (
            <div className="mentor-empty">
              <Check />
              <strong>Queue clear</strong>
              <p>
                Nothing is waiting on you. New submissions land here automatically, oldest first, up
                to your weekly capacity.
              </p>
            </div>
          ) : (
            <ul className="mentor-list">
              {items.map(item => {
                const itemSla = sla(item);
                const active = selected?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`mentor-card ${active ? "is-active" : ""}`}
                      onClick={() => {
                        setSelectedId(item.id);
                        setNotice("");
                      }}
                      aria-pressed={active}
                    >
                      <span className="mentor-card-top">
                        <span className="mono-label">{stageLabel(item)}</span>
                        <span className={`mentor-sla ${itemSla.tone}`}>{itemSla.label}</span>
                      </span>
                      <strong>{repoName(item.repo_url)}</strong>
                      <span className="mentor-card-meta">
                        {attemptLabel(item.attempt)} · {item.rubric.criteria.length} criteria
                      </span>
                      {itemSla.tone === "is-overdue" ? (
                        <span className="mentor-card-flag">
                          <AlertTriangle /> Past the five-day service level
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {selected ? (
          <section className="mentor-review" aria-label={`Review ${repoName(selected.repo_url)}`}>
            <div className="mentor-review-head">
              <div>
                <span className="mono-label">
                  {stageLabel(selected)} // {attemptLabel(selected.attempt)}
                </span>
                <h2>{repoName(selected.repo_url)}</h2>
                <span className="mentor-sla-line">
                  {shortRepo(selected.repo_url)} · commit{" "}
                  <code>{selected.repository_commit.slice(0, 7) || "unpinned"}</code>
                </span>
              </div>
              <div className="mentor-review-links">
                <a className="ui-button ui-button--secondary" href={selected.repo_url} target="_blank" rel="noreferrer">
                  <FolderCode /> Repository <ExternalLink />
                </a>
                {selected.live_url ? (
                  <a className="ui-button ui-button--secondary" href={selected.live_url} target="_blank" rel="noreferrer">
                    Live site <ExternalLink />
                  </a>
                ) : null}
              </div>
            </div>

            <div className={`mentor-sla-band ${sla(selected).tone}`}>
              <Clock />
              <div>
                <strong>{sla(selected).label}</strong>
                <small>{sla(selected).note}</small>
              </div>
            </div>

            <div className="mentor-checks">
              {repositoryFacts(selected).map(fact => (
                <span key={fact.label} className={fact.ok ? "is-ok" : "is-missing"}>
                  {fact.ok ? <Check /> : <AlertTriangle />} {fact.label}
                </span>
              ))}
            </div>

            {stageLabel(selected) === "Second review" ? (
              <div className="mentor-second">
                <span className="mono-label">FIRST REVIEWER</span>
                {selected.reviews[0] ? (
                  <>
                    <strong>
                      {selected.reviews[0].outcome === "approved" ? "Approved" : "Requested changes"}
                    </strong>
                    <p>{selected.reviews[0].feedback}</p>
                    <small>
                      Agree to finalise, or request changes to flag a disagreement for an admin.
                    </small>
                  </>
                ) : (
                  <p>The first review is still landing. Do not score until it is visible.</p>
                )}
              </div>
            ) : null}

            <div className="mentor-brief">
              <span className="mono-label">PINNED BRIEF</span>
              <p>{selected.brief || "This project has no brief text on the pinned version."}</p>
            </div>

            <div className="mentor-writeup">
              <span className="mono-label">LEARNER WRITE-UP</span>
              <p>{selected.writeup || "No write-up supplied."}</p>
            </div>

            <div className="mentor-rubric">
              <div className="mentor-rubric-head">
                <span className="mono-label">RUBRIC</span>
                <span className="mentor-tally">
                  {result.total} / {result.maximum} · pass needs {selected.rubric.minimum_total}
                </span>
              </div>
              {selected.rubric.criteria.map(criterion => (
                <div className="mentor-criterion" key={criterion.id}>
                  <div>
                    <strong id={`criterion-${criterion.id}`}>{criterion.description}</strong>
                    <small>
                      Floor {criterion.min_score} · scored {low}–{scoreScale(selected.rubric).slice(-1)[0]}
                    </small>
                  </div>
                  <div
                    className="segmented-control"
                    role="group"
                    aria-labelledby={`criterion-${criterion.id}`}
                  >
                    {scale.map(value => (
                      <button
                        key={value}
                        type="button"
                        className={scores[criterion.id] === value ? "is-selected" : ""}
                        aria-pressed={scores[criterion.id] === value}
                        onClick={() =>
                          setScores(previous => ({ ...previous, [criterion.id]: value }))
                        }
                        aria-label={`${criterion.description}: score ${value} of ${scale[scale.length - 1]}`}
                        tabIndex={0}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <ul className="mentor-rules">
                {result.checks.map(check => (
                  <li key={check.key} className={check.met ? "is-met" : "is-unmet"}>
                    {check.met ? <Check /> : <AlertTriangle />} {check.label}
                  </li>
                ))}
              </ul>
            </div>

            <label className="mentor-feedback">
              <span className="mono-label">WRITTEN FEEDBACK</span>
              <textarea
                className="ui-textarea"
                value={feedback}
                onChange={event => setFeedback(event.target.value)}
                placeholder="Name the line or file you are judging, then say what would make it pass."
                rows={5}
                aria-describedby="mentor-feedback-hint"
              />
              <small id="mentor-feedback-hint">
                Required for both outcomes. A learner reads this before their next attempt — be
                specific, not kind.
              </small>
            </label>

            {actionError ? (
              <p className="mentor-error" role="alert">
                {actionError}
              </p>
            ) : null}

            <div className="mentor-actions">
              <button
                type="button"
                className="ui-button ui-button--secondary"
                onClick={() => void record("changes_requested")}
                disabled={busy !== ""}
              >
                <RotateCcw /> {busy === "changes" ? "Saving…" : "Request changes"}
              </button>
              <button
                type="button"
                className="ui-button ui-button--primary"
                onClick={() => void record("approved")}
                disabled={busy !== "" || !result.passed}
                title={result.passed ? undefined : "Every rubric rule must be met before approval"}
              >
                {busy === "approve" ? "Saving…" : "Approve"} <ArrowRight />
              </button>
            </div>
          </section>
        ) : (
          <section className="mentor-review mentor-review--empty" aria-label="No submission selected">
            <Check />
            <h2>Nothing selected</h2>
            <p>Pick a submission from the queue. The rubric, brief and write-up appear here.</p>
          </section>
        )}
      </div>
    </div>
  );
}
