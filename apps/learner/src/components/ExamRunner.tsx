"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { Dialog } from "../../../../packages/ui/src/interactive";
import { ApiError, examApi, type AttemptItem, type AttemptResult, type ExamAttemptDetail } from "../lib/api";
import { demoAttempt, demoItems, formatClock, gradeDemoAttempt } from "../lib/assessment";
import { ArrowLeft, ArrowRight, Check, CircleDot, Clock, Lock } from "./Icons";

type Response = Record<string, unknown> | null;
type SaveState = "idle" | "saving" | "saved" | "error";

const codeLanguages = ["python", "javascript", "sql", "bash", "cpp"];

function submitKey(attemptId: string): string {
  const storageKey = `cohort_submit_key_${attemptId}`;
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const next =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.sessionStorage.setItem(storageKey, next);
    return next;
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

function describeResponse(value: unknown): string {
  if (value === null || value === undefined) return "No answer";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.selected)) return record.selected.join(", ");
    if (typeof record.selected === "string") return record.selected;
    if (Array.isArray(record.order)) return record.order.join(" → ");
    if (typeof record.text === "string") return record.text;
    if (typeof record.code === "string") return record.code.split("\n")[0] || "Code submitted";
  }
  return String(value);
}

function scoreOf(score: string | number | null | undefined): number {
  const numeric = typeof score === "number" ? score : Number(score);
  return Number.isFinite(numeric) ? Math.round(numeric) : 0;
}

function ExamResultView({ result, examCode }: { result: AttemptResult; examCode: string }) {
  const domains = Object.entries(result.domain_scores ?? {});
  const score = scoreOf(result.score);
  return (
    <main className="exam-result shell">
      <div className="exam-result-head">
        <span className="mono-label">ASSESSMENT // RESULT</span>
        <h1>
          {result.released ? (
            result.passed ? (
              <>
                You passed.
                <br />
                <span>{examCode}</span>
              </>
            ) : (
              <>
                Not yet.
                <br />
                <span>{examCode}</span>
              </>
            )
          ) : (
            <>
              Result under
              <br />
              <span>review.</span>
            </>
          )}
        </h1>
        <p>
          {result.message ??
            (result.passed
              ? "Your score clears the pass mark. The next step is your readiness gate."
              : "Review the domain breakdown, practise the weakest objectives, and retake when eligible.")}
        </p>
      </div>

      {result.released && result.score !== null && result.score !== undefined ? (
        <div className="exam-result-grid">
          <section className="exam-score-card">
            <span className="mono-label">SCORE</span>
            <strong>
              {score}
              <span>%</span>
            </strong>
            <span className={`ui-badge ${result.passed ? "ui-badge--success" : "ui-badge--warning"}`}>
              {result.passed ? "Pass" : "Below pass mark"}
            </span>
            <small>
              {result.submitted_at
                ? `Submitted ${new Date(result.submitted_at).toLocaleString(undefined, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : "Submitted"}
            </small>
          </section>
          <section className="exam-domain-card">
            <div className="panel-heading">
              <div>
                <span className="mono-label">DOMAIN BREAKDOWN</span>
                <h2>Where the marks came from</h2>
              </div>
            </div>
            {domains.length === 0 ? (
              <p className="panel-muted">No domain detail was returned for this attempt.</p>
            ) : (
              <div className="domain-list">
                {domains.map(([name, value]) => (
                  <div className="domain-row" key={name}>
                    <div className="domain-label">
                      <strong>{name}</strong>
                      <span>{value.percent >= 75 ? "Ready" : value.percent >= 50 ? "Building" : "Start here"}</span>
                    </div>
                    <div className="domain-bar">
                      <span
                        className={`domain-bar-fill ${value.percent >= 75 ? "is-ready" : value.percent >= 50 ? "is-building" : "is-start"}`}
                        style={{ width: `${value.percent}%` }}
                      />
                    </div>
                    <strong className="domain-score">{Math.round(value.percent)}%</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {result.review && result.review.length > 0 ? (
        <section className="exam-review">
          <div className="panel-heading">
            <div>
              <span className="mono-label">ANSWER REVIEW</span>
              <h2>What you answered</h2>
            </div>
            <span className="mono-label">
              {result.review.filter(item => item.correct).length}/{result.review.length} CORRECT
            </span>
          </div>
          <ol className="exam-review-list">
            {result.review.map(item => (
              <li key={item.n} className={item.correct ? "is-correct" : "is-incorrect"}>
                <span className="exam-review-index">{String(item.n).padStart(2, "0")}</span>
                <div>
                  <strong>{item.stem}</strong>
                  <small>Your answer: {describeResponse(item.your_response)}</small>
                  {!item.correct ? <small>Correct answer: {describeResponse(item.correct_answer)}</small> : null}
                  {item.explanation ? <p>{item.explanation}</p> : null}
                </div>
                <span className="exam-review-mark">{item.correct ? <Check /> : <CircleDot />}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="exam-result-actions">
        <a className="ui-button ui-button--secondary" href="/exams">
          <ArrowLeft /> All exams
        </a>
        <a className="ui-button ui-button--primary" href="/readiness">
          Readiness dashboard <ArrowRight />
        </a>
      </div>
    </main>
  );
}

export default function ExamRunner({ attemptId }: { attemptId: string }) {
  const { mode, status } = useAuth();
  const router = useRouter();
  const demo = attemptId === "demo";
  const live = mode === "live" && !demo;

  const [attempt, setAttempt] = useState<ExamAttemptDetail["attempt"] | null>(demo ? demoAttempt : null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [items, setItems] = useState<Record<number, AttemptItem>>({});
  const [responses, setResponses] = useState<Record<number, Response>>({});
  const [flags, setFlags] = useState<Record<number, boolean>>({});
  const [current, setCurrent] = useState(1);
  const [remaining, setRemaining] = useState(demoAttempt.remaining_seconds);
  const [loading, setLoading] = useState(!demo);
  const [loadError, setLoadError] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const saveTimers = useRef<Record<number, number>>({});
  const proctorThrottle = useRef<Record<string, number>>({});
  const expiring = useRef(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  useEffect(() => {
    if (demo) return;
    setIdempotencyKey(submitKey(attemptId));
  }, [attemptId, demo]);

  useEffect(() => {
    if (status === "anonymous" && live) {
      router.replace(`/login?next=${encodeURIComponent(`/exams/${attemptId}`)}`);
    }
  }, [attemptId, live, router, status]);

  /* ------------------------------------------------------------ load attempt */
  useEffect(() => {
    if (demo || live) return;
    setLoading(false);
    setLoadError(
      "This attempt is stored on the server. Reconnect to the assessment service and reload.",
    );
  }, [demo, live]);

  useEffect(() => {
    if (demo || !live) return;
    let active = true;
    examApi
      .getAttempt(attemptId)
      .then(detail => {
        if (!active) return;
        setAttempt(detail.attempt);
        setRemaining(detail.attempt.remaining_seconds);
        if (detail.result) setResult(detail.result);
      })
      .catch(error => {
        if (active) setLoadError(error instanceof ApiError ? error.message : "Unable to load this attempt.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId, demo, live]);

  /* ----------------------------------------------------------- server timer */
  useEffect(() => {
    if (result) return;
    if (!attempt) return;
    const timer = window.setInterval(() => {
      setRemaining(value => Math.max(0, value - 1));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [attempt, result]);

  /* ------------------------------------------------------------ expire flow */
  const finishAfterExpiry = useCallback(async () => {
    if (demo) {
      setResult(gradeDemoAttempt(responses));
      return;
    }
    try {
      const detail = await examApi.getAttempt(attemptId);
      setAttempt(detail.attempt);
      if (detail.result) {
        setResult(detail.result);
        return;
      }
      const submitted = await examApi.submit(attemptId, idempotencyKey);
      setResult(submitted);
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : "Time is up. Reload to see your result.");
    }
  }, [attemptId, demo, idempotencyKey, responses]);

  useEffect(() => {
    if (remaining > 0 || result || !attempt) return;
    if (expiring.current) return;
    expiring.current = true;
    setRemaining(0);
    void finishAfterExpiry();
  }, [attempt, finishAfterExpiry, remaining, result]);

  /* --------------------------------------------------------------- load item */
  useEffect(() => {
    if (result || !attempt) return;
    if (items[current]) return;
    if (demo) {
      const item = demoItems.find(entry => entry.n === current);
      if (item) {
        setItems(entries => ({
          ...entries,
          [current]: {
            n: item.n,
            total: demoItems.length,
            type: item.type,
            scenario: item.scenario,
            stem: item.stem,
            options: item.options,
            response: null,
            flagged: false,
            remaining_seconds: demoAttempt.remaining_seconds,
          },
        }));
      }
      return;
    }
    if (!live) return;
    let active = true;
    examApi
      .getItem(attemptId, current)
      .then(item => {
        if (!active) return;
        setItems(entries => ({ ...entries, [item.n]: item }));
        setResponses(entries => ({
          ...entries,
          [item.n]: (item.response as Response) ?? null,
        }));
        setFlags(entries => ({ ...entries, [item.n]: item.flagged }));
      })
      .catch(error => {
        if (active) setSaveError(error instanceof ApiError ? error.message : "Unable to load this question.");
      });
    return () => {
      active = false;
    };
  }, [attempt, attemptId, current, demo, items, live, result]);

  /* ------------------------------------------------------- proctor events */
  useEffect(() => {
    if (!live || !attempt || attempt.kind !== "certification" || result) return;

    function record(type: string) {
      const now = Date.now();
      if (now - (proctorThrottle.current[type] ?? 0) < 4_000) return;
      proctorThrottle.current[type] = now;
      void examApi.proctorEvent(attemptId, type).catch(() => undefined);
    }

    function onVisibility() {
      if (document.visibilityState === "hidden") record("tab_switch");
    }
    function onFullscreen() {
      if (!document.fullscreenElement) record("fullscreen_exit");
    }
    function onCopy() {
      record("copy_paste");
    }
    function onContext(event: MouseEvent) {
      event.preventDefault();
      record("right_click");
    }

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onCopy);
    document.addEventListener("contextmenu", onContext);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onCopy);
      document.removeEventListener("contextmenu", onContext);
    };
  }, [attempt, attemptId, live, result]);

  /* ------------------------------------------------------------- save answer */
  const persist = useCallback(
    async (n: number, body: Record<string, unknown>) => {
      if (demo || !live) {
        setSaveState("saved");
        return;
      }
      setSaveState("saving");
      setSaveError("");
      try {
        const updated = await examApi.saveItem(attemptId, n, body);
        setFlags(entries => ({ ...entries, [n]: updated.flagged }));
        if (updated.response) {
          setResponses(entries => ({ ...entries, [n]: updated.response as Response }));
        }
        setAttempt(currentAttempt => {
          if (!currentAttempt) return currentAttempt;
          return {
            ...currentAttempt,
            navigator: currentAttempt.navigator.map(entry =>
              entry.n === n
                ? {
                    ...entry,
                    answered: Boolean(updated.response),
                    flagged: updated.flagged,
                  }
                : entry,
            ),
          };
        });
        setSaveState("saved");
      } catch (error) {
        setSaveState("error");
        setSaveError(error instanceof ApiError ? error.message : "That answer could not be saved.");
      }
    },
    [attemptId, demo, live],
  );

  function schedule(n: number, body: Record<string, unknown>, delay = 700) {
    if (saveTimers.current[n]) window.clearTimeout(saveTimers.current[n]);
    saveTimers.current[n] = window.setTimeout(() => {
      void persist(n, body);
    }, delay);
  }

  const answeredCount = useMemo(() => {
    if (!attempt) return 0;
    return attempt.navigator.filter(entry => entry.answered).length;
  }, [attempt]);

  function applyResponse(n: number, next: Response) {
    setResponses(entries => ({ ...entries, [n]: next }));
    setAttempt(currentAttempt => {
      if (!currentAttempt) return currentAttempt;
      return {
        ...currentAttempt,
        navigator: currentAttempt.navigator.map(entry =>
          entry.n === n ? { ...entry, answered: Boolean(next) } : entry,
        ),
      };
    });
  }

  function chooseSingle(n: number, id: string) {
    const next = { selected: id };
    applyResponse(n, next);
    void persist(n, { response: next });
  }

  function toggleMulti(n: number, id: string) {
    const existing = responses[n];
    const selected = Array.isArray(existing?.selected) ? (existing.selected as string[]) : [];
    const next = selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
    const response = { selected: next };
    applyResponse(n, response);
    void persist(n, { response });
  }

  function moveOrdering(n: number, index: number, direction: -1 | 1) {
    const item = items[n];
    if (!item) return;
    const existing = responses[n];
    const order = Array.isArray(existing?.order)
      ? (existing.order as string[])
      : item.options.map(option => option.id);
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = order.slice();
    [next[index], next[target]] = [next[target], next[index]];
    const response = { order: next };
    applyResponse(n, response);
    void persist(n, { response });
  }

  function updateText(n: number, text: string) {
    const response = { text };
    applyResponse(n, response);
    schedule(n, { response });
  }

  function updateCode(n: number, field: "language" | "code", value: string) {
    const existing = responses[n] ?? {};
    const response = {
      language: typeof existing.language === "string" ? existing.language : "python",
      code: typeof existing.code === "string" ? existing.code : "",
      [field]: value,
    };
    applyResponse(n, response);
    schedule(n, { response }, 1_200);
  }

  async function toggleFlag(n: number) {
    const next = !flags[n];
    setFlags(entries => ({ ...entries, [n]: next }));
    setAttempt(currentAttempt => {
      if (!currentAttempt) return currentAttempt;
      return {
        ...currentAttempt,
        navigator: currentAttempt.navigator.map(entry =>
          entry.n === n ? { ...entry, flagged: next } : entry,
        ),
      };
    });
    await persist(n, { flagged: next });
  }

  async function submit() {
    setSubmitError("");
    setSubmitting(true);
    try {
      if (demo) {
        setResult(gradeDemoAttempt(responses));
        setSubmitOpen(false);
        return;
      }
      const submitted = await examApi.submit(attemptId, idempotencyKey || submitKey(attemptId));
      setResult(submitted);
      setSubmitOpen(false);
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : "Unable to submit this attempt.");
    } finally {
      setSubmitting(false);
    }
  }

  /* ------------------------------------------------------------------- render */
  if (loading) {
    return (
      <main className="exam-runner shell" aria-busy="true">
        <span className="ui-skeleton" style={{ width: 220, height: 14 }} />
        <span className="ui-skeleton" style={{ width: "100%", height: 420, marginTop: 24, display: "block" }} />
      </main>
    );
  }

  if (loadError && !attempt) {
    return (
      <main className="exam-runner shell">
        <p className="form-error" role="alert">
          {loadError}
        </p>
        <a className="ui-button ui-button--secondary" href="/exams">
          <ArrowLeft /> Back to exams
        </a>
      </main>
    );
  }

  if (result) {
    return <ExamResultView result={result} examCode={attempt?.exam_code ?? "Exam"} />;
  }

  if (!attempt) return null;

  const item = items[current];
  const flaggedCount = attempt.navigator.filter(entry => entry.flagged).length;
  const remainingLabel = formatClock(remaining);
  const urgent = remaining <= 300;

  return (
    <main className="exam-runner">
      <header className="exam-runner-bar">
        <div className="exam-runner-id">
          <button type="button" className="text-button" onClick={() => router.push("/exams")}>
            <ArrowLeft /> Exit
          </button>
          <span className="mono-label">{attempt.exam_code}</span>
          <span className="ui-badge">{attempt.kind.toUpperCase()}</span>
        </div>
        <div className={`exam-timer ${urgent ? "is-urgent" : ""}`} role="timer" aria-live="off">
          <Clock />
          <strong>{remainingLabel}</strong>
          <span>remaining</span>
        </div>
        <div className="exam-runner-progress">
          <span className="mono-label">
            {answeredCount}/{attempt.total_items} ANSWERED · {flaggedCount} FLAGGED
          </span>
          <div className="progress-track">
            <span style={{ width: `${(answeredCount / Math.max(1, attempt.total_items)) * 100}%` }} />
          </div>
        </div>
      </header>

      {attempt.kind === "certification" && live ? (
        <div className="exam-proctor-banner">
          <Lock />
          <span>
            Proctored session. Stay in full screen; tab switches, copy, paste and right-click are
            logged.
          </span>
          <button
            type="button"
            className="text-button"
            onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
          >
            Enter full screen
          </button>
        </div>
      ) : null}

      <div className="exam-runner-body">
        <nav className="exam-navigator" aria-label="Question navigator">
          <span className="mono-label">QUESTIONS</span>
          <div className="exam-navigator-grid">
            {attempt.navigator.map(entry => (
              <button
                key={entry.n}
                type="button"
                className={`exam-nav-cell ${entry.answered ? "is-answered" : ""} ${entry.flagged ? "has-flag" : ""} ${entry.n === current ? "is-current" : ""}`}
                aria-current={entry.n === current ? "true" : undefined}
                aria-label={`Question ${entry.n}${entry.answered ? ", answered" : ", unanswered"}${entry.flagged ? ", flagged" : ""}`}
                onClick={() => setCurrent(entry.n)}
              >
                {entry.n}
              </button>
            ))}
          </div>
          <div className="exam-navigator-key">
            <span>
              <i className="is-answered" /> Answered
            </span>
            <span>
              <i className="has-flag" /> Flagged
            </span>
            <span>
              <i /> Not seen
            </span>
          </div>
          <button type="button" className="ui-button ui-button--primary exam-submit" onClick={() => setSubmitOpen(true)}>
            Submit exam <ArrowRight />
          </button>
        </nav>

        <section className="exam-question" aria-live="polite">
          {!item ? (
            <p className="panel-muted">Loading question {current}…</p>
          ) : (
            <>
              <div className="exam-question-head">
                <span className="mono-label">
                  QUESTION {String(item.n).padStart(2, "0")} / {String(item.total).padStart(2, "0")}
                </span>
                {attempt.allow_flagging ? (
                  <button
                    type="button"
                    className={`exam-flag ${flags[item.n] ? "is-on" : ""}`}
                    aria-pressed={Boolean(flags[item.n])}
                    onClick={() => void toggleFlag(item.n)}
                  >
                    {flags[item.n] ? "Flagged for review" : "Flag for review"}
                  </button>
                ) : null}
              </div>

              {item.scenario ? (
                <div className="exam-scenario">
                  <span className="mono-label">SCENARIO</span>
                  <p>{item.scenario}</p>
                </div>
              ) : null}

              <h2 className="exam-stem">{item.stem}</h2>

              {item.type === "single" ? (
                <div className="exam-options" role="radiogroup" aria-label="Answer options">
                  {item.options.map(option => {
                    const checked = responses[item.n]?.selected === option.id;
                    return (
                      <label key={option.id} className={checked ? "is-selected" : ""}>
                        <input
                          type="radio"
                          name={`q-${item.n}`}
                          checked={checked}
                          onChange={() => chooseSingle(item.n, option.id)}
                        />
                        <span>{option.text}</span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              {item.type === "multi" ? (
                <div className="exam-options" role="group" aria-label="Answer options">
                  {item.options.map(option => {
                    const selected = responses[item.n]?.selected;
                    const checked = Array.isArray(selected) && selected.includes(option.id);
                    return (
                      <label key={option.id} className={checked ? "is-selected" : ""}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMulti(item.n, option.id)}
                        />
                        <span>{option.text}</span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              {item.type === "ordering" ? (
                <ol className="exam-ordering">
                  {(
                    (Array.isArray(responses[item.n]?.order)
                      ? (responses[item.n]?.order as string[])
                      : item.options.map(option => option.id)) as string[]
                  ).map((id, index) => {
                    const option = item.options.find(entry => entry.id === id);
                    return (
                      <li key={id}>
                        <span className="exam-order-index">{index + 1}</span>
                        <span>{option?.text ?? id}</span>
                        <span className="exam-order-controls">
                          <button
                            type="button"
                            onClick={() => moveOrdering(item.n, index, -1)}
                            disabled={index === 0}
                            aria-label={`Move ${option?.text ?? id} up`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveOrdering(item.n, index, 1)}
                            disabled={index === item.options.length - 1}
                            aria-label={`Move ${option?.text ?? id} down`}
                          >
                            ↓
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : null}

              {item.type === "fill" ? (
                <label className="exam-fill">
                  <span className="mono-label">YOUR ANSWER</span>
                  <input
                    type="text"
                    value={typeof responses[item.n]?.text === "string" ? (responses[item.n]?.text as string) : ""}
                    onChange={event => updateText(item.n, event.target.value)}
                    placeholder="Type the exact answer"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
              ) : null}

              {item.type === "code" ? (
                <div className="exam-code">
                  <label>
                    <span className="mono-label">LANGUAGE</span>
                    <select
                      value={typeof responses[item.n]?.language === "string" ? (responses[item.n]?.language as string) : "python"}
                      onChange={event => updateCode(item.n, "language", event.target.value)}
                    >
                      {codeLanguages.map(language => (
                        <option key={language} value={language}>
                          {language.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <textarea
                    className="exam-code-input"
                    value={typeof responses[item.n]?.code === "string" ? (responses[item.n]?.code as string) : ""}
                    onChange={event => updateCode(item.n, "code", event.target.value)}
                    spellCheck={false}
                    rows={14}
                    aria-label="Code answer"
                  />
                </div>
              ) : null}

              {item.type === "performance" ? (
                <div className="exam-panel-note">
                  <span className="mono-label">PERFORMANCE TASK</span>
                  <p>
                    This item is graded from a live lab session. Open the lab, complete the task, and
                    return here before you submit.
                  </p>
                  <a className="ui-button ui-button--secondary" href="/labs">
                    Open labs <ArrowRight />
                  </a>
                </div>
              ) : null}

              {item.type === "scenario" ? (
                <div className="exam-panel-note">
                  <span className="mono-label">LINKED QUESTIONS</span>
                  <p>Answer the linked questions for this scenario one at a time.</p>
                </div>
              ) : null}

              <div className="exam-question-footer">
                <div className="exam-save-state" role="status">
                  {saveError ? (
                    <span className="exam-save-state--error">{saveError}</span>
                  ) : saveState === "saving" ? (
                    "Saving answer…"
                  ) : saveState === "error" ? (
                    "Answer not saved — retry"
                  ) : saveState === "saved" ? (
                    "Answer saved"
                  ) : (
                    "Answers save automatically"
                  )}
                </div>
                <div className="exam-question-nav">
                  <button
                    type="button"
                    className="ui-button ui-button--secondary"
                    onClick={() => setCurrent(value => Math.max(1, value - 1))}
                    disabled={current <= 1}
                  >
                    <ArrowLeft /> Previous
                  </button>
                  <button
                    type="button"
                    className="ui-button ui-button--primary"
                    onClick={() => setCurrent(value => Math.min(attempt.total_items, value + 1))}
                    disabled={current >= attempt.total_items}
                  >
                    Next <ArrowRight />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <Dialog
        open={submitOpen}
        title="Submit this attempt?"
        onClose={() => (submitting ? undefined : setSubmitOpen(false))}
      >
        <p>
          {attempt.total_items - answeredCount === 0
            ? "Every question has an answer."
            : `${attempt.total_items - answeredCount} question${attempt.total_items - answeredCount === 1 ? "" : "s"} still unanswered.`}
          {flaggedCount > 0 ? ` ${flaggedCount} flagged for review.` : ""}
        </p>
        <p className="panel-muted">
          {attempt.kind === "certification"
            ? "Certification results are released after proctoring review."
            : "Your score and domain breakdown appear immediately."}
        </p>
        {submitError ? (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        ) : null}
        <div className="exam-dialog-actions">
          <button
            type="button"
            className="ui-button ui-button--secondary"
            onClick={() => setSubmitOpen(false)}
            disabled={submitting}
          >
            Keep working
          </button>
          <button type="button" className="ui-button ui-button--primary" onClick={() => void submit()} disabled={submitting}>
            {submitting ? "Submitting…" : "Submit and finish"}
          </button>
        </div>
      </Dialog>
    </main>
  );
}
