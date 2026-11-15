"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, projectApi, type ProjectSubmission } from "../lib/api";
import {
  demoProjectSubmissions,
  demoProjectUnits,
  latestSubmission,
  loadProjectUnits,
  projectHref,
  projectStatusLabel,
  projectStatusTone,
  validationLabel,
  type ProjectUnit,
} from "../lib/projects";
import { ArrowRight, Check, CircleDot, Clock, FileCheck } from "./Icons";

type Entry = { unit: ProjectUnit; submission: ProjectSubmission | null };

const groups = [
  { id: "changes", label: "Changes requested", tone: "is-changes" },
  { id: "review", label: "In review", tone: "is-review" },
  { id: "ready", label: "Ready to submit", tone: "is-ready" },
  { id: "approved", label: "Approved", tone: "is-approved" },
] as const;

function groupOf(entry: Entry): (typeof groups)[number]["id"] {
  const status = entry.submission?.status;
  if (status === "changes_requested") return "changes";
  if (status === "submitted" || status === "in_review") return "review";
  if (status === "approved") return "approved";
  return "ready";
}

export default function ProjectCatalogue() {
  const { mode } = useAuth();
  const live = mode === "live";
  const [units, setUnits] = useState<ProjectUnit[]>([]);
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([]);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!live) {
      setUnits(demoProjectUnits);
      setSubmissions(demoProjectSubmissions);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([loadProjectUnits(), projectApi.list()])
      .then(([nextUnits, page]) => {
        if (!active) return;
        setUnits(nextUnits);
        setSubmissions(page.results);
      })
      .catch(requestError => {
        if (!active) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load your projects.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [live]);

  const entries = useMemo<Entry[]>(
    () => units.map(unit => ({ unit, submission: latestSubmission(submissions, unit.unitId) })),
    [submissions, units],
  );

  const orphanSubmissions = useMemo(
    () => submissions.filter(submission => !units.some(unit => unit.unitId === submission.unit_id)),
    [submissions, units],
  );

  const approvedCount = entries.filter(entry => entry.submission?.status === "approved").length;
  const changesCount = entries.filter(entry => entry.submission?.status === "changes_requested").length;

  return (
    <main className="projects-page shell">
      <div className="learning-title projects-title">
        <div>
          <span className="mono-label">REVIEW QUEUE // PROJECTS</span>
          <h1>
            Build in public.
            <br />
            <span>Get reviewed.</span>
          </h1>
          <p>
            A project is accepted when the repository is public, the README explains how to run it,
            and a mentor approves the work against the rubric.
          </p>
        </div>
        <div className="project-summary-tile">
          <span className="mono-label">APPROVED</span>
          <strong>{approvedCount}</strong>
          <small>{changesCount > 0 ? `${changesCount} need changes` : "of your project units"}</small>
        </div>
      </div>

      {!live ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The projects service is not connected. Submitting here records a local attempt so you
            can see the review states and feedback layout.
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="path-source path-source--warn" role="alert">
          {error} Refresh to try again.
        </p>
      ) : null}

      {loading ? (
        <div className="project-grid" aria-busy="true">
          {[0, 1, 2].map(index => (
            <span className="ui-skeleton project-skeleton" key={index} />
          ))}
        </div>
      ) : null}

      {!loading && !error && units.length === 0 ? (
        <section className="project-empty">
          <span className="mono-label">NO PROJECTS YET</span>
          <h2>Your enrolled tracks have no project units.</h2>
          <p>
            Project units appear here once a mentor publishes them. Practice tasks and labs remain
            available in the meantime.
          </p>
          <a className="ui-button ui-button--secondary" href="/labs">
            Open a lab
          </a>
        </section>
      ) : null}

      {groups.map(group => {
        const items = entries.filter(entry => groupOf(entry) === group.id);
        if (items.length === 0) return null;
        return (
          <section className="project-group" key={group.id}>
            <div className="project-group-heading">
              <h2>{group.label}</h2>
              <span className="mono-label">{items.length}</span>
            </div>
            <div className="project-grid">
              {items.map(({ unit, submission }) => (
                <article className={`project-card ${submission ? projectStatusTone(submission.status) : "is-ready"}`} key={unit.unitId}>
                  <div className="project-card-top">
                    <span className="mono-label">{unit.trackName.toUpperCase()}</span>
                    {submission ? (
                      <span className={`project-status ${projectStatusTone(submission.status)}`}>
                        {projectStatusLabel(submission.status)}
                      </span>
                    ) : (
                      <span className="project-status is-ready">
                        <CircleDot /> Not submitted
                      </span>
                    )}
                  </div>
                  <h3>{unit.title}</h3>
                  <p className="project-card-module">{unit.moduleTitle}</p>
                  {submission ? (
                    <dl className="project-meta">
                      <div>
                        <dt>Attempt</dt>
                        <dd>{submission.attempt} of 4</dd>
                      </div>
                      <div>
                        <dt>Repository</dt>
                        <dd>{validationLabel(submission.validation_status)}</dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="project-card-hint">
                      Submit a public GitHub repository with a README and a short write-up.
                    </p>
                  )}
                  {submission?.reviews.length ? (
                    <p className="project-feedback-preview">
                      <FileCheck /> {submission.reviews[submission.reviews.length - 1].feedback}
                    </p>
                  ) : null}
                  {unit.objectives.length > 0 ? (
                    <span className="objective-tags">
                      {unit.objectives.map(code => (
                        <span className="objective-tag" key={code}>
                          {code}
                        </span>
                      ))}
                    </span>
                  ) : null}
                  <div className="project-card-actions">
                    <a
                      className={`ui-button ${submission?.status === "changes_requested" ? "ui-button--primary" : "ui-button--secondary"}`}
                      href={projectHref(unit.unitId, unit.enrollmentId)}
                    >
                      {submission?.status === "changes_requested"
                        ? "Read feedback"
                        : submission
                          ? "View submission"
                          : "Start project"}{" "}
                      <ArrowRight />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      {orphanSubmissions.length > 0 ? (
        <section className="project-group">
          <div className="project-group-heading">
            <h2>Earlier submissions</h2>
            <span className="mono-label">{orphanSubmissions.length}</span>
          </div>
          <ul className="project-orphans">
            {orphanSubmissions.map(submission => (
              <li key={submission.id}>
                <span className={`project-status ${projectStatusTone(submission.status)}`}>
                  {projectStatusLabel(submission.status)}
                </span>
                <a href={projectHref(submission.unit_id, submission.enrollment_id)}>{submission.repo_url}</a>
                <span className="mono-label">ATTEMPT {submission.attempt}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="project-policy">
        <div>
          <span className="mono-label">HOW REVIEW WORKS</span>
          <h2>Clear gates, not guesswork.</h2>
        </div>
        <div className="project-policy-grid">
          <div>
            <Clock />
            <strong>Two reviews</strong>
            <p>Capstones get a second mentor review when the first is borderline.</p>
          </div>
          <div>
            <Check />
            <strong>Four attempts</strong>
            <p>Changes requested opens another attempt. Approved is final.</p>
          </div>
          <div>
            <FileCheck />
            <strong>Public evidence</strong>
            <p>Approved work can appear on your portfolio when you opt in.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
