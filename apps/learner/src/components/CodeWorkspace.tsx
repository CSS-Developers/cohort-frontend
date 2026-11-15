"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ApiError, getAccessToken, isApiConfigured, learnerApi, pollJob, type PracticeUnit, type RunResult, type SubmitResult } from "../lib/api";
import { Check, CircleDot } from "./Icons";
import type { CodeEditorHandle } from "./CodeEditor";

const CodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => <div className="code-editor-loading">Loading editor…</div>,
});

type WorkspaceTab = "task" | "code" | "output";
type Result = RunResult | SubmitResult;
type SaveState = "idle" | "saving" | "saved" | "error";

const fallbackCode = `<main class="profile-card">
  <h1>Your name</h1>
  <p>Your role</p>
</main>`;

const HINTS = [
  "Start with a single <main> landmark and one <h1> so the page has an obvious subject.",
  "The role belongs in a <p>. Keep copy short enough to scan on a phone.",
  "On submit, HTML/CSS is graded by a parser: check tag nesting and that every attribute is quoted.",
];

const SYMBOLS: Array<{ label: string; glyph: string; insert: string }> = [
  { label: "Open parenthesis", glyph: "(", insert: "(" },
  { label: "Close parenthesis", glyph: ")", insert: ")" },
  { label: "Open square bracket", glyph: "[", insert: "[" },
  { label: "Close square bracket", glyph: "]", insert: "]" },
  { label: "Open curly brace", glyph: "{", insert: "{" },
  { label: "Close curly brace", glyph: "}", insert: "}" },
  { label: "Colon", glyph: ":", insert: ":" },
  { label: "Equals", glyph: "=", insert: "=" },
  { label: "Double quote", glyph: '"', insert: '"' },
  { label: "Single quote", glyph: "'", insert: "'" },
  { label: "Indent", glyph: "⇥", insert: "    " },
];

const languageLabels: Record<string, string> = {
  python: "Python",
  javascript: "JavaScript",
  sql: "SQL",
  bash: "Shell",
  html_css: "HTML / CSS",
  cpp: "C++",
};

function toApiLanguage(language: string) {
  return language === "html" ? "html_css" : language;
}

function labelFor(value: string, index: number) {
  return languageLabels[value] ?? (index === 0 ? value.toUpperCase() : value);
}

function resultCounts(result: Result) {
  const tests = result.results ?? [];
  const passed = "passed_count" in result && typeof result.passed_count === "number"
    ? result.passed_count
    : tests.filter(test => test.passed).length;
  return { passed, total: "total" in result && typeof result.total === "number" ? result.total : tests.length };
}

export default function CodeWorkspace({ unitId }: { unitId?: string }) {
  const [unit, setUnit] = useState<PracticeUnit | null>(null);
  const [languages, setLanguages] = useState<string[]>(["html_css"]);
  const [language, setLanguage] = useState("html_css");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [code, setCode] = useState(fallbackCode);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("task");
  const [result, setResult] = useState<Result | null>(null);
  const [hintCount, setHintCount] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const editorRef = useRef<CodeEditorHandle>(null);

  const backendMode = isApiConfigured(unitId) && Boolean(getAccessToken());
  const hintKey = `cohort_hints_${unitId ?? "preview"}`;

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(hintKey);
      if (stored) setHintCount(Math.min(3, Number(stored) || 0));
    } catch {
      undefined;
    }
  }, [hintKey]);

  useEffect(() => {
    if (!backendMode || !unitId) {
      setLoaded(true);
      setDrafts({ html_css: fallbackCode });
      return;
    }
    const configuredUnitId = unitId;
    let cancelled = false;

    async function loadWorkspace() {
      try {
        const loadedUnit = await learnerApi.getUnit(configuredUnitId);
        const available = Object.keys(loadedUnit.starter_code ?? {});
        const nextLanguages = available.length > 0 ? available : ["python"];
        const firstLanguage = nextLanguages[0];
        const draft = await learnerApi.getDraft(configuredUnitId, firstLanguage).catch((requestError: unknown) => {
          if (requestError instanceof ApiError && requestError.status === 404) return null;
          throw requestError;
        });
        if (cancelled) return;
        setUnit(loadedUnit);
        setLanguages(nextLanguages);
        setLanguage(firstLanguage);
        const initial = draft?.code ?? loadedUnit.starter_code?.[firstLanguage] ?? "";
        setDrafts({ [firstLanguage]: initial });
        setCode(initial);
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof ApiError ? requestError.message : "Unable to load this practice task.");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [backendMode, unitId]);

  const saveDraft = useCallback(
    async (nextCode: string, nextLanguage: string, quiet = false) => {
      if (!backendMode || !unitId) return;
      if (!quiet) setSaveState("saving");
      try {
        await learnerApi.saveDraft(unitId, toApiLanguage(nextLanguage), nextCode);
        setSaveState("saved");
      } catch (requestError) {
        setSaveState("error");
        if (!quiet) setError(requestError instanceof ApiError ? requestError.message : "Unable to autosave this draft.");
      }
    },
    [backendMode, unitId],
  );

  useEffect(() => {
    if (!loaded) return;
    setDrafts(current => ({ ...current, [language]: code }));
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    if (!backendMode) return;
    setSaveState("saving");
    saveTimer.current = window.setTimeout(() => {
      void saveDraft(code, language);
    }, 1500);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [backendMode, code, language, loaded, saveDraft]);

  async function switchLanguage(next: string) {
    if (next === language) return;
    if (backendMode && unitId) {
      await saveDraft(code, language, true);
      const draft = await learnerApi.getDraft(unitId, toApiLanguage(next)).catch(() => null);
      const nextCode = draft?.code ?? unit?.starter_code?.[next] ?? drafts[next] ?? "";
      setLanguage(next);
      setCode(nextCode);
      setResult(null);
      return;
    }
    setLanguage(next);
    setCode(drafts[next] ?? "");
    setResult(null);
  }

  function revealHint() {
    const next = Math.min(3, hintCount + 1);
    setHintCount(next);
    try {
      window.localStorage.setItem(hintKey, String(next));
    } catch {
      undefined;
    }
  }

  async function runCode() {
    setError("");
    setResult(null);
    setIsBusy(true);
    setActiveTab("output");
    try {
      if (!backendMode || !unitId) {
        await new Promise(resolve => window.setTimeout(resolve, 700));
        setResult({ status: "completed", results: [{ name: "sample · renders a heading", passed: true, message: "Virtual DOM comparison matched." }, { name: "sample · role paragraph", passed: true, message: "Paragraph found inside main." }] });
      } else {
        await saveDraft(code, language, true);
        const job = await learnerApi.run(unitId, toApiLanguage(language), code);
        const next = await pollJob(() => learnerApi.getRunResult(job.job_id));
        setResult(next);
      }
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to run this solution.");
    } finally {
      setIsBusy(false);
    }
  }

  async function submitCode() {
    setError("");
    setResult(null);
    setIsBusy(true);
    setActiveTab("output");
    try {
      if (!backendMode || !unitId) {
        await new Promise(resolve => window.setTimeout(resolve, 700));
        setResult({ status: "completed", passed: true, passed_count: 3, total: 3, results: [{ name: "visible · structure", passed: true, message: "Solution submitted in preview mode." }] });
      } else {
        await saveDraft(code, language, true);
        const job = await learnerApi.submit(unitId, toApiLanguage(language), code);
        const next = await pollJob(() => learnerApi.getSubmitResult(job.job_id));
        setResult(next);
      }
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to submit this solution.");
    } finally {
      setIsBusy(false);
    }
  }

  const title = unit?.title ?? "Build a profile card";
  const instructions = unit?.instructions ?? "Use semantic HTML to create a card with a name, role, and short introduction.";
  const counts = result ? resultCounts(result) : null;
  const isHtml = toApiLanguage(language) === "html_css";
  const saveLabel =
    saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : saveState === "error" ? "Autosave failed" : "Draft";

  const tabs = useMemo(
    () =>
      languages.map((value, index) => ({
        value,
        label: labelFor(value, index),
      })),
    [languages],
  );

  return (
    <section
      className="code-workspace"
      aria-label="Practice workspace"
      onKeyDown={event => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          void runCode();
        }
      }}
    >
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
          <button className="text-button" type="button" onClick={revealHint} disabled={hintCount === 3}>
            {hintCount === 0 ? "Reveal a hint" : `Hint ${hintCount}/3 revealed`}
          </button>
          {hintCount > 0 ? <p className="workspace-hint">{HINTS[hintCount - 1]}</p> : null}
          <span className="workspace-mode">
            {backendMode ? "Connected to local learning API" : "Preview mode — results are simulated"}
          </span>
        </article>
        <article className={`workspace-editor ${activeTab === "code" ? "is-mobile-active" : ""}`}>
          <div className="workspace-toolbar">
            <div className="editor-languages" role="tablist" aria-label="Language">
              {tabs.map(tab => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={language === tab.value}
                  className={language === tab.value ? "is-selected" : ""}
                  onClick={() => void switchLanguage(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="editor-tools">
              <span className={`editor-save editor-save--${saveState}`}>{saveLabel}</span>
              <button type="button" className="text-button" onClick={() => setCode(unit?.starter_code?.[language] ?? fallbackCode)}>
                Reset
              </button>
            </div>
          </div>
          <CodeEditor
            ref={editorRef}
            value={code}
            language={toApiLanguage(language)}
            onChange={setCode}
            label="Practice code editor"
          />
          <div className="editor-symbols" role="toolbar" aria-label="Common code symbols">
            <span className="mono-label">QUICK KEYS</span>
            {SYMBOLS.map(symbol => (
              <button
                key={symbol.label}
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => editorRef.current?.insert(symbol.insert)}
                aria-label={symbol.label}
              >
                {symbol.glyph}
              </button>
            ))}
          </div>
          <div className="workspace-actions">
            <button type="button" className="ui-button ui-button--secondary" onClick={() => void runCode()} disabled={isBusy || isHtml} title={isHtml ? "HTML/CSS is graded on submit" : undefined}>
              {isHtml ? "Run unavailable" : isBusy ? "Running…" : "Run sample"}
            </button>
            <button type="button" className="ui-button ui-button--primary" onClick={() => void submitCode()} disabled={isBusy}>
              {isBusy ? "Working…" : "Submit solution"}
            </button>
          </div>
        </article>
        <article className={`workspace-output ${activeTab === "output" ? "is-mobile-active" : ""}`}>
          <span className="mono-label">TEST RESULTS</span>
          {error ? <p className="workspace-error" role="alert">{error}</p> : null}
          {!error && !result && isHtml ? <p className="workspace-empty">HTML/CSS is graded by the parser when you submit, not run.</p> : null}
          {!error && !result && !isHtml ? <p className="workspace-empty">Run your code to see sample results.</p> : null}
          {!error && result ? (
            <div className="workspace-results" role="status">
              <div className="workspace-result">
                {result.status === "completed" && (counts?.passed ?? 0) === (counts?.total ?? 0) ? <Check /> : <CircleDot />}
                <div>
                  <strong>
                    {result.status === "pending" ? "Running tests…" : result.status === "failed" ? "Tests failed to run" : "Tests completed"}
                  </strong>
                  <p>
                    {result.error
                      ? result.error
                      : counts
                        ? `${counts.passed} of ${counts.total} tests passed.`
                        : "No test details were returned."}
                  </p>
                </div>
              </div>
              {result.results && result.results.length > 0 ? (
                <ul className="test-list">
                  {result.results.map((test, index) => (
                    <li key={`${test.name ?? "test"}-${index}`} className={test.passed ? "is-passed" : "is-failed"}>
                      <span aria-hidden="true">{test.passed ? "✓" : "✕"}</span>
                      <span>
                        <strong>{test.name ?? `Test ${index + 1}`}</strong>
                        {test.message ? <small>{test.message}</small> : null}
                        {test.stdout ? <pre>{test.stdout}</pre> : null}
                        {test.stderr ? <pre className="is-error">{test.stderr}</pre> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </article>
      </div>
    </section>
  );
}
