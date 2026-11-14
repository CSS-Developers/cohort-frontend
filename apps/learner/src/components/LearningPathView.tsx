"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleDot, Lock } from "./Icons";
import { loadTrackPath, readCachedPath, type PathTrack, type PathUnit } from "../lib/catalogue";
import type { LearningTrack } from "../lib/learning-data";

function unitIcon(status: PathUnit["status"]) {
  if (status === "complete") return <Check />;
  if (status === "current" || status === "available") return <ArrowRight />;
  if (status === "locked") return <Lock />;
  return <CircleDot />;
}

function unitLabel(status: PathUnit["status"]) {
  if (status === "locked") return "LOCKED";
  if (status === "complete") return "DONE";
  return <>START <ArrowRight /></>;
}

export default function LearningPathView({
  trackSlug,
  fallback,
}: {
  trackSlug: string;
  fallback: LearningTrack | null;
}) {
  const [live, setLive] = useState<PathTrack | null>(() => readCachedPath(trackSlug));
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [level, setLevel] = useState<string>("all");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    loadTrackPath(trackSlug)
      .then(path => {
        if (!active) return;
        if (path) setLive(path);
        setStatus("idle");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [trackSlug]);

  const track = live ?? fallback;
  const isDemo = trackSlug.startsWith("demo-");
  const modules = useMemo(() => {
    if (!track) return [];
    if (level === "all") return track.modules;
    return track.modules.filter(module => module.levelId === level);
  }, [level, track]);

  const resumeHref = useMemo(() => {
    if (!live?.resume?.unit_id) return null;
    for (const module of live.modules) {
      const unit = module.units.find(item => item.id === live.resume?.unit_id);
      if (unit) return `/learn/${live.slug}/${module.slug}/${unit.slug}`;
    }
    return null;
  }, [live]);

  if (!track) {
    return (
      <main className="learning-page shell" aria-busy="true">
        <span className="ui-skeleton" style={{ width: 200, height: 12 }} />
        <span className="ui-skeleton" style={{ width: 420, height: 54, marginTop: 18, display: "block" }} />
        <span className="ui-skeleton" style={{ width: "100%", height: 240, marginTop: 40, display: "block" }} />
      </main>
    );
  }

  return (
    <main className="learning-page shell">
      <a className="back-link" href="/dashboard">
        <ArrowLeft /> Dashboard
      </a>
      {isDemo && (
        <div className="demo-banner">
          <span className="mono-label">LOCAL MOCK CONTENT</span>
          <span>Fictional catalogue from cohort-backend seed data. Not real curriculum.</span>
        </div>
      )}
      <div className="learning-title">
        <div>
          <span className="mono-label">
            LEARNING PATH // {track.code}
            {live ? " · LIVE" : ""}
          </span>
          <h1>
            {track.name}
            <br />
            <span>track map.</span>
          </h1>
          <p>{track.summary}</p>
        </div>
        <div className="path-progress">
          <strong>{track.progress}%</strong>
          <span>complete</span>
          <div className="progress-track">
            <span style={{ width: `${track.progress}%` }} />
          </div>
        </div>
      </div>

      {resumeHref ? (
        <section className="resume-banner">
          <div>
            <span className="mono-label">PICK UP WHERE YOU LEFT OFF</span>
            <h2>{live?.resume?.position ? "Continue your lesson" : "Your next unit is ready"}</h2>
            <p>
              {live?.resume
                ? `${Math.round(live.resume.module_percent)}% through the current module.`
                : "Resume the path from your last saved position."}
            </p>
          </div>
          <a className="ui-button ui-button--primary" href={resumeHref}>
            Resume learning <ArrowRight />
          </a>
        </section>
      ) : null}

      {status === "loading" && !live ? (
        <p className="path-source" role="status">
          Loading your live progress…
        </p>
      ) : null}
      {status === "error" ? (
        <p className="path-source path-source--warn" role="status">
          Live progress is unavailable right now. Showing the local catalogue.
        </p>
      ) : null}

      {live && live.levels.length > 1 ? (
        <div className="path-levels" role="tablist" aria-label="Levels">
          <button type="button" role="tab" aria-selected={level === "all"} className={level === "all" ? "is-selected" : ""} onClick={() => setLevel("all")}>
            All levels
          </button>
          {live.levels.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={level === item.id}
              className={level === item.id ? "is-selected" : ""}
              onClick={() => setLevel(item.id)}
            >
              {item.name} <small>{item.progress}%</small>
            </button>
          ))}
        </div>
      ) : null}

      <div className="module-list">
        {modules.map(module => {
          const realIndex = track.modules.indexOf(module);
          const completed = module.units.filter(unit => unit.status === "complete").length;
          return (
            <article className="module-card" key={module.slug}>
              <div className="module-card-top">
                <span className="module-index">0{realIndex + 1}</span>
                <div>
                  <span className="mono-label">
                    {"levelName" in module && module.levelName ? module.levelName.toUpperCase() : ""}
                    {" "}
                    {module.units.every(unit => unit.status === "locked") ? "· LOCKED" : ""}
                  </span>
                  <h2>{module.title}</h2>
                  <p>{module.summary}</p>
                </div>
                <span className="mono-label">
                  {completed}/{module.units.length} UNITS
                </span>
              </div>
              <div className="unit-list">
                {module.units.map(unit => {
                  const href = unit.status === "locked" ? undefined : `/learn/${track.slug}/${module.slug}/${unit.slug}`;
                  return (
                    <a className={`unit-row unit-${unit.status}`} href={href} key={unit.slug}>
                      <span className="unit-icon">{unitIcon(unit.status)}</span>
                      <span>
                        <strong>{unit.title}</strong>
                        <small>
                          {unit.kind} · {unit.minutes} min
                        </small>
                        {unit.objectives && unit.objectives.length > 0 ? (
                          <span className="objective-tags">
                            {unit.objectives.slice(0, 3).map(code => (
                              <span className="objective-tag" key={code}>
                                {code}
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </span>
                      <span className="unit-state">{unitLabel(unit.status)}</span>
                    </a>
                  );
                })}
                {module.units.length === 0 ? <p className="panel-muted">This module has no published units yet.</p> : null}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
