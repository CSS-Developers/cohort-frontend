"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check } from "./Icons";
import CodeWorkspace from "./CodeWorkspace";
import { apiRequest, getAccessToken, isApiBaseConfigured } from "../lib/api";
import { loadTrackPath, readCachedPath, type PathModule, type PathTrack, type PathUnit } from "../lib/catalogue";
import { enqueue, isNetworkError, videoEstimate } from "../lib/offline";
import { usePreferences } from "./PreferencesProvider";

type ApiBlock = {
  type: "heading" | "text" | "code" | "image" | "callout" | "diagram" | "video";
  text?: string;
  language?: string;
  url?: string;
  alt?: string;
  transcript?: string;
};

type ApiCheck = { id: string; prompt: string; options: string[] };

type ApiUnit = {
  id: string;
  unit_version_id: string;
  version: number;
  module_id: string;
  order: number;
  type: string;
  title: string;
  locked: boolean;
  objective_codes: string[];
  blocks: ApiBlock[];
  check_questions: ApiCheck[];
  instructions?: string;
  starter_code?: Record<string, string>;
};

type Fallback = {
  title: string;
  kind: string;
  minutes: number;
  body: ReactNode;
  previous?: string;
  next?: string;
};

export default function LessonView({
  trackSlug,
  moduleSlug,
  unitSlug,
  fallback,
}: {
  trackSlug: string;
  moduleSlug: string;
  unitSlug: string;
  fallback: Fallback | null;
}) {
  const [path, setPath] = useState<PathTrack | null>(() => readCachedPath(trackSlug));
  const [unit, setUnit] = useState<ApiUnit | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [completionNote, setCompletionNote] = useState("");
  const lastPosition = useRef<number | null>(null);

  useEffect(() => {
    if (readCachedPath(trackSlug)) return;
    let active = true;
    loadTrackPath(trackSlug)
      .then(next => {
        if (active && next) setPath(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [trackSlug]);

  const resolved = useMemo(() => {
    if (!path) return null;
    const module = path.modules.find(item => item.slug === moduleSlug) as PathModule | undefined;
    const entry = module?.units.find(item => item.slug === unitSlug) as PathUnit | undefined;
    return module && entry ? { module, unit: entry } : null;
  }, [moduleSlug, path, unitSlug]);

  const liveUnitId = resolved?.unit.id ?? null;

  useEffect(() => {
    if (!liveUnitId || !isApiBaseConfigured() || !getAccessToken()) return;
    let active = true;
    apiRequest<ApiUnit>(`/units/${liveUnitId}`)
      .then(next => {
        if (active) setUnit(next);
      })
      .catch(requestError => {
        if (active && requestError && typeof requestError === "object" && "message" in requestError) {
          setError(String(requestError.message));
        }
      });
    return () => {
      active = false;
    };
  }, [liveUnitId]);

  useEffect(() => {
    if (!unit || !path?.enrollmentId || typeof window === "undefined") return;
    const enrollmentId = path.enrollmentId;
    const unitVersionId = unit.unit_version_id;
    const unitId = unit.id;

    function persist() {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const percent = scrollable > 0 ? Math.round((window.scrollY / scrollable) * 100) : 0;
      if (lastPosition.current === percent) return;
      lastPosition.current = percent;
      void apiRequest(`/me/enrollments/${enrollmentId}/units/${unitId}/position`, {
        method: "PUT",
        body: JSON.stringify({ unit_version_id: unitVersionId, position: String(percent) }),
      }).catch(() => undefined);
    }

    const timer = window.setInterval(persist, 20_000);
    window.addEventListener("pagehide", persist);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [path?.enrollmentId, unit]);

  const nextHref = useMemo(() => {
    if (resolved && path) {
      const index = resolved.module.units.findIndex(item => item.slug === unitSlug);
      const next = resolved.module.units[index + 1];
      if (next && next.status !== "locked") return `/learn/${path.slug}/${resolved.module.slug}/${next.slug}`;
      return null;
    }
    return fallback?.next ?? null;
  }, [fallback?.next, path, resolved, unitSlug]);

  const previousHref = useMemo(() => {
    if (resolved && path) {
      const index = resolved.module.units.findIndex(item => item.slug === unitSlug);
      const previous = resolved.module.units[index - 1];
      if (previous) return `/learn/${path.slug}/${resolved.module.slug}/${previous.slug}`;
      return `/learn/${path.slug}/${resolved.module.slug}`;
    }
    return fallback?.previous;
  }, [fallback?.previous, path, resolved, unitSlug]);

  const complete = useCallback(async () => {
    setError("");
    if (!unit || !path?.enrollmentId) {
      if (nextHref) window.location.href = nextHref;
      else setCompletionNote("This is the last unit in the module. Your progress is saved.");
      return;
    }
    const checkAnswers = Object.entries(answers)
      .filter(([, values]) => values.length > 0)
      .map(([question_id, answer]) => ({ question_id, answer }));
    if (unit.check_questions.length > checkAnswers.length) {
      setError("Answer every check before completing this lesson.");
      return;
    }
    setBusy(true);
    try {
      const body = JSON.stringify({
        enrollment_id: path.enrollmentId,
        unit_version_id: unit.unit_version_id,
        reached_end: true,
        check_answers: checkAnswers,
      });
      const queued = !window.navigator.onLine;
      if (queued) {
        enqueue({
          label: `Complete ${unit.title}`,
          path: `/units/${unit.id}/complete`,
          method: "POST",
          body,
        });
      } else {
        try {
          await apiRequest(`/units/${unit.id}/complete`, { method: "POST", body });
        } catch (requestError) {
          if (!isNetworkError(requestError)) throw requestError;
          enqueue({
            label: `Complete ${unit.title}`,
            path: `/units/${unit.id}/complete`,
            method: "POST",
            body,
          });
        }
      }
      if (nextHref) window.location.href = nextHref;
      else {
        setCompletionNote(
          queued
            ? "Saved offline. This lesson will be marked complete when the connection returns."
            : "Lesson complete. This was the last unit in the module.",
        );
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Unable to mark this lesson complete.",
      );
    } finally {
      setBusy(false);
    }
  }, [answers, nextHref, path?.enrollmentId, unit]);

  const title = unit?.title ?? fallback?.title ?? "Lesson";
  const minutes = resolved?.unit.minutes ?? fallback?.minutes ?? 15;
  const kind = resolved?.unit.kind ?? fallback?.kind ?? "Lesson";
  const objectives = resolved?.unit.objectives ?? [];

  if (!fallback && !resolved && !unit) {
    return (
      <main className="lesson-page">
        <div className="lesson-header shell" aria-busy="true">
          <span className="ui-skeleton" style={{ width: 200, height: 12 }} />
          <span className="ui-skeleton" style={{ width: 420, height: 48, marginTop: 20, display: "block" }} />
          <span className="ui-skeleton" style={{ width: "100%", height: 260, marginTop: 32, display: "block" }} />
        </div>
      </main>
    );
  }

  return (
    <main className="lesson-page">
      <div className="lesson-header shell">
        <a className="back-link" href={`/learn/${trackSlug}${path && resolved ? `/${resolved.module.slug}` : ""}`}>
          <ArrowLeft /> {path && resolved ? resolved.module.title : "Back to path"}
        </a>
        <div className="lesson-header-meta">
          <span className="mono-label">
            {path?.code ?? "COHORT"} // {kind.toUpperCase()}
          </span>
          <span className="mono-label">{minutes} MIN READ</span>
        </div>
        <h1>{title}</h1>
        {objectives.length > 0 ? (
          <span className="objective-tags">
            {objectives.map(code => (
              <span className="objective-tag" key={code}>
                {code}
              </span>
            ))}
          </span>
        ) : null}
        <div className="lesson-progress">
          <span style={{ width: unit ? "66%" : "100%" }} />
        </div>
      </div>

      <div className="offline-banner shell">
        <span aria-hidden="true">↓</span>
        <strong>Saved for offline</strong>
        <span>This lesson is available when your connection drops.</span>
      </div>

      <article className="lesson-content">
        {unit ? (
          <>
            {unit.instructions ? <p className="lesson-instructions">{unit.instructions}</p> : null}
            {unit.blocks.map((block, index) => {
              if (block.type === "heading") return <h2 key={index}>{block.text}</h2>;
              if (block.type === "code")
                return (
                  <pre key={index}>
                    <code>{block.text}</code>
                  </pre>
                );
              if (block.type === "callout")
                return (
                  <div className="lesson-callout" key={index}>
                    <span className="mono-label">FIELD NOTE</span>
                    <p>{block.text}</p>
                  </div>
                );
              if (block.type === "image" && block.url)
                return (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={index} src={block.url} alt={block.alt ?? ""} className="lesson-image" />
                );
              if (block.type === "video" && block.url)
                return (
                  <LessonVideo
                    key={index}
                    url={block.url}
                    label={block.alt ?? "Lesson video"}
                    transcript={block.transcript}
                  />
                );
              if (block.type === "diagram" && block.url)
                return (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={index} src={block.url} alt={block.alt ?? "Diagram"} className="lesson-image" />
                );
              return <p key={index}>{block.text}</p>;
            })}

            {unit.type === "practice" ? <CodeWorkspace unitId={unit.id} /> : null}

            {unit.type === "lab" ? (
              <section className="lesson-lab-cta">
                <span className="mono-label">LAB ENVIRONMENT</span>
                <h2>Practise this in a real sandbox.</h2>
                <p>
                  A private terminal or SQL session runs in your browser. Complete the task, run the
                  checker, then come back to mark the unit complete.
                </p>
                <a
                  className="ui-button ui-button--primary"
                  href={`/labs/${unit.id}?track=${encodeURIComponent(trackSlug)}&module=${encodeURIComponent(
                    resolved?.module.slug ?? moduleSlug,
                  )}&enrollment=${encodeURIComponent(path?.enrollmentId ?? "")}`}
                >
                  Open lab <ArrowRight />
                </a>
              </section>
            ) : null}

            {unit.type === "project" ? (
              <section className="lesson-lab-cta">
                <span className="mono-label">PROJECT SUBMISSION</span>
                <h2>Build it, then get it reviewed.</h2>
                <p>
                  Submit a public repository, a deployed link and a write-up. A mentor marks the work
                  against the rubric and you can resubmit if changes are requested.
                </p>
                <a
                  className="ui-button ui-button--primary"
                  href={`/projects/${unit.id}?enrollment=${encodeURIComponent(path?.enrollmentId ?? "")}`}
                >
                  Open project <ArrowRight />
                </a>
              </section>
            ) : null}

            {unit.check_questions.map(question => (
              <section className="lesson-check" key={question.id}>
                <span className="mono-label">CHECK YOUR UNDERSTANDING</span>
                <h2>{question.prompt}</h2>
                <div className="check-options">
                  {question.options.map(option => {
                    const selected = answers[question.id]?.includes(option) ?? false;
                    return (
                      <label key={option} className={selected ? "is-selected" : ""}>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={event => {
                            setAnswers(current => {
                              const existing = current[question.id] ?? [];
                              const next = event.target.checked
                                ? [...existing, option]
                                : existing.filter(value => value !== option);
                              return { ...current, [question.id]: next };
                            });
                          }}
                        />
                        {option}
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        ) : (
          fallback?.body
        )}

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {completionNote ? (
          <p className="check-feedback is-correct" role="status">
            {completionNote}
          </p>
        ) : null}

        <div className="lesson-actions">
          <a className="ui-button ui-button--secondary" href={previousHref ?? "#"} aria-disabled={!previousHref}>
            <ArrowLeft /> Previous
          </a>
          <button className="ui-button ui-button--primary" type="button" onClick={() => void complete()} disabled={busy}>
            {busy ? "Saving…" : unit && nextHref ? <>Mark complete &amp; continue <ArrowRight /></> : <>Finish lesson <Check /></>}
          </button>
        </div>
      </article>
    </main>
  );
}

function LessonVideo({
  url,
  label,
  transcript,
}: {
  url: string;
  label: string;
  transcript?: string;
}) {
  const { dataSaver } = usePreferences();
  const [loaded, setLoaded] = useState(false);
  const estimate = videoEstimate(8);

  return (
    <figure className="lesson-video">
      {loaded ? (
        <video controls autoPlay preload="none" src={url} aria-label={label} />
      ) : (
        <div className="lesson-video-gate">
          <span className="mono-label">VIDEO</span>
          <strong>{label}</strong>
          <p>
            {estimate.label} {estimate.note}
            {dataSaver ? " Data saver is on, so nothing loads until you tap play." : ""}
          </p>
          <button type="button" className="ui-button ui-button--secondary" onClick={() => setLoaded(true)}>
            Load video
          </button>
        </div>
      )}
      {transcript ? (
        <figcaption>
          <span className="mono-label">TRANSCRIPT</span>
          <p>{transcript}</p>
        </figcaption>
      ) : null}
    </figure>
  );
}
