"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, apiRequest, projectApi, type ProjectSubmission } from "../lib/api";
import {
  canResubmit,
  demoProjectBriefs,
  demoProjectSubmissions,
  demoProjectUnits,
  demoSubmitProject,
  latestSubmission,
  projectIdempotencyKey,
  projectStatusLabel,
  projectStatusTone,
  validationLabel,
  validationMessage,
  wordCount,
  type ProjectBrief,
  type ProjectBlock,
  type ProjectRubric,
} from "../lib/projects";
import { ArrowLeft, ArrowRight, Check, CircleDot, Clock, FileCheck, Lock } from "./Icons";

type ProjectUnitPayload = {
  id: string;
  unit_version_id: string;
  title: string;
  type: string;
  instructions?: string;
  objective_codes?: string[];
  blocks?: ProjectBlock[];
  rubric?: ProjectRubric;
};

function dateLabel(value: string | null | undefined): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ReviewScores({
  review,
  rubric,
}: {
  review: ProjectSubmission["reviews"][number];
  rubric?: ProjectRubric;
}) {
  const scores = review.rubric_scores;
  if (!scores || Object.keys(scores).length === 0) return null;
  const criteria = rubric?.criteria ?? [];
  return (
    <dl className="rubric-scores">
      {criteria.map(criterion => {
        const score = scores[criterion.id];
        if (score === undefined) return null;
        return (
          <div key={criterion.id}>
            <dt>{criterion.description}</dt>
            <dd>
              {score}
              <span> / {rubric?.score_max ?? 4}</span>
            </dd>
          </div>
        );
      })}
      {Object.entries(scores)
        .filter(([id]) => !criteria.some(criterion => criterion.id === id))
        .map(([id, score]) => (
          <div key={id}>
            <dt>{id}</dt>
            <dd>{score}</dd>
          </div>
        ))}
    </dl>
  );
}

export default function ProjectWorkspace({
  unitId,
  enrollmentId,
}: {
  unitId: string;
  enrollmentId?: string;
}) {
  const { mode } = useAuth();
  const demo = unitId.startsWith("demo-");
  const live = mode === "live" && !demo;

  const [brief, setBrief] = useState<ProjectBrief | null>(null);
  const [unitVersionId, setUnitVersionId] = useState<string | undefined>(undefined);
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [writeup, setWriteup] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [formNotice, setFormNotice] = useState("");

  useEffect(() => {
    if (demo) {
      const fallback = demoProjectUnits.find(unit => unit.unitId === unitId);
      setBrief(
        demoProjectBriefs[unitId] ??
          (fallback ? { ...fallback, blocks: [], rubric: undefined } : null),
      );
      setSubmissions(demoProjectSubmissions.filter(item => item.unit_id === unitId));
      setLoading(false);
      return;
    }
    if (!live) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([apiRequest<ProjectUnitPayload>(`/units/${unitId}`), projectApi.list()])
      .then(([unit, page]) => {
        if (!active) return;
        setBrief({
          unitId: unit.id,
          title: unit.title,
          trackSlug: "",
          trackName: "Learning path",
          moduleSlug: "",
          moduleTitle: "Project",
          enrollmentId: enrollmentId ?? "",
          objectives: unit.objective_codes ?? [],
          instructions: unit.instructions ?? "",
          blocks: unit.blocks ?? [],
          rubric: unit.rubric,
        });
        setUnitVersionId(unit.unit_version_id);
        setSubmissions(page.results.filter(item => item.unit_id === unitId));
      })
      .catch(requestError => {
        if (!active) return;
        setLoadError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load this project.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [demo, enrollmentId, live, unitId]);

  const latest = useMemo(() => latestSubmission(submissions, unitId), [submissions, unitId]);

  useEffect(() => {
    if (!latest || latest.status !== "changes_requested") return;
    setRepoUrl(latest.repo_url);
    setLiveUrl(latest.live_url);
    setWriteup(latest.writeup);
  }, [latest?.id]);

  const words = wordCount(writeup);
  const formOpen = canResubmit(latest);
  const resolvedEnrollment = enrollmentId ?? latest?.enrollment_id;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    setFormNotice("");

    if (!/^https?:\/\/\S+$/i.test(repoUrl.trim())) {
      setFormError("Enter the full repository URL, starting with https://.");
      return;
    }
    if (liveUrl.trim() && !/^https?:\/\/\S+$/i.test(liveUrl.trim())) {
      setFormError("The deployed link must start with https://.");
      return;
    }
    if (!writeup.trim()) {
      setFormError("Add a short write-up so the mentor knows what to look for.");
      return;
    }
    if (words > 500) {
      setFormError("The write-up is over 500 words. Trim it before submitting.");
      return;
    }

    setBusy(true);
    try {
      if (demo) {
        if (video) {
          setFormError("Video submissions are not enabled on this server yet.");
          return;
        }
        const created = demoSubmitProject(unitId, {
          repo_url: repoUrl.trim(),
          live_url: liveUrl.trim(),
          writeup: writeup.trim(),
          attempt: (latest?.attempt ?? 0) + 1,
        });
        setSubmissions(previous => [created, ...previous]);
        setFormNotice(
          "Submitted. In a live cohort a mentor reviews it within three working days.",
        );
        setWriteup("");
        setVideo(null);
        return;
      }

      if (!resolvedEnrollment) {
        setFormError("Open this project from the projects page so your enrollment can be verified.");
        return;
      }

      const payload = JSON.stringify({
        repo: repoUrl.trim(),
        live: liveUrl.trim(),
        writeup: writeup.trim(),
      });
      const key = projectIdempotencyKey(unitId, payload);
      const created = await projectApi.submit(
        unitId,
        {
          enrollment_id: resolvedEnrollment,
          unit_version_id: unitVersionId,
          repo_url: repoUrl.trim(),
          live_url: liveUrl.trim(),
          writeup: writeup.trim(),
          video,
        },
        key,
      );
      setSubmissions(previous => [created, ...previous]);
      setFormNotice("Submitted. We are checking the repository now; a mentor reviews it next.");
      setWriteup("");
      setVideo(null);
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Unable to submit the project. Your text is still here.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="project-page shell" aria-busy="true">
        <span className="ui-skeleton" style={{ width: 200, height: 12 }} />
        <span className="ui-skeleton" style={{ width: 460, height: 46, marginTop: 20, display: "block" }} />
        <span className="ui-skeleton" style={{ width: "100%", height: 340, marginTop: 32, display: "block" }} />
      </main>
    );
  }

  if (loadError || (!brief && !loading)) {
    return (
      <main className="project-page shell">
        <p className="form-error" role="alert">
          {loadError || "This project is not available."}
        </p>
        <a className="ui-button ui-button--secondary" href="/projects">
          <ArrowLeft /> All projects
        </a>
      </main>
    );
  }

  if (!brief) return null;

  const rubric = brief.rubric;

  return (
    <main className="project-page shell">
      <a className="back-link" href="/projects">
        <ArrowLeft /> All projects
      </a>

      <header className="project-head">
        <span className="mono-label">
          {brief.trackName.toUpperCase()} // {brief.moduleTitle.toUpperCase()}
        </span>
        <h1>{brief.title}</h1>
        <div className="project-head-meta">
          {latest ? (
            <span className={`project-status ${projectStatusTone(latest.status)}`}>
              {projectStatusLabel(latest.status)}
            </span>
          ) : (
            <span className="project-status is-ready">Ready to submit</span>
          )}
          <span className="mono-label">
            {latest ? `ATTEMPT ${latest.attempt} OF 4` : "NO ATTEMPTS YET"}
          </span>
          {brief.objectives.length > 0 ? (
            <span className="objective-tags">
              {brief.objectives.map(code => (
                <span className="objective-tag" key={code}>
                  {code}
                </span>
              ))}
            </span>
          ) : null}
        </div>
      </header>

      <div className="project-layout">
        <aside className="project-brief">
          <span className="mono-label">THE BRIEF</span>
          {brief.instructions ? <p className="project-instructions">{brief.instructions}</p> : null}

          {brief.blocks.length > 0 ? (
            <div className="project-brief-blocks">
              {brief.blocks.map((block, index) => {
                if (block.type === "heading") return <h2 key={index}>{block.text}</h2>;
                if (block.type === "code")
                  return (
                    <pre key={index}>
                      <code>{block.text}</code>
                    </pre>
                  );
                if (block.type === "callout")
                  return (
                    <div className="project-callout" key={index}>
                      <span className="mono-label">NOTE</span>
                      <p>{block.text}</p>
                    </div>
                  );
                return <p key={index}>{block.text}</p>;
              })}
            </div>
          ) : null}

          {rubric ? (
            <div className="project-rubric">
              <span className="mono-label">MARKING RUBRIC</span>
              <ul>
                {rubric.criteria.map(criterion => (
                  <li key={criterion.id}>
                    <strong>{criterion.description}</strong>
                    <span>
                      Minimum {criterion.min_score}
                      {rubric.score_max ? ` of ${rubric.score_max}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="project-rubric-total">
                Total must reach {rubric.minimum_total}
                {rubric.score_max ? ` out of ${rubric.score_max * rubric.criteria.length}` : ""}.
              </p>
            </div>
          ) : null}

          <div className="project-policy-list">
            <span>
              <FileCheck /> Public repository with a README
            </span>
            <span>
              <Clock /> Mentor review within 3 working days
            </span>
            <span>
              <Check /> Four attempts maximum
            </span>
          </div>
        </aside>

        <section className="project-main">
          {latest ? (
            <article className={`submission-card ${projectStatusTone(latest.status)}`}>
              <div className="submission-head">
                <div>
                  <span className="mono-label">
                    ATTEMPT {latest.attempt} // {validationLabel(latest.validation_status).toUpperCase()}
                  </span>
                  <h2>
                    {latest.status === "approved"
                      ? "Approved by your mentor."
                      : latest.status === "changes_requested"
                        ? "Changes requested."
                        : latest.status === "in_review"
                          ? "With a mentor now."
                          : "Submitted for validation."}
                  </h2>
                  <p className="submission-date">Submitted {dateLabel(latest.created_at)}</p>
                </div>
                <span className={`project-status ${projectStatusTone(latest.status)}`}>
                  {projectStatusLabel(latest.status)}
                </span>
              </div>

              <dl className="submission-links">
                <div>
                  <dt>Repository</dt>
                  <dd>
                    <a href={latest.repo_url} target="_blank" rel="noreferrer">
                      {latest.repo_url}
                    </a>
                  </dd>
                </div>
                {latest.live_url ? (
                  <div>
                    <dt>Deployed</dt>
                    <dd>
                      <a href={latest.live_url} target="_blank" rel="noreferrer">
                        {latest.live_url}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>

              {validationMessage(latest.repository_checks[0]) ? (
                <p className={`submission-validation is-${latest.validation_status}`}>
                  {validationMessage(latest.repository_checks[0])}
                </p>
              ) : null}

              {latest.reviews.length > 0 ? (
                <div className="submission-reviews">
                  {latest.reviews.map(review => (
                    <section className={`review-card is-${review.outcome}`} key={review.id}>
                      <div className="review-head">
                        <strong>
                          {review.outcome === "approved" ? (
                            <>
                              <Check /> Approved
                            </>
                          ) : (
                            <>
                              <CircleDot /> Changes requested
                            </>
                          )}
                        </strong>
                        {review.is_second_review ? (
                          <span className="ui-badge">Second review</span>
                        ) : null}
                        {review.updated_at ? (
                          <span className="mono-label">{dateLabel(review.updated_at)}</span>
                        ) : null}
                      </div>
                      {review.feedback ? <p>{review.feedback}</p> : null}
                      <ReviewScores review={review} rubric={rubric} />
                    </section>
                  ))}
                </div>
              ) : (
                <p className="panel-muted">
                  No mentor feedback yet. The repository check runs first; review comes after.
                </p>
              )}

              {latest.status === "approved" ? (
                <p className="submission-approved">
                  <Check /> Approved work counts toward your readiness gate and can be shown on your
                  portfolio.
                </p>
              ) : null}

              {latest.status === "changes_requested" && latest.attempt >= 4 ? (
                <p className="form-error" role="alert">
                  All four attempts are used. Contact your mentor if you believe this was a mistake.
                </p>
              ) : null}
            </article>
          ) : null}

          {formOpen ? (
            <form className="project-form" onSubmit={submit}>
              <div className="panel-heading">
                <div>
                  <span className="mono-label">
                    {latest ? `ATTEMPT ${latest.attempt + 1}` : "SUBMISSION"}
                  </span>
                  <h2>{latest ? "Resubmit with the changes" : "Submit your project"}</h2>
                </div>
                <span className={`word-count ${words > 500 ? "is-over" : ""}`}>
                  {words}/500 words
                </span>
              </div>

              <label>
                Repository URL
                <input
                  type="url"
                  value={repoUrl}
                  onChange={event => setRepoUrl(event.target.value)}
                  placeholder="https://github.com/you/project"
                  autoComplete="url"
                  required
                />
              </label>

              <label>
                Deployed link (optional)
                <input
                  type="url"
                  value={liveUrl}
                  onChange={event => setLiveUrl(event.target.value)}
                  placeholder="https://your-project.example.com"
                  autoComplete="url"
                />
              </label>

              <label>
                Write-up
                <textarea
                  rows={8}
                  value={writeup}
                  onChange={event => setWriteup(event.target.value)}
                  placeholder="What did you build, what decisions did you make, and what would you change next time?"
                />
              </label>
              <p className="field-hint">
                Up to 500 words. Point the mentor at the interesting parts instead of retelling every
                file.
              </p>

              <label>
                Video (optional, up to 3 minutes)
                <input
                  type="file"
                  accept="video/*"
                  onChange={event => setVideo(event.target.files?.[0] ?? null)}
                />
              </label>
              <p className="field-hint">
                Video is for tasks that need a walkthrough. Written submissions are reviewed faster.
              </p>

              {formError ? (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              ) : null}
              {formNotice ? (
                <p className="check-feedback is-correct" role="status">
                  {formNotice}
                </p>
              ) : null}

              <div className="project-form-actions">
                <span className="mono-label">
                  {latest?.status === "changes_requested"
                    ? "YOUR PREVIOUS ATTEMPT IS KEPT IN HISTORY"
                    : "THE REPOSITORY IS CHECKED BEFORE REVIEW"}
                </span>
                <button type="submit" className="ui-button ui-button--primary" disabled={busy}>
                  {busy ? "Submitting…" : "Submit for review"} <ArrowRight />
                </button>
              </div>
            </form>
          ) : (
            <section className="submission-locked">
              <Lock />
              <div>
                <strong>
                  {latest?.status === "approved"
                    ? "This project is approved."
                    : latest?.status === "submitted" || latest?.status === "in_review"
                      ? "This project is in review."
                      : "Submissions are closed for this project."}
                </strong>
                <p>
                  {latest?.status === "approved"
                    ? "You cannot submit again unless a mentor reopens it."
                    : latest?.status === "changes_requested"
                      ? "You have used all four attempts."
                      : "Wait for the mentor decision. If changes are requested you can submit another attempt."}
                </p>
              </div>
            </section>
          )}

          {submissions.length > 1 ? (
            <section className="project-history">
              <div className="panel-heading">
                <div>
                  <span className="mono-label">HISTORY</span>
                  <h2>Every attempt</h2>
                </div>
                <span className="mono-label">{submissions.length} ATTEMPTS</span>
              </div>
              <ol>
                {[...submissions]
                  .sort((a, b) => b.attempt - a.attempt)
                  .map(submission => (
                    <li key={submission.id}>
                      <span className="mono-label">ATTEMPT {submission.attempt}</span>
                      <span className={`project-status ${projectStatusTone(submission.status)}`}>
                        {projectStatusLabel(submission.status)}
                      </span>
                      <span>{dateLabel(submission.created_at)}</span>
                      <a href={submission.repo_url} target="_blank" rel="noreferrer">
                        Repository
                      </a>
                    </li>
                  ))}
              </ol>
            </section>
          ) : null}
        </section>
      </div>
    </main>
  );
}
