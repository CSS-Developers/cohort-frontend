"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, examApi, type ExamReadiness, type ExamSummary, type OfficialResult } from "../lib/api";
import {
  demoOfficialResults,
  demoReadiness,
  demoReportOfficialResult,
  demoTargetExams,
  describeRequirement,
  domainFloor,
  gatePercent,
  masteryTone,
  resultStatusLabel,
  resultStatusTone,
  shortDate,
} from "../lib/readiness";
import { ArrowRight, Check, CircleDot, Clock, FileCheck } from "./Icons";
import Kobi from "./Kobi";
import { KobiCallout } from "./KobiProvider";

type Target = { code: string; label: string };

function targetsFrom(exams: ExamSummary[]): Target[] {
  const certs = exams.filter(exam => exam.kind === "certification");
  const source = certs.length > 0 ? certs : exams;
  return source.map(exam => ({ code: exam.exam_code, label: exam.exam_code }));
}

export default function ReadinessPanel() {
  const { mode } = useAuth();
  const live = mode === "live";

  const [targets, setTargets] = useState<Target[]>(() => demoTargetExams);
  const [selected, setSelected] = useState<string>("SE-CERT-01");
  const [readiness, setReadiness] = useState<ExamReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [results, setResults] = useState<OfficialResult[]>([]);

  const [passed, setPassed] = useState<"pass" | "fail">("pass");
  const [score, setScore] = useState("");
  const [evidence, setEvidence] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [formNotice, setFormNotice] = useState("");

  /* ---------------------------------------------------------- exam targets */
  useEffect(() => {
    if (!live) {
      setTargets(demoTargetExams);
      return;
    }
    let active = true;
    examApi
      .list()
      .then(page => {
        if (!active) return;
        const next = targetsFrom(page.results);
        if (next.length === 0) return;
        setTargets(next);
        setSelected(previous =>
          next.some(target => target.code === previous) ? previous : next[0].code,
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [live]);

  /* -------------------------------------------------------------- readiness */
  useEffect(() => {
    if (!live) {
      setReadiness(demoReadiness[selected] ?? demoReadiness["SE-CERT-01"]);
      setResults(demoOfficialResults);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setLoadError("");
    Promise.all([examApi.readiness(selected), examApi.officialResults().catch(() => null)])
      .then(([state, page]) => {
        if (!active) return;
        setReadiness(state);
        if (page) setResults(page.results);
      })
      .catch(requestError => {
        if (!active) return;
        setReadiness(null);
        setLoadError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load your readiness summary.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [live, selected]);

  const sortedDomains = useMemo(() => {
    if (!readiness) return [];
    return Object.entries(readiness.domain_mastery).sort((a, b) => a[1].percent - b[1].percent);
  }, [readiness]);

  const floor = readiness ? domainFloor(readiness) : 75;
  const gate = readiness ? gatePercent(readiness) : 0;
  const ready = readiness?.gate_status === "ready";
  const targetLabel = targets.find(target => target.code === selected)?.label ?? selected;

  const submitResult = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      setFormError("");
      setFormNotice("");

      if (!evidence) {
        setFormError("Attach the official score report or certificate.");
        return;
      }
      if (score.trim() && (Number.isNaN(Number(score)) || Number(score) < 0 || Number(score) > 100)) {
        setFormError("The score must be a number between 0 and 100.");
        return;
      }
      if (evidence.size > 8 * 1024 * 1024) {
        setFormError("That file is larger than 8 MB. Compress it or upload a screenshot.");
        return;
      }

      setBusy(true);
      try {
        if (!live) {
          const created = demoReportOfficialResult({
            examCode: selected,
            passed: passed === "pass",
            score: score.trim(),
          });
          setResults(previous => [created, ...previous]);
          setFormNotice("Reported. An admin verifies it against your uploaded report.");
          setScore("");
          setEvidence(null);
          return;
        }
        const created = await examApi.reportOfficialResult({
          examCode: selected,
          passed: passed === "pass",
          score: score.trim() || undefined,
          evidence,
        });
        setResults(previous => [created, ...previous]);
        setFormNotice("Reported. An admin verifies it against your uploaded report.");
        setScore("");
        setEvidence(null);
      } catch (requestError) {
        setFormError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to report the result. Your file is still selected.",
        );
      } finally {
        setBusy(false);
      }
    },
    [evidence, live, passed, score, selected],
  );

  return (
    <main className="readiness-page shell">
      <div className="readiness-heading">
        <div>
          <span className="mono-label">CERTIFICATION // READINESS</span>
          <h1>
            Make readiness
            <br />
            <span>visible.</span>
          </h1>
          <p>
            The gate is computed from approved projects and mock exam history. Nothing here is
            ticked by hand.
          </p>
        </div>
        <Kobi pose="focused" size={116} decorative className="readiness-kobi" />
        <div className="readiness-score">
          <span className="mono-label">{ready ? "GATE OPEN" : "GATE LOCKED"}</span>
          <strong>
            {gate}
            <span>%</span>
          </strong>
          <small>
            {readiness
              ? `${readiness.requirements.filter(item => item.met).length} of ${readiness.requirements.length} conditions met`
              : "Waiting for data"}
          </small>
        </div>
      </div>

      <KobiCallout
        event="focus"
        message={
          ready
            ? "The gate is open. Read each condition once more before you book."
            : "Steady pace. Close the open conditions one at a time."
        }
      />

      {!live ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The assessment service is not connected. These numbers are a sample so you can see how
            the gate and result reporting work.
          </span>
        </div>
      ) : null}

      {targets.length > 1 ? (
        <div className="readiness-targets" role="tablist" aria-label="Exam readiness">
          {targets.map(target => (
            <button
              key={target.code}
              type="button"
              role="tab"
              aria-selected={target.code === selected}
              className={`readiness-target ${target.code === selected ? "is-active" : ""}`}
              onClick={() => setSelected(target.code)}
            >
              {target.label}
            </button>
          ))}
        </div>
      ) : null}

      {loadError ? (
        <p className="path-source path-source--warn" role="alert">
          {loadError} Refresh to try again.
        </p>
      ) : null}

      {loading ? (
        <div className="readiness-loading" aria-busy="true">
          <span className="ui-skeleton" style={{ height: 150, width: "100%" }} />
          <span className="ui-skeleton" style={{ height: 210, width: "100%" }} />
        </div>
      ) : null}

      {!loading && readiness ? (
        <>
          <section className={`readiness-gate ${ready ? "is-ready" : ""}`}>
            <div className="readiness-gate-head">
              <div>
                <span className="mono-label">EXAM // {targetLabel}</span>
                <h2>{ready ? "You can book the official exam." : "Not ready to book yet."}</h2>
              </div>
              <span className={`project-status ${ready ? "is-approved" : "is-review"}`}>
                {ready ? <Check /> : <CircleDot />}
                {ready ? "Ready" : "Locked"}
              </span>
            </div>
            <div className="gate-list">
              {readiness.requirements.map(requirement => {
                const view = describeRequirement(requirement);
                return (
                  <div className={`gate-row ${view.met ? "" : "is-pending"}`} key={requirement.key}>
                    <span className="gate-icon">{view.met ? <Check /> : <CircleDot />}</span>
                    <div>
                      <strong>{view.title}</strong>
                      <small>{view.detail}</small>
                    </div>
                    <span className={`mono-label`}>{view.met ? "MET" : "OPEN"}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="readiness-grid">
            <section className="readiness-panel">
              <div className="panel-heading">
                <div>
                  <span className="mono-label">DOMAIN MASTERY</span>
                  <h2>Rolling average by skill area</h2>
                </div>
                <span className="mono-label">FLOOR // {floor}%</span>
              </div>

              {sortedDomains.length === 0 ? (
                <p className="panel-muted">
                  Sit a mock exam and each domain shows up here with a rolling average of your last 30
                  questions.
                </p>
              ) : (
                <div className="domain-list">
                  {sortedDomains.map(([name, value]) => (
                    <div className="domain-row" key={name}>
                      <div className="domain-label">
                        <strong>{name}</strong>
                        <span>
                          {value.percent >= floor
                            ? "At floor"
                            : value.percent >= floor - 20
                              ? "Building"
                              : "Start here"}{" "}
                          · {value.questions} questions
                        </span>
                      </div>
                      <div className="domain-bar">
                        <span
                          className={`domain-bar-fill ${masteryTone(value.percent, floor)}`}
                          style={{ width: `${Math.min(100, Math.max(2, value.percent))}%` }}
                        />
                      </div>
                      <strong className="domain-score">{Math.round(value.percent)}%</strong>
                    </div>
                  ))}
                </div>
              )}

              {readiness.practise_next.length > 0 ? (
                <div className="practise-next">
                  <span className="mono-label">WHAT TO PRACTISE NEXT</span>
                  <ol>
                    {readiness.practise_next.map(item => (
                      <li key={item.objective}>
                        <span className="objective-tag">{item.objective}</span>
                        <strong>{Math.round(item.percent)}%</strong>
                        <small>{item.questions} questions seen</small>
                      </li>
                    ))}
                  </ol>
                  <a className="ui-button ui-button--secondary" href="/exams">
                    Sit a mock exam <ArrowRight />
                  </a>
                </div>
              ) : null}
            </section>

            <section className="readiness-panel">
              <div className="panel-heading">
                <div>
                  <span className="mono-label">MOCK EXAMS</span>
                  <h2>Recent attempts</h2>
                </div>
                <a href="/exams">
                  All exams <ArrowRight />
                </a>
              </div>

              {readiness.mock_history.length === 0 ? (
                <p className="panel-muted">No completed mock exams yet.</p>
              ) : (
                <div className="mock-history">
                  {readiness.mock_history.map(mock => (
                    <a
                      className="mock-row"
                      href={`/exams/${mock.attempt_id}`}
                      key={`${mock.attempt_id}-${mock.submitted_at}`}
                    >
                      <span>{shortDate(mock.submitted_at)}</span>
                      <strong>{Math.round(mock.score)}%</strong>
                      <small>{mock.score >= floor ? "At or above floor" : "Below floor"}</small>
                    </a>
                  ))}
                </div>
              )}

              <div className="readiness-gate-note">
                <Clock />
                <p>
                  Two passing mocks must be at least seven days apart. The latest mock also has to
                  clear the domain floor.
                </p>
              </div>
            </section>
          </div>

          <section className="official-results">
            <div className="panel-heading">
              <div>
                <span className="mono-label">OFFICIAL RESULTS</span>
                <h2>Tell us how the real exam went</h2>
              </div>
              <span className="mono-label">{results.length} REPORTED</span>
            </div>

            <p className="official-intro">
              After you sit the official exam, report pass or fail and upload the score report or
              certificate. An admin verifies it, and the result feeds our calibration report.
            </p>

            <div className="official-grid">
              <form className="official-form" onSubmit={submitResult}>
                <label>
                  Exam
                  <select value={selected} onChange={event => setSelected(event.target.value)}>
                    {targets.map(target => (
                      <option key={target.code} value={target.code}>
                        {target.label}
                      </option>
                    ))}
                  </select>
                </label>

                <fieldset className="official-outcome">
                  <legend>Outcome</legend>
                  <label className={passed === "pass" ? "is-selected" : ""}>
                    <input
                      type="radio"
                      name="outcome"
                      value="pass"
                      checked={passed === "pass"}
                      onChange={() => setPassed("pass")}
                    />
                    Passed
                  </label>
                  <label className={passed === "fail" ? "is-selected" : ""}>
                    <input
                      type="radio"
                      name="outcome"
                      value="fail"
                      checked={passed === "fail"}
                      onChange={() => setPassed("fail")}
                    />
                    Did not pass
                  </label>
                </fieldset>

                <label>
                  Score (optional)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={score}
                    onChange={event => setScore(event.target.value)}
                    placeholder="e.g. 87"
                  />
                </label>

                <label>
                  Score report or certificate
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={event => setEvidence(event.target.files?.[0] ?? null)}
                  />
                </label>
                <p className="field-hint">
                  PDF or image, up to 8 MB. The file is only visible to the verification team.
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

                <button type="submit" className="ui-button ui-button--primary" disabled={busy}>
                  {busy ? "Uploading…" : "Report result"} <ArrowRight />
                </button>
              </form>

              <div className="official-list">
                {results.length === 0 ? (
                  <p className="panel-muted">No official results reported yet.</p>
                ) : (
                  <ul>
                    {results.map(result => (
                      <li key={result.id}>
                        <div className="official-list-head">
                          <span className="mono-label">{result.exam_code}</span>
                          <span className={`project-status ${resultStatusTone(result.status)}`}>
                            {resultStatusLabel(result.status)}
                          </span>
                        </div>
                        <strong>
                          {result.passed ? (
                            <>
                              <Check /> Passed
                            </>
                          ) : (
                            <>
                              <CircleDot /> Did not pass
                            </>
                          )}
                          {result.score !== null && result.score !== "" ? ` · ${result.score}` : ""}
                        </strong>
                        <small>
                          Reported {shortDate(result.created_at)}
                          {result.reason ? ` · ${result.reason}` : ""}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="official-note">
                  <FileCheck />
                  <p>
                    Verification usually takes two working days. A rejected report tells you what was
                    missing, and you can upload again.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
