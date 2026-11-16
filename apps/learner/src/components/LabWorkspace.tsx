"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { ApiError, apiRequest, labApi, type LabSessionState } from "../lib/api";
import { labEstimate } from "../lib/offline";
import {
  demoCheck,
  demoInstructions,
  demoLabs,
  inferLabType,
  initialTerminalState,
  runDemoCommand,
  terminalSocketUrl,
  type LabType,
  type TerminalState,
} from "../lib/labs";
import { kobiLine } from "../lib/kobi";
import { ArrowLeft, Check, CircleDot, Clock, Lock, RotateCcw, Terminal } from "./Icons";
import { useKobi, KobiHintButton } from "./KobiProvider";

type LabUnitPayload = {
  id: string;
  unit_version_id: string;
  title: string;
  type: string;
  instructions?: string;
  objective_codes?: string[];
  blocks?: Array<{ type: string; text?: string; language?: string }>;
};

type CheckOutcome = { passed: boolean; message: string };

const stripAnsi = (value: string) => value.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, "");

function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, "0")}`;
}

function demoSession(unitId: string): LabSessionState {
  return {
    id: "demo-session",
    lab_id: unitId,
    status: "running",
    expires_at: null,
    queue_position: null,
  };
}

export default function LabWorkspace({
  unitId,
  trackSlug,
  enrollmentId,
  labTypeHint,
}: {
  unitId: string;
  trackSlug?: string;
  moduleSlug?: string;
  enrollmentId?: string;
  labTypeHint?: string;
}) {
  const { mode, status } = useAuth();
  const router = useRouter();
  const { say } = useKobi();
  const demo = unitId.startsWith("demo-");
  const live = mode === "live" && !demo;

  const [unit, setUnit] = useState<LabUnitPayload | null>(null);
  const [unitError, setUnitError] = useState("");
  const [loadingUnit, setLoadingUnit] = useState(live);

  const [labType, setLabType] = useState<LabType>(
    labTypeHint === "sql" ? "sql" : labTypeHint === "terminal" ? "terminal" : "terminal",
  );
  const [session, setSession] = useState<LabSessionState | null>(null);
  const [starting, setStarting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [check, setCheck] = useState<CheckOutcome | null>(null);

  const [output, setOutput] = useState("");
  const [input, setInput] = useState("");
  const [connection, setConnection] = useState<"idle" | "connecting" | "open" | "closed" | "error">("idle");
  const [demoState, setDemoState] = useState<TerminalState>(() => initialTerminalState("terminal"));

  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(3_600);

  const socketRef = useRef<WebSocket | null>(null);
  const outputRef = useRef<HTMLPreElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const demoMeta = demo ? demoLabs.find(lab => lab.unitId === unitId) : undefined;
  const title = unit?.title ?? demoMeta?.title ?? "Lab session";
  const instructions = unit?.instructions ?? (demo ? demoInstructions(unitId) : "");
  const objectives = unit?.objective_codes ?? demoMeta?.objectives ?? [];
  const trackName = demoMeta?.trackName ?? trackSlug ?? "Learning path";

  /* ------------------------------------------------------------------ auth */
  useEffect(() => {
    if (status === "anonymous" && live) {
      router.replace(`/login?next=${encodeURIComponent(`/labs/${unitId}`)}`);
    }
  }, [live, router, status, unitId]);

  /* -------------------------------------------------------- load live unit */
  useEffect(() => {
    if (!live) return;
    let active = true;
    setLoadingUnit(true);
    apiRequest<LabUnitPayload>(`/units/${unitId}`)
      .then(payload => {
        if (!active) return;
        setUnit(payload);
        setLabType(
          labTypeHint === "sql" || labTypeHint === "terminal"
            ? (labTypeHint as LabType)
            : inferLabType(payload.title, payload.instructions),
        );
      })
      .catch(requestError => {
        if (!active) return;
        setUnitError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load this lab from the server.",
        );
      })
      .finally(() => {
        if (active) setLoadingUnit(false);
      });
    return () => {
      active = false;
    };
  }, [labTypeHint, live, unitId]);

  /* ----------------------------------------------------------- terminal I/O */
  const append = useCallback((text: string) => {
    setOutput(previous => {
      const next = previous + text;
      return next.length > 120_000 ? next.slice(-120_000) : next;
    });
  }, []);

  useEffect(() => {
    const node = outputRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [output]);

  const token = session?.terminal_token;
  const runningSessionId = session?.status === "running" ? session.id : null;

  useEffect(() => {
    if (demo || !runningSessionId || !token) return;
    const url = terminalSocketUrl(runningSessionId, token);
    if (!url) {
      setConnection("error");
      return;
    }
    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    socketRef.current = socket;
    setConnection("connecting");

    socket.onopen = () => {
      setConnection("open");
      append(`\r\nConnected to ${labType === "sql" ? "the Postgres sandbox" : "the lab container"}.\r\n`);
    };
    socket.onmessage = event => {
      if (typeof event.data === "string") {
        append(stripAnsi(event.data));
        return;
      }
      const decoder = new TextDecoder();
      append(stripAnsi(decoder.decode(event.data as ArrayBuffer, { stream: true })));
    };
    socket.onerror = () => setConnection("error");
    socket.onclose = event => {
      setConnection("closed");
      if (event.code === 4401) {
        append("\r\n[session token rejected — start a new session]\r\n");
      } else if (event.code === 4409) {
        append("\r\n[the container is not running]\r\n");
      } else {
        append("\r\n[terminal disconnected]\r\n");
      }
    };

    return () => {
      socketRef.current = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      socket.close();
    };
  }, [append, demo, labType, runningSessionId, token]);

  /* ---------------------------------------------------------- poll pending */
  useEffect(() => {
    if (demo || !session) return;
    if (session.status === "running" || session.status === "stopped" || session.status === "failed") {
      return;
    }
    const id = window.setInterval(() => {
      labApi
        .get(session.id)
        .then(next => {
          setSession(previous =>
            previous && previous.id === next.id
              ? { ...next, terminal_token: next.terminal_token ?? previous.terminal_token }
              : next,
          );
          setNotice("");
        })
        .catch(() => undefined);
    }, 2_500);
    return () => window.clearInterval(id);
  }, [demo, session?.id, session?.status]);

  /* ------------------------------------------------------------- countdown */
  useEffect(() => {
    if (!deadline || !session) return;
    const tick = () => setRemaining(Math.max(0, Math.round((deadline - Date.now()) / 1_000)));
    tick();
    const id = window.setInterval(tick, 1_000);
    return () => window.clearInterval(id);
  }, [deadline, session?.id, session?.status]);

  /* --------------------------------------------------------------- actions */
  const startSession = useCallback(async () => {
    setActionError("");
    setCheck(null);
    setNotice("");

    if (demo) {
      setSession(demoSession(unitId));
      setDemoState(initialTerminalState(labType));
      setOutput(
        labType === "sql"
          ? "psql (16.3)\r\nType \"help\" for help.\r\n\r\nlearner=> "
          : "Welcome to Ubuntu 22.04 LTS (GNU/Linux 5.15.0 x86_64)\r\n\r\nType \"help\" for a few commands.\r\nlearner@lab:~$ ",
      );
      setDeadline(Date.now() + 3_600_000);
      setRemaining(3_600);
      setConnection("open");
      return;
    }

    if (!unit) {
      setActionError("The lab instructions are still loading. Try again in a moment.");
      return;
    }
    if (!enrollmentId) {
      setActionError("Open this lab from your learning path so your enrollment can be verified.");
      return;
    }

    setStarting(true);
    try {
      const started = await labApi.start(unitId, {
        enrollment_id: enrollmentId,
        unit_version_id: unit.unit_version_id,
        lab_type: labType,
      });
      setSession({
        id: started.session_id,
        lab_id: unitId,
        status: started.status,
        expires_at: null,
        queue_position: null,
        terminal_token: started.terminal_token,
      });
      setOutput("");
      setDeadline(Date.now() + 3_600_000);
      setRemaining(3_600);
      setConnection("idle");
      if (started.status === "pending") {
        setNotice("Queued. The container usually becomes ready in under a minute.");
      }
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError
          ? requestError.message
          : "Unable to start the lab environment.",
      );
    } finally {
      setStarting(false);
    }
  }, [demo, enrollmentId, labType, unit, unitId]);

  const endSession = useCallback(async () => {
    setActionError("");
    setCheck(null);
    if (demo) {
      setSession(previous => (previous ? { ...previous, status: "stopped" } : previous));
      setConnection("closed");
      return;
    }
    if (!session) return;
    try {
      await labApi.end(session.id);
      setSession(previous => (previous ? { ...previous, status: "stopped" } : previous));
      setConnection("closed");
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError ? requestError.message : "Unable to end the session.",
      );
    }
  }, [demo, session]);

  const resetSession = useCallback(async () => {
    if (session && !demo) {
      await labApi.end(session.id).catch(() => undefined);
    }
    setSession(null);
    setConnection("idle");
    setOutput("");
    setCheck(null);
    setNotice("");
    await startSession();
  }, [demo, session, startSession]);

  async function refreshSession() {
    if (!session || demo) return;
    try {
      const next = await labApi.get(session.id);
      setSession(previous =>
        previous && previous.id === next.id
          ? { ...next, terminal_token: next.terminal_token ?? previous.terminal_token }
          : next,
      );
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError ? requestError.message : "Unable to refresh the session.",
      );
    }
  }

  async function runCheck() {
    setChecking(true);
    setCheck(null);
    setActionError("");
    try {
      if (demo) {
        const result = demoCheck(labType, demoState);
        setCheck(result);
        say("lab-check", kobiLine(result.passed ? "passed" : "failed"), result.passed ? "passed" : "failed");
        return;
      }
      if (!session) {
        setActionError("Start the environment before running the checker.");
        return;
      }
      const result = await labApi.check(session.id);
      const outcome: CheckOutcome = {
        passed: result.passed,
        message:
          result.message ??
          (result.passed
            ? "The checker passed. Your end state matches the task."
            : "The checker found work left to do. Read the task and try again."),
      };
      setCheck(outcome);
      say("lab-check", kobiLine(outcome.passed ? "passed" : "failed"), outcome.passed ? "passed" : "failed");
    } catch (requestError) {
      if (requestError instanceof ApiError && (requestError.status === 404 || requestError.status === 405)) {
        setCheck({
          passed: false,
          message:
            "This lab has no checker published yet. Your session is still available for practice.",
        });
      } else {
        setActionError(
          requestError instanceof ApiError
            ? requestError.message
            : "The checker did not respond.",
        );
      }
    } finally {
      setChecking(false);
    }
  }

  function submitLine(event: React.FormEvent) {
    event.preventDefault();
    if (!session || session.status !== "running" || remaining <= 0) return;
    const line = input;
    setInput("");
    const prompt = labType === "sql" ? "learner=> " : "learner@lab:~$ ";

    if (demo) {
      append(`${prompt}${line}\r\n`);
      const result = runDemoCommand(labType, demoState, line);
      setDemoState(result.state);
      if (result.clear) setOutput("");
      else if (result.output) append(`${result.output}\r\n`);
      else append("");
      return;
    }

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      append(`${prompt}${line}\r\n`);
      socketRef.current.send(`${line}\n`);
    } else {
      setActionError("The terminal is not connected. Reconnect or start a new session.");
    }
  }

  if (live && loadingUnit) {
    return (
      <main className="lab-workspace" aria-busy="true">
        <div className="lab-loading shell">
          <span className="ui-skeleton" style={{ width: 220, height: 12 }} />
          <span className="ui-skeleton" style={{ width: "70%", height: 44, marginTop: 18 }} />
          <span className="ui-skeleton" style={{ width: "100%", height: 420, marginTop: 28 }} />
        </div>
      </main>
    );
  }

  if (!demo && !live) {
    return (
      <main className="lab-workspace shell lab-blocked">
        <p className="form-error" role="alert">
          Lab environments need the assessment service. Reconnect and open the lab again.
        </p>
        <a className="ui-button ui-button--secondary" href="/labs">
          <ArrowLeft /> All labs
        </a>
      </main>
    );
  }

  if (live && unitError) {
    return (
      <main className="lab-workspace shell lab-blocked">
        <p className="form-error" role="alert">
          {unitError}
        </p>
        <a className="ui-button ui-button--secondary" href="/labs">
          <ArrowLeft /> All labs
        </a>
      </main>
    );
  }

  const running = session?.status === "running";
  const pending = session?.status === "pending";
  const stopped = session?.status === "stopped" || session?.status === "failed";
  const outOfTime = remaining <= 0;
  const statusLabel = !session
    ? "Not started"
    : session.status === "pending"
      ? "Starting"
      : session.status === "running"
        ? "Running"
        : session.status === "failed"
          ? "Failed"
          : "Stopped";

  return (
    <main className="lab-workspace">
      <header className="lab-bar">
        <div className="lab-bar-left">
          <a className="text-button lab-back" href="/labs">
            <ArrowLeft /> Labs
          </a>
          <div className="lab-bar-title">
            <span className="mono-label">
              {(trackName || "LEARNING PATH").toUpperCase()} // LAB
            </span>
            <strong>{title}</strong>
          </div>
        </div>
        <div className={`lab-timer ${outOfTime ? "is-urgent" : ""}`} aria-live="off">
          <Clock />
          <strong>{clock(remaining)}</strong>
          <span>{outOfTime ? "session over" : "remaining"}</span>
        </div>
      </header>

      <div className="lab-body">
        <aside className="lab-brief">
          <span className="mono-label">YOUR TASK</span>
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
          {instructions ? <p className="lab-instructions">{instructions}</p> : null}

          {unit?.blocks && unit.blocks.length > 0 ? (
            <div className="lab-brief-blocks">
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
                    <div className="lab-callout" key={index}>
                      <span className="mono-label">NOTE</span>
                      <p>{block.text}</p>
                    </div>
                  );
                return <p key={index}>{block.text}</p>;
              })}
            </div>
          ) : null}

          <div className="lab-checklist">
            <span className="mono-label">BEFORE YOU LEAVE</span>
            <span>
              <CircleDot /> Complete the task in the environment
            </span>
            <span>
              <CircleDot /> Run the checker until it passes
            </span>
            <span>
              <CircleDot /> End the session to free the container
            </span>
          </div>

          <div className={`lab-check-card ${check ? (check.passed ? "is-pass" : "is-fail") : ""}`}>
            <span className="mono-label">CHECKER</span>
            {check ? (
              <>
                <strong>
                  {check.passed ? <Check /> : <CircleDot />}
                  {check.passed ? "Passed" : "Not yet"}
                </strong>
                <p>{check.message}</p>
              </>
            ) : (
              <p>Run the checker when you think the environment is in the right state.</p>
            )}
            <button
              type="button"
              className="ui-button ui-button--secondary lab-check-button"
              onClick={() => void runCheck()}
              disabled={checking || !session || session.status !== "running"}
            >
              {checking ? "Checking…" : "Run checker"}
            </button>
            <div className="kobi-lab-note">
              <KobiHintButton
                message={
                  labType === "sql"
                    ? "Read the expected rows first, then select only the columns the task names."
                    : "Compare the task's end state with where your shell is now, then change one thing."
                }
              />
            </div>
          </div>

          {actionError ? (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          ) : null}
        </aside>

        <section className="lab-console" aria-label="Lab environment">
          <div className="lab-console-bar">
            <div className="lab-console-status">
              <span className={`lab-status is-${session?.status ?? "idle"}`}>
                <i aria-hidden="true" />
                {statusLabel}
              </span>
              <span className="mono-label">
                {labType === "sql" ? "SQL SANDBOX" : "LINUX TERMINAL"}
              </span>
              {session ? <span className="mono-label lab-session-id">#{session.id.slice(0, 8)}</span> : null}
            </div>
            <div className="lab-console-actions">
              {!session ? (
                <>
                  <span className="lab-data-estimate">
                    <span className="mono-label">DATA</span> {labEstimate(labType).label}{" "}
                    <small>{labEstimate(labType).note}</small>
                  </span>
                  <button
                    type="button"
                    className="ui-button ui-button--primary"
                    onClick={() => void startSession()}
                    disabled={starting}
                  >
                    <Terminal /> {starting ? "Starting…" : "Start environment"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="ui-button ui-button--secondary"
                    onClick={() => void resetSession()}
                    disabled={starting}
                  >
                    <RotateCcw /> Reset
                  </button>
                  <button
                    type="button"
                    className="ui-button ui-button--secondary"
                    onClick={() => void endSession()}
                    disabled={stopped}
                  >
                    End session
                  </button>
                </>
              )}
            </div>
          </div>

          {notice ? (
            <p className="lab-notice" role="status">
              {notice}
            </p>
          ) : null}

          {running && !demo && !token ? (
            <div className="lab-token-wait">
              <Lock />
              <div>
                <strong>Terminal relay is still connecting</strong>
                <p>
                  The container is running but the browser terminal has not received its one-time
                  token yet. Check again, or end the session and start a new one.
                </p>
              </div>
              <button type="button" className="ui-button ui-button--secondary" onClick={() => void refreshSession()}>
                Check again
              </button>
            </div>
          ) : null}

          <div
            className={`lab-term ${session ? "" : "is-idle"}`}
            onClick={() => {
              if (running) inputRef.current?.focus();
            }}
          >
            {session ? (
              <pre className="lab-term-output" ref={outputRef} role="log" aria-live="off">
                {output}
              </pre>
            ) : (
              <div className="lab-term-placeholder">
                <Terminal />
                <strong>Start the environment to open the terminal.</strong>
                <p>
                  {labType === "sql"
                    ? "A Postgres database is created for this session only. It disappears when you end it."
                    : "A private Ubuntu container is created for this session only. It has no internet access."}
                </p>
              </div>
            )}

            {session ? (
              <form className="lab-term-form" onSubmit={submitLine}>
                <label className="lab-term-label" htmlFor="lab-terminal-input">
                  Terminal input
                </label>
                <span className="lab-prompt" aria-hidden="true">
                  {labType === "sql" ? "learner=>" : "learner@lab:~$"}
                </span>
                <input
                  id="lab-terminal-input"
                  ref={inputRef}
                  value={input}
                  onChange={event => setInput(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={!running || outOfTime}
                  placeholder={running ? "Type a command and press Enter" : "The terminal is not running"}
                />
              </form>
            ) : null}
          </div>

          <div className="lab-console-foot">
            <span>
              {demo
                ? "Preview sandbox — commands run in this page only."
                : "Sessions end after 60 minutes or 15 minutes idle. Files are not kept."}
            </span>
            {!demo && session ? (
              <span className="mono-label">
                {connection === "open"
                  ? "TERMINAL CONNECTED"
                  : connection === "connecting"
                    ? "CONNECTING"
                    : connection === "closed"
                      ? "DISCONNECTED"
                      : connection === "error"
                        ? "CONNECTION ERROR"
                        : pending
                          ? "WAITING FOR CONTAINER"
                          : "IDLE"}
              </span>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
