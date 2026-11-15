"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError } from "../lib/api";
import {
  demoLabs,
  labHref,
  loadLabs,
  type LabSummary,
} from "../lib/labs";
import { ArrowRight, Check, Clock, Terminal } from "./Icons";

type LabEntry = LabSummary & { instructions?: string };

export default function LabCatalogue() {
  const { mode } = useAuth();
  const live = mode === "live";
  const [labs, setLabs] = useState<LabEntry[]>([]);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!live) {
      setLabs(demoLabs);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    loadLabs()
      .then(next => {
        if (active) setLabs(next);
      })
      .catch(requestError => {
        if (!active) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load your lab environments.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [live]);

  const grouped = useMemo(() => {
    const groups = new Map<string, LabEntry[]>();
    for (const lab of labs) {
      const key = lab.trackName;
      const bucket = groups.get(key);
      if (bucket) bucket.push(lab);
      else groups.set(key, [lab]);
    }
    return Array.from(groups.entries());
  }, [labs]);

  const liveCount = labs.filter(lab => lab.labType === "terminal").length;

  return (
    <main className="labs-page shell">
      <div className="learning-title labs-title">
        <div>
          <span className="mono-label">ENVIRONMENTS // LABS</span>
          <h1>
            Real tools.
            <br />
            <span>No installs.</span>
          </h1>
          <p>
            Every lab boots a short-lived sandbox for you alone. Work in the browser terminal or
            SQL shell, run the checker, then reset the environment if you need a clean start.
          </p>
        </div>
        <div className="lab-summary-tile">
          <span className="mono-label">READY TO LAUNCH</span>
          <strong>{labs.length}</strong>
          <small>
            {live ? `${liveCount} terminal · ${labs.length - liveCount} SQL` : "preview environments"}
          </small>
        </div>
      </div>

      {!live ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The lab service is not connected, so these sandboxes run locally in the page. Try the
            terminal, create <code>proof.txt</code>, then run the checker.
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="path-source path-source--warn" role="alert">
          {error} Refresh to try again.
        </p>
      ) : null}

      {loading ? (
        <div className="lab-grid" aria-busy="true">
          {[0, 1].map(index => (
            <span className="ui-skeleton lab-skeleton" key={index} />
          ))}
        </div>
      ) : null}

      {!loading && !error && labs.length === 0 ? (
        <section className="lab-empty">
          <span className="mono-label">NO LABS YET</span>
          <h2>Your enrolled tracks have no published labs.</h2>
          <p>
            Labs appear here once a mentor publishes a lab unit in your path. Lessons with a
            practice task still run in the code workspace.
          </p>
          <a className="ui-button ui-button--secondary" href="/learn/software-engineering">
            Back to the learning path
          </a>
        </section>
      ) : null}

      {grouped.map(([trackName, entries]) => (
        <section className="lab-group" key={trackName}>
          <div className="lab-group-heading">
            <h2>{trackName}</h2>
            <span className="mono-label">
              {entries.length} LAB{entries.length === 1 ? "" : "S"}
            </span>
          </div>
          <div className="lab-grid">
            {entries.map(lab => (
              <article className={`lab-card ${lab.labType === "sql" ? "is-sql" : ""}`} key={lab.unitId}>
                <div className="lab-card-top">
                  <span className="lab-card-icon">
                    <Terminal />
                  </span>
                  <span className="ui-badge">{lab.labType === "sql" ? "SQL shell" : "Terminal"}</span>
                </div>
                <h3>{lab.title}</h3>
                <p className="lab-card-module">{lab.moduleTitle}</p>
                <dl className="lab-meta">
                  <div>
                    <dt>Session</dt>
                    <dd>
                      <Clock /> {lab.minutes} min
                    </dd>
                  </div>
                  <div>
                    <dt>Environment</dt>
                    <dd>{lab.labType === "sql" ? "Postgres 16" : "Ubuntu, offline"}</dd>
                  </div>
                </dl>
                {lab.objectives.length > 0 ? (
                  <span className="objective-tags">
                    {lab.objectives.map(code => (
                      <span className="objective-tag" key={code}>
                        {code}
                      </span>
                    ))}
                  </span>
                ) : null}
                <ul className="lab-perks">
                  <li>
                    <Check /> Private container per session
                  </li>
                  <li>
                    <Check /> Checker verifies the end state
                  </li>
                  <li>
                    <Check /> Reset without losing your notes
                  </li>
                </ul>
                <div className="lab-card-actions">
                  <a className="ui-button ui-button--primary" href={labHref(lab)}>
                    Open lab <ArrowRight />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
