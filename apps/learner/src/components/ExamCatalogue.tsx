"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { Dialog } from "../../../../packages/ui/src/interactive";
import { ApiError, examApi, type ExamSummary, type IdentityCheck } from "../lib/api";
import {
  demoExams,
  examKindLabel,
  examKindTone,
  formatDuration,
  lastAttempt,
  passMarkOf,
  rememberAttempt,
} from "../lib/assessment";
import {
  identityStatus,
  proctoringPreflight,
  type CameraState,
} from "../lib/proctoring";
import { AlertTriangle, ArrowRight, Check, CircleDot, Clock, Lock } from "./Icons";
import Kobi from "./Kobi";
import { KobiCallout } from "./KobiProvider";

type StartStep = "rules" | "identity" | "review" | "blocked";

const rules = [
  "The timer runs on the server. Closing the browser does not pause it.",
  "Every answer saves as you go, so you can resume on another device.",
  "Flag questions to revisit before you submit; flags do not affect scoring.",
  "At time-up the server submits whatever is saved.",
  "Correct answers are only revealed when the exam allows it.",
];

function IdentityUpload({
  onSubmitted,
  onCancel,
}: {
  onSubmitted: (check: IdentityCheck) => void;
  onCancel: () => void;
}) {
  const [idPhoto, setIdPhoto] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!idPhoto || !selfie) {
      setError("Add both a photo of your ID and a selfie.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const check = await examApi.submitIdentityCheck(idPhoto, selfie);
      onSubmitted(check);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to submit your ID check.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="identity-upload">
      <p>
        Certification exams are proctored. Upload a photo of your student or national ID and a
        selfie. An admin reviews it before your result is released.
      </p>
      <label>
        Photo of your ID
        <input
          type="file"
          accept="image/*"
          onChange={event => setIdPhoto(event.target.files?.[0] ?? null)}
        />
      </label>
      <label>
        Selfie
        <input
          type="file"
          accept="image/*"
          capture="user"
          onChange={event => setSelfie(event.target.files?.[0] ?? null)}
        />
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="exam-dialog-actions">
        <button type="button" className="ui-button ui-button--secondary" onClick={onCancel}>
          Not now
        </button>
        <button type="button" className="ui-button ui-button--primary" onClick={() => void submit()} disabled={busy}>
          {busy ? "Uploading…" : "Submit ID check"}
        </button>
      </div>
    </div>
  );
}

export default function ExamCatalogue() {
  const { mode } = useAuth();
  const router = useRouter();
  const live = mode === "live";
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(live);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<ExamSummary | null>(null);
  const [step, setStep] = useState<StartStep>("rules");
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [identity, setIdentity] = useState<IdentityCheck | null>(null);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityUnavailable, setIdentityUnavailable] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [camera, setCamera] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    if (!live) {
      setExams(demoExams);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    examApi
      .list()
      .then(page => {
        if (active) setExams(page.results);
      })
      .catch(error => {
        if (!active) return;
        setLoadError(error instanceof ApiError ? error.message : "Unable to load exams.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [live]);

  const grouped = useMemo(() => {
    const order: Array<ExamSummary["kind"]> = ["certification", "mock", "quiz"];
    return order
      .map(kind => ({ kind, items: exams.filter(exam => exam.kind === kind) }))
      .filter(group => group.items.length > 0);
  }, [exams]);

  const verification = useMemo(
    () => identityStatus(identity, { unavailable: identityUnavailable }),
    [identity, identityUnavailable],
  );

  const preflight = useMemo(
    () =>
      proctoringPreflight({
        identity: verification,
        fullscreen,
        camera,
        rulesAccepted: agreed,
        proctored: live && Boolean(selected?.proctored),
      }),
    [agreed, camera, fullscreen, live, selected?.proctored, verification],
  );

  useEffect(() => {
    if (!live || !selected) return;
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [live, selected]);

  async function enterFullscreen() {
    setStartError("");
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      setStartError("This browser refused full screen. Use a normal desktop window, not an embedded frame.");
    }
  }

  async function checkCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("unsupported");
      setCameraError("This browser has no camera API. The sitting is still sent for review.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.getTracks().forEach(track => track.stop());
      setCamera("granted");
    } catch (error) {
      setCamera("denied");
      setCameraError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera blocked. Allow camera access in the address bar, then try again."
          : "No camera found. Connect a camera and try again.",
      );
    }
  }

  async function openExam(exam: ExamSummary) {
    setSelected(exam);
    setAgreed(false);
    setStartError("");
    setCameraError("");
    setCamera(live ? "idle" : "unsupported");
    setFullscreen(Boolean(document.fullscreenElement));
    setIdentityUnavailable(false);
    setStep("rules");
    if (!live || !exam.proctored) return;
    setIdentityLoading(true);
    try {
      const check = await examApi.identityCheck();
      setIdentity(check);
      setStep(
        check.status === "approved"
          ? "rules"
          : check.status === "rejected"
            ? "identity"
            : "review",
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setIdentity(null);
        setStep("identity");
      } else {
        setIdentity(null);
        setIdentityUnavailable(true);
        setStep("rules");
      }
    } finally {
      setIdentityLoading(false);
    }
  }

  function closeDialog() {
    if (starting) return;
    setSelected(null);
    setStartError("");
  }

  async function refreshIdentity() {
    setIdentityLoading(true);
    try {
      const check = await examApi.identityCheck();
      setIdentity(check);
      setIdentityUnavailable(false);
      if (check.status === "approved") setStep("rules");
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setIdentity(null);
        setIdentityUnavailable(false);
      } else {
        setIdentityUnavailable(true);
      }
    } finally {
      setIdentityLoading(false);
    }
  }

  async function begin() {
    if (!selected) return;
    if (!agreed) {
      setStartError("Confirm you have read the exam rules before starting.");
      return;
    }
    if (live && selected.proctored && !preflight.ready) {
      setStartError(`Finish these first: ${preflight.blockers.join(", ")}.`);
      return;
    }
    setStartError("");
    if (!live) {
      router.push("/exams/demo");
      return;
    }
    setStarting(true);
    try {
      const attempt = await examApi.start(selected.id);
      rememberAttempt(selected.id, attempt.id);
      router.push(`/exams/${attempt.id}`);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Unable to start this exam.";
      setStartError(message);
      if (error instanceof ApiError && (error.code === "ATTEMPTS_EXHAUSTED" || error.code === "ATTEMPT_COOLDOWN")) {
        setStep("blocked");
      }
    } finally {
      setStarting(false);
    }
  }

  return (
    <main className="exams-page shell">
      <div className="learning-title exams-title">
        <div>
          <span className="mono-label">ASSESSMENTS // EXAM ENGINE</span>
          <h1>
            Prove what
            <br />
            <span>you know.</span>
          </h1>
          <p>
            Quizzes check a module. Mocks mirror the official exam. Certification exams run
            proctored and feed your readiness gate.
          </p>
        </div>
        <div className="exam-summary-tile">
          <span className="mono-label">AVAILABLE NOW</span>
          <strong>{exams.length}</strong>
          <small>{live ? "from your enrolled tracks" : "preview catalogue"}</small>
        </div>
        <Kobi pose="focused" size={104} decorative className="exams-kobi" />
      </div>

      <KobiCallout
        event="focus"
        message="Read the question twice. Answer once. Once the timer starts, there are no hints from me."
      />

      {!live ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The exam API is not connected, so this is a local sample. Answers grade instantly and
            nothing is submitted.
          </span>
        </div>
      ) : null}

      {loadError ? (
        <p className="path-source path-source--warn" role="alert">
          {loadError} Refresh to try again.
        </p>
      ) : null}

      {loading ? (
        <div className="exam-grid" aria-busy="true">
          {[0, 1, 2].map(index => (
            <span className="ui-skeleton exam-skeleton" key={index} />
          ))}
        </div>
      ) : null}

      {!loading && exams.length === 0 && !loadError ? (
        <section className="exam-empty">
          <span className="mono-label">NO EXAMS YET</span>
          <h2>Your track has no published assessments.</h2>
          <p>Once an exam blueprint is published for your track it appears here.</p>
          <a className="ui-button ui-button--secondary" href="/dashboard">
            Back to dashboard
          </a>
        </section>
      ) : null}

      {grouped.map(group => (
        <section className="exam-group" key={group.kind}>
          <div className="exam-group-heading">
            <h2>{examKindLabel(group.kind)}s</h2>
            <span className="mono-label">{group.items.length} AVAILABLE</span>
          </div>
          <div className="exam-grid">
            {group.items.map(exam => {
              const resume = lastAttempt(exam.id);
              const proctored = exam.proctored;
              return (
                <article className={`exam-card ${examKindTone(exam.kind)}`} key={exam.id}>
                  <div className="exam-card-top">
                    <span className="exam-code">{exam.exam_code}</span>
                    {proctored ? (
                      <span className="ui-badge ui-badge--warning">Proctored</span>
                    ) : (
                      <span className="ui-badge">{examKindLabel(exam.kind)}</span>
                    )}
                  </div>
                  <h3>{examKindLabel(exam.kind)}</h3>
                  <dl className="exam-meta">
                    <div>
                      <dt>Questions</dt>
                      <dd>{exam.length}</dd>
                    </div>
                    <div>
                      <dt>Time</dt>
                      <dd>{formatDuration(exam.time_limit)}</dd>
                    </div>
                    <div>
                      <dt>Pass mark</dt>
                      <dd>{passMarkOf(exam.pass_mark)}%</dd>
                    </div>
                    <div>
                      <dt>Attempts</dt>
                      <dd>{exam.max_attempts}</dd>
                    </div>
                  </dl>
                  <ul className="exam-perks">
                    <li>
                      <Clock /> Timer runs server-side
                    </li>
                    <li>
                      {exam.allow_flagging ? <Check /> : <Lock />}
                      {exam.allow_flagging ? "Flag and revisit" : "Linear, no flagging"}
                    </li>
                    <li>
                      {exam.cooldown_hours > 0 ? <CircleDot /> : <Check />}
                      {exam.cooldown_hours > 0 ? `${exam.cooldown_hours}h cooldown` : "No cooldown"}
                    </li>
                  </ul>
                  <div className="exam-card-actions">
                    {resume ? (
                      <a className="ui-button ui-button--secondary" href={`/exams/${resume}`}>
                        Resume attempt <ArrowRight />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="ui-button ui-button--primary"
                      onClick={() => void openExam(exam)}
                    >
                      {resume ? "New attempt" : "Start exam"} <ArrowRight />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      <Dialog
        open={Boolean(selected)}
        title={
          step === "identity"
            ? verification.state === "rejected"
              ? "Your ID check was rejected"
              : "Verify your identity"
            : step === "review"
              ? "Identity check in review"
              : step === "blocked"
                ? "Not available yet"
                : selected
                  ? `Before you start ${selected.exam_code}`
                  : ""
        }
        onClose={closeDialog}
      >
        {selected ? (
          <div className="exam-dialog">
            {step === "rules" ? (
              <>
                {selected.proctored ? (
                  <ul className="exam-preflight" aria-label="Proctoring checks">
                    {preflight.steps.map(stepItem => (
                      <li key={stepItem.key} className={`is-${stepItem.state}`}>
                        <span className="exam-preflight-mark">
                          {stepItem.state === "met" ? (
                            <Check />
                          ) : stepItem.state === "blocked" ? (
                            <AlertTriangle />
                          ) : (
                            <CircleDot />
                          )}
                        </span>
                        <div>
                          <strong>{stepItem.label}</strong>
                          <small>{stepItem.detail}</small>
                          {stepItem.key === "identity" && verification.canSubmit ? (
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => setStep("identity")}
                            >
                              Upload an ID check
                            </button>
                          ) : null}
                          {stepItem.key === "identity" && verification.state === "unavailable" ? (
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => void refreshIdentity()}
                              disabled={identityLoading}
                            >
                              {identityLoading ? "Checking…" : "Check again"}
                            </button>
                          ) : null}
                          {stepItem.key === "fullscreen" && stepItem.state !== "met" ? (
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => void enterFullscreen()}
                            >
                              Enter full screen
                            </button>
                          ) : null}
                          {stepItem.key === "camera" && stepItem.state === "required" ? (
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => void checkCamera()}
                            >
                              Allow camera
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ul className="exam-rules">
                    {rules.map(rule => (
                      <li key={rule}>
                        <Check /> {rule}
                      </li>
                    ))}
                  </ul>
                )}
                {!live && selected.proctored ? (
                  <p className="exam-preview-proctor">
                    <Lock /> Preview: a live certification sitting checks your ID, keeps you in full
                    screen, takes a webcam snapshot every minute and logs tab switches. The sample
                    attempt shows the flag monitor.
                  </p>
                ) : null}
                {cameraError ? (
                  <p className="form-error" role="alert">
                    {cameraError}
                  </p>
                ) : null}
                <label className="checkbox-label exam-agree">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={event => setAgreed(event.target.checked)}
                  />
                  I understand the rules and that the timer cannot be paused.
                </label>
                {startError ? (
                  <p className="form-error" role="alert">
                    {startError}
                  </p>
                ) : null}
                <div className="exam-dialog-actions">
                  <button type="button" className="ui-button ui-button--secondary" onClick={closeDialog}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="ui-button ui-button--primary"
                    onClick={() => void begin()}
                    disabled={starting || !preflight.ready}
                  >
                    {starting ? "Starting…" : "Start the timer"} <ArrowRight />
                  </button>
                </div>
              </>
            ) : null}

            {step === "identity" ? (
              <>
                {verification.state === "rejected" ? (
                  <p className="exam-identity-rejected" role="alert">
                    <AlertTriangle /> {verification.detail}
                  </p>
                ) : null}
                <IdentityUpload
                  onSubmitted={check => {
                    setIdentity(check);
                    setIdentityUnavailable(false);
                    setStep(check.status === "approved" ? "rules" : "review");
                  }}
                  onCancel={closeDialog}
                />
              </>
            ) : null}

            {step === "review" ? (
              <>
                <p className={`exam-identity-state ${verification.tone}`}>
                  <strong>{verification.label}.</strong> {verification.detail}
                </p>
                <p className="panel-muted">
                  Practice mocks are not proctored, so you can sit one now. The certification
                  attempt unlocks as soon as a reviewer approves the check.
                </p>
                <div className="exam-dialog-actions">
                  <button type="button" className="ui-button ui-button--secondary" onClick={closeDialog}>
                    Close
                  </button>
                  <button
                    type="button"
                    className="ui-button ui-button--secondary"
                    onClick={() => void refreshIdentity()}
                    disabled={identityLoading}
                  >
                    {identityLoading ? "Checking…" : "Check again"}
                  </button>
                  {verification.canSubmit ? (
                    <button
                      type="button"
                      className="ui-button ui-button--primary"
                      onClick={() => setStep("identity")}
                    >
                      Upload a new check
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}

            {step === "blocked" ? (
              <>
                <p role="alert">{startError || "This exam is not available right now."}</p>
                <div className="exam-dialog-actions">
                  <button type="button" className="ui-button ui-button--primary" onClick={closeDialog}>
                    Understood
                  </button>
                </div>
              </>
            ) : null}

            {identityLoading ? <p className="panel-muted">Checking your identity status…</p> : null}
          </div>
        ) : null}
      </Dialog>
    </main>
  );
}
