"use client";

import { useEffect, useState } from "react";
import { ApiError, getAccessToken, isApiConfigured, learnerApi, pollJob, type PracticeUnit, type RunResult, type SubmitResult } from "../lib/api";
import { Check } from "./Icons";

type WorkspaceTab = "task" | "code" | "output";
type Result = RunResult | SubmitResult;

const fallbackCode = `<main class="profile-card">
  <h1>Your name</h1>
  <p>Your role</p>
</main>`;

export default function CodeWorkspace({ unitId }: { unitId?: string }) {
  const [unit, setUnit] = useState<PracticeUnit | null>(null);
  const [language, setLanguage] = useState("html");
  const [code, setCode] = useState(fallbackCode);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("task");
  const [result, setResult] = useState<Result | null>(null);
  const [hintCount, setHintCount] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const backendMode = isApiConfigured(unitId);

  useEffect(() => {
    if (!backendMode || !unitId) return;
    const configuredUnitId = unitId;
    if (!getAccessToken()) {
      setError("Log in through the local backend before using this workspace.");
      return;
    }

    let cancelled = false;
    async function loadWorkspace() {
      try {
        const loadedUnit = await learnerApi.getUnit(configuredUnitId);
        const loadedLanguage = Object.keys(loadedUnit.starter_code ?? {})[0] ?? "python";
        const draft = await learnerApi.getDraft(configuredUnitId, loadedLanguage).catch((requestError: unknown) => {
          if (requestError instanceof ApiError && requestError.status === 404) return null;
          throw requestError;
        });
        if (cancelled) return;
        setUnit(loadedUnit);
        setLanguage(loadedLanguage);
        setCode(draft?.code ?? loadedUnit.starter_code?.[loadedLanguage] ?? "");
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof ApiError ? requestError.message : "Unable to load this practice task.");
      }
    }
    void loadWorkspace();
    return () => { cancelled = true; };
  }, [backendMode, unitId]);

  useEffect(() => {
    if (!backendMode || !unitId || !getAccessToken()) return;
    const timer = window.setTimeout(() => {
      void learnerApi.saveDraft(unitId, language, code).catch((requestError: unknown) => {
        setError(requestError instanceof ApiError ? requestError.message : "Unable to autosave this draft.");
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [backendMode, code, language, unitId]);

  async function saveDraft() {
    if (backendMode && unitId) await learnerApi.saveDraft(unitId, language, code);
  }

  async function runCode() {
    setError("");
    setIsBusy(true);
    try {
      if (!backendMode || !unitId || !unit?.unit_version_id) {
        setResult({ status: "completed", results: [{ name: "sample", passed: true, message: "3 of 3 visible tests passed in 42ms." }] });
      } else {
        await saveDraft();
        const job = await learnerApi.run(unitId, unit.unit_version_id, language, code);
        setResult(await pollJob(() => learnerApi.getRunResult(job.job_id)));
      }
      setActiveTab("output");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to run this solution.");
    } finally {
      setIsBusy(false);
    }
  }

  async function submitCode() {
    setError("");
    setIsBusy(true);
    try {
      if (!backendMode || !unitId || !unit?.unit_version_id) {
        setResult({ status: "completed", passed: true, passed_count: 3, total: 3, results: [{ name: "sample", passed: true, message: "Solution submitted in mock mode." }] });
      } else {
        await saveDraft();
        const job = await learnerApi.submit(unitId, unit.unit_version_id, language, code);
        setResult(await pollJob(() => learnerApi.getSubmitResult(job.job_id)));
      }
      setActiveTab("output");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to submit this solution.");
    } finally {
      setIsBusy(false);
    }
  }

  const title = unit?.title ?? "Build a profile card";
  const instructions = unit?.instructions ?? "Use semantic HTML to create a card with a name, role, and short introduction.";

  return (
    <section className="code-workspace" aria-label="Practice workspace">
      <div className="workspace-tabs" role="tablist" aria-label="Workspace panels">
        {(["task", "code", "output"] as WorkspaceTab[]).map(tab => (
          <button key={tab} className={activeTab === tab ? "is-active" : ""} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)}>
            {tab === "task" ? "Task" : tab === "code" ? "Code" : "Output"}
          </button>
        ))}
      </div>
      <div className="workspace-panels">
        <article className={`workspace-task ${activeTab === "task" ? "is-mobile-active" : ""}`}>
          <span className="mono-label">PRACTICE // 01</span>
          <h2>{title}</h2>
          <p>{instructions}</p>
          <div className="workspace-callout">
            <span className="mono-label">REQUIREMENTS</span>
            <ul><li>Use one main heading.</li><li>Use a paragraph for the role.</li><li>Keep the card inside a main landmark.</li></ul>
          </div>
          <button className="text-button" type="button" onClick={() => setHintCount(Math.min(3, hintCount + 1))} disabled={hintCount === 3}>
            {hintCount === 0 ? "Reveal a hint" : `Hint ${hintCount}/3 revealed`}
          </button>
          {hintCount > 0 && <p className="workspace-hint">Start with <code>&lt;main&gt;</code>, then place the card heading and supporting text inside it.</p>}
          {backendMode && <span className="workspace-mode">Connected to local learning API</span>}
        </article>
        <article className={`workspace-editor ${activeTab === "code" ? "is-mobile-active" : ""}`}>
          <div className="workspace-toolbar"><span className="mono-label">{language.toUpperCase()}</span><button type="button" className="text-button" onClick={() => setCode(unit?.starter_code?.[language] ?? fallbackCode)}>Reset starter code</button></div>
          <label className="sr-only" htmlFor="practice-code">Practice code</label>
          <textarea id="practice-code" spellCheck={false} value={code} onChange={event => setCode(event.target.value)} />
          <div className="workspace-actions"><button type="button" className="ui-button ui-button--secondary" onClick={runCode} disabled={isBusy}>Run sample</button><button type="button" className="ui-button ui-button--primary" onClick={submitCode} disabled={isBusy}>Submit solution</button></div>
        </article>
        <article className={`workspace-output ${activeTab === "output" ? "is-mobile-active" : ""}`}>
          <span className="mono-label">TEST RESULTS</span>
          {error && <p className="workspace-error" role="alert">{error}</p>}
          {!error && !result && <p className="workspace-empty">Run your code to see sample results.</p>}
          {!error && result && <div className="workspace-result"><Check /><div><strong>{result.status === "pending" ? "Running tests…" : "Tests completed"}</strong><p>{result.error ?? `${"passed_count" in result ? result.passed_count ?? result.results?.filter(test => test.passed).length ?? 0 : result.results?.filter(test => test.passed).length ?? 0} tests passed.`}</p></div></div>}
        </article>
      </div>
    </section>
  );
}
