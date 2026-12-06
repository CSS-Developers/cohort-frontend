"use client";
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, CloudOff, FileText, History, Lightbulb, Loader2, Play, RotateCcw, Send, TerminalSquare, Code2 } from "lucide-react";
import { Button, Card, Chip, Dialog, Select, SpeechBubble, Tabs, cn, useT } from "@cohort/ui";
import type { Language, Submission, UnitDetail } from "@cohort/api-client";
import { api, errorCode, errorMessage, qk } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { runTests, runsInBrowser, warmRunner } from "@/runners";
import { Blocks } from "@/components/learning/blocks";
import { CodeEditor, type EditorHandle } from "./code-editor";
import { Results, type RunState } from "./results";
import { readLocalDraft, useAutosave } from "./use-autosave";

const LANG_LABEL: Record<Language, string> = { python: "Python", javascript: "JavaScript", sql: "SQL", bash: "Bash", html: "HTML/CSS", cpp: "C++" };
const SYMBOLS = ["(", ")", "[", "]", "{", "}", ":", "=", '"', "'", "<", ">", "Tab"];

function useIsDesktop() {
  const [desktop, setDesktop] = React.useState(true);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return desktop;
}

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Live HTML/CSS preview in a sandboxed iframe: scripts run, but with no access to this page or its cookies (§15.3). */
function HtmlPreview({ code }: { code: string }) {
  const t = useT();
  const [doc, setDoc] = React.useState(code);
  React.useEffect(() => {
    const id = setTimeout(() => setDoc(code), 400);
    return () => clearTimeout(id);
  }, [code]);
  return <iframe title={t("workspace.preview")} sandbox="allow-scripts" srcDoc={doc} className="h-full min-h-[240px] w-full bg-white" referrerPolicy="no-referrer" />;
}

export function Workspace({ unit }: { unit: UnitDetail }) {
  const t = useT();
  const qc = useQueryClient();
  const { prefs } = usePrefs();
  const desktop = useIsDesktop();
  const task = unit.practice!;
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const quiet = me.data?.kobi_quiet ?? false;

  const [language, setLanguage] = React.useState<Language>(task.languages[0]!);
  const [code, setCode] = React.useState<string>("");
  const [ready, setReady] = React.useState(false);
  const [tab, setTab] = React.useState<"task" | "code" | "output">("task");
  const [runState, setRunState] = React.useState<RunState>({ kind: "idle" });
  // Hints already revealed come back with the unit, so they survive a reload (§3.2).
  const [hints, setHints] = React.useState<string[]>(task.revealed_hints ?? []);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [pendingSub, setPendingSub] = React.useState<string | null>(null);
  const [completed, setCompleted] = React.useState(unit.status === "completed");
  const editorRef = React.useRef<EditorHandle>(null);
  const runBtnRef = React.useRef<HTMLButtonElement>(null);

  const draft = useQuery({ queryKey: qk.draft(unit.id), queryFn: () => api.getDraft(unit.id), staleTime: Infinity, retry: false });
  const health = useQuery({ queryKey: qk.runner, queryFn: api.runnerHealth, refetchInterval: 30_000 });
  const history = useQuery({ queryKey: qk.submissions(unit.id), queryFn: () => api.listSubmissions(unit.id), enabled: historyOpen });
  const runnerDown = health.data?.status === "down";
  const browserRun = runsInBrowser(language);

  const { state: saveState, saveNow, markClean } = useAutosave(unit.id, language, code, ready);

  // Initial code: newest of server draft and local backup, else starter code.
  React.useEffect(() => {
    if (ready || draft.isLoading) return;
    const local = readLocalDraft(unit.id);
    const server = draft.data;
    const serverAt = server ? new Date(server.saved_at).getTime() : 0;
    if (local && local.at > serverAt && task.languages.includes(local.language)) {
      setLanguage(local.language);
      setCode(local.code);
    } else if (server && task.languages.includes(server.language)) {
      setLanguage(server.language);
      setCode(server.code);
      markClean(server.language, server.code);
    } else {
      setCode(task.starter[task.languages[0]!] ?? "");
    }
    setReady(true);
  }, [draft.isLoading, draft.data, ready, task, unit.id, markClean]);

  React.useEffect(() => warmRunner(language), [language]);

  // Poll a submission until graded (202 Accepted + polling, §13.3).
  const sub = useQuery({
    queryKey: qk.submission(pendingSub ?? ""),
    queryFn: () => api.getSubmission(pendingSub!),
    enabled: !!pendingSub,
    refetchInterval: (q) => (q.state.data && (q.state.data.status === "done" || q.state.data.status === "failed") ? false : 1000),
  });
  React.useEffect(() => {
    const s = sub.data;
    if (!s || !pendingSub) return;
    if (s.status === "queued") setRunState({ kind: "queued", seconds: s.queue_seconds ?? 5 });
    else if (s.status === "running") setRunState({ kind: "grading" });
    else {
      setRunState({ kind: "done", mode: "submit", tests: s.tests });
      setPendingSub(null);
      if (s.passed) {
        setCompleted(true);
        void qc.invalidateQueries({ queryKey: qk.me });
        void qc.invalidateQueries({ queryKey: ["outline"] });
        void qc.invalidateQueries({ queryKey: qk.unit(unit.id) });
      }
      void qc.invalidateQueries({ queryKey: qk.submissions(unit.id) });
    }
  }, [sub.data, pendingSub, qc, unit.id]);

  async function onRun() {
    if (!desktop) setTab("output");
    void saveNow();
    try {
      if (browserRun) {
        setRunState(language === "python" ? { kind: "loading-runtime", lang: "Python" } : { kind: "running" });
        const tests = await runTests(language, code, task.sample_tests, task.sql_setup);
        setRunState({ kind: "done", mode: "run", tests });
      } else {
        setRunState({ kind: "running" });
        const r = await api.runOnServer(unit.id, { language, code });
        setRunState({ kind: "done", mode: "run", tests: r.tests, stderr: r.stderr });
      }
    } catch (e) {
      setRunState({ kind: "error", message: errorCode(e) === "RUNNER_UNAVAILABLE" ? t("workspace.runnerDown") : errorMessage(e) });
    }
  }

  const submit = useMutation({
    mutationFn: async () => {
      await saveNow();
      return api.submitCode(unit.id, { language, code, hints_used: hints.length }, newKey());
    },
    onMutate: () => {
      if (!desktop) setTab("output");
      setRunState({ kind: "queued", seconds: health.data?.queue_seconds || 2 });
    },
    onSuccess: (r) => setPendingSub(r.id),
    onError: (e) => setRunState({ kind: "error", message: errorCode(e) === "RUNNER_UNAVAILABLE" ? t("workspace.runnerDown") : errorMessage(e) }),
  });

  React.useEffect(() => {
    const revealed = task.revealed_hints ?? [];
    setHints((prev) => (revealed.length > prev.length ? revealed : prev));
  }, [task.revealed_hints]);

  const hint = useMutation({
    mutationFn: () => api.revealHint(unit.id, hints.length + 1),
    onSuccess: (h) =>
      setHints((prev) => {
        const next = [...prev];
        next[h.n - 1] = h.text;
        return next;
      }),
    // Another tab may have revealed one already: reload the unit to catch up.
    onError: (e) => {
      if (errorCode(e) === "HINT_OUT_OF_ORDER") void qc.invalidateQueries({ queryKey: qk.unit(unit.id) });
    },
  });

  function loadSubmission(s: Submission) {
    setLanguage(s.language);
    setCode(s.code);
    setHistoryOpen(false);
  }

  const lastResult = runState.kind === "done" ? runState : null;
  const allPass = !!lastResult && lastResult.tests.length > 0 && lastResult.tests.every((r) => r.passed);
  const firstFail = lastResult?.tests.find((r) => !r.passed);
  const busy = runState.kind === "running" || runState.kind === "loading-runtime" || submit.isPending || !!pendingSub;
  // At most one Kobi speech bubble on screen (§20.3): a Run result bubble takes over from the hint bubble.
  const runBubble = !!lastResult && !quiet && lastResult.mode === "run";

  const workspaceDark = prefs.workspaceTheme === "dark";

  /* ---------- panels ---------- */

  const instructions = (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-h2">{unit.title}</h1>
        {completed && (
          <Chip tone="success" icon={<Check className="h-3 w-3" aria-hidden />}>
            {t("workspace.completedBadge")}
          </Chip>
        )}
      </div>
      <Blocks blocks={task.instructions} />
      {task.sample_tests.length > 0 && language !== "html" && (
        <div>
          <h3 className="mb-2 text-h3">{t("workspace.tests")}</h3>
          <ul className="flex flex-col gap-2">
            {task.sample_tests.map((s) => (
              <li key={s.id} className="rounded-tile bg-surface-sunken p-3">
                <p className="text-small font-semibold">{s.name}</p>
                {s.stdin && <pre className="mt-2 overflow-x-auto rounded-input bg-surface-raised p-2 font-mono text-caption">{s.stdin.trimEnd()}</pre>}
                <p className="mt-2 font-mono text-caption text-fg-muted">{t("workspace.expected")}</p>
                <pre className="mt-1 overflow-x-auto rounded-input bg-surface-raised p-2 font-mono text-caption">{s.expected || " "}</pre>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Hints, revealed one at a time by Kobi (§3.2) */}
      <section aria-labelledby="hints-h" className="flex flex-col gap-2">
        <h3 id="hints-h" className="sr-only">
          Hints
        </h3>
        {hints.map((h, i) =>
          // Only the newest hint uses a speech bubble, and only while no Run bubble is showing (§20.3).
          !quiet && !runBubble && i === hints.length - 1 ? (
            <SpeechBubble key={i} pose="hint" idle={false}>
              <span className="block text-caption text-fg-muted">{t("workspace.hint", { n: i + 1, total: task.hint_count })}</span>
              {h}
            </SpeechBubble>
          ) : (
            <Card key={i} className="p-3 text-small">
              <p className="mb-1 text-caption text-fg-muted">{t("workspace.hint", { n: i + 1, total: task.hint_count })}</p>
              {h}
            </Card>
          ),
        )}
        {task.hint_count > 0 && (
          <div className="flex flex-col gap-1">
            <Button
              variant="secondary"
              size="sm"
              className="self-start"
              icon={<Lightbulb className="h-4 w-4" aria-hidden />}
              disabled={hints.length >= task.hint_count}
              loading={hint.isPending}
              onClick={() => hint.mutate()}
            >
              {hints.length >= task.hint_count ? t("workspace.noMoreHints") : t("workspace.showHint")}
            </Button>
            {hints.length === 0 && <p className="text-caption text-fg-muted">{t("workspace.hintCost")}</p>}
            {hint.isError && errorCode(hint.error) !== "HINT_OUT_OF_ORDER" && (
              <p role="alert" className="text-caption text-status-danger">
                {errorMessage(hint.error)}
              </p>
            )}
          </div>
        )}
      </section>

      {runBubble && (
        <SpeechBubble pose={allPass ? "well-done" : "concerned"} idle={false}>
          {allPass ? t("workspace.kobiPass") : t("workspace.kobiFail", { test: firstFail?.name ?? "" })}
        </SpeechBubble>
      )}
    </div>
  );

  const editorToolbar = (
    <div className="flex items-center gap-2 bg-surface-raised px-2 py-1">
      {task.languages.length > 1 ? (
        <Select
          aria-label={t("workspace.language")}
          value={language}
          onChange={(e) => {
            const l = e.target.value as Language;
            setLanguage(l);
            setCode(task.starter[l] ?? "");
          }}
          className="!w-auto py-0 sm:h-9 sm:min-h-0"
        >
          {task.languages.map((l) => (
            <option key={l} value={l}>
              {LANG_LABEL[l]}
            </option>
          ))}
        </Select>
      ) : (
        <span className="rounded-input bg-surface-sunken px-2.5 py-1 font-mono text-caption font-semibold text-fg">{LANG_LABEL[language]}</span>
      )}
      <span className="hidden text-caption text-fg-muted sm:inline">· {browserRun ? t("workspace.browserRun") : t("workspace.serverRun")}</span>
      <span className="ml-auto flex items-center gap-1 text-caption text-fg-muted" aria-live="polite">
        {saveState.kind === "saving" && (
          <>
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> {t("workspace.saving")}
          </>
        )}
        {saveState.kind === "saved" && t("workspace.saved", { time: saveState.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) })}
        {saveState.kind === "failed" && (
          <>
            <CloudOff className="h-3 w-3" aria-hidden /> {t("workspace.saveFailed")}
          </>
        )}
      </span>
      {api.capabilities.submissionHistory && (
        <Button variant="ghost" size="sm" aria-label={t("workspace.history")} title={t("workspace.history")} onClick={() => setHistoryOpen(true)}>
          <History className="h-4 w-4" aria-hidden />
        </Button>
      )}
      <Button variant="ghost" size="sm" aria-label={t("workspace.reset")} title={t("workspace.reset")} onClick={() => setResetOpen(true)}>
        <RotateCcw className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );

  const editor = (
    <div className="flex min-h-0 flex-1 flex-col">
      {editorToolbar}
      <div className="relative min-h-0 flex-1 [@media(max-height:480px)]:min-h-48">
        <div className="absolute inset-0">
          {ready && (
            <CodeEditor
              ref={editorRef}
              language={language}
              value={code}
              onChange={setCode}
              dark={workspaceDark}
              fontSize={desktop ? 14 : 16}
              onEscapeTab={() => runBtnRef.current?.focus()}
              label={`${LANG_LABEL[language]} editor`}
            />
          )}
        </div>
      </div>
      {!desktop && (
        <div role="toolbar" aria-label={t("workspace.toolbar")} className="flex gap-1 overflow-x-auto bg-surface-raised p-1">
          {SYMBOLS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => editorRef.current?.insert(s === "Tab" ? "    " : s)}
              className="min-h-touch min-w-touch shrink-0 rounded-input bg-surface-sunken px-2 font-mono text-small text-fg active:translate-y-px"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const output = (
    <div className="flex min-h-0 flex-1 flex-col">
      {language === "html" ? (
        <div className="grid min-h-0 flex-1 grid-rows-[1fr_auto]">
          <HtmlPreview code={code} />
          <div className="max-h-48 overflow-auto">
            <Results state={runState} />
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <Results state={runState} />
        </div>
      )}
    </div>
  );

  const actionBar = (
    <div className="flex items-center gap-2 bg-surface-raised px-3 py-2">
      {runnerDown && (
        <p role="status" className="mr-auto flex items-center gap-1 text-caption text-status-warning">
          <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden /> {t("workspace.runnerDown")}
        </p>
      )}
      {completed && unit.next_unit_id && !runnerDown && (
        <Link href={`/units/${unit.next_unit_id}`} className="mr-auto inline-flex min-h-touch items-center gap-1 text-small font-medium text-brand-primary">
          {t("common.next")} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
      <div className="ml-auto flex gap-2">
        <Button
          ref={runBtnRef}
          variant="secondary"
          icon={<Play className="h-4 w-4" aria-hidden />}
          onClick={onRun}
          disabled={busy || !ready || (runnerDown && !browserRun)}
        >
          {t("workspace.run")}
        </Button>
        <Button icon={<Send className="h-4 w-4" aria-hidden />} onClick={() => submit.mutate()} disabled={busy || !ready || runnerDown} loading={submit.isPending || !!pendingSub}>
          {t("workspace.submit")}
        </Button>
      </div>
    </div>
  );

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col bg-surface-base text-fg", workspaceDark && "dark")}>
      {desktop ? (
        <div className="grid min-h-0 flex-1 grid-cols-[2fr_3fr]">
          <section aria-label={t("workspace.task")} className="min-h-0 overflow-y-auto bg-surface-raised">
            {instructions}
          </section>
          <section aria-label={t("workspace.code")} className="flex min-h-0 flex-col shadow-[-1px_0_0_rgb(0_0_0/0.04)]">
            <div className="flex min-h-0 flex-[3] flex-col">{editor}</div>
            <div className="flex min-h-0 flex-[2] flex-col bg-console">
              <h2 className="flex items-center gap-2 bg-white/[0.04] px-3 py-1.5 font-mono text-caption text-console-muted">
                <TerminalSquare className="h-3.5 w-3.5" aria-hidden /> {language === "html" ? t("workspace.preview") : t("workspace.output")}
              </h2>
              {output}
            </div>
            {actionBar}
          </section>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <Tabs
            label={unit.title}
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "task", label: t("workspace.task"), icon: <FileText className="h-4 w-4" aria-hidden /> },
              { value: "code", label: t("workspace.code"), icon: <Code2 className="h-4 w-4" aria-hidden /> },
              { value: "output", label: language === "html" ? t("workspace.preview") : t("workspace.output"), icon: <TerminalSquare className="h-4 w-4" aria-hidden /> },
            ]}
          />
          <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
            {tab === "task" && <div className="min-h-0 flex-1 overflow-y-auto">{instructions}</div>}
            {/* Editor stays mounted so switching tabs never loses the cursor or undo history. */}
            <div className={cn("min-h-0 flex-1 flex-col", tab === "code" ? "flex" : "hidden")}>{editor}</div>
            {tab === "output" && output}
          </div>
          {actionBar}
        </div>
      )}

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t("workspace.reset")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setCode(task.starter[language] ?? "");
                setRunState({ kind: "idle" });
                setResetOpen(false);
              }}
            >
              {t("workspace.reset")}
            </Button>
          </>
        }
      >
        <p className="text-small">{t("workspace.resetConfirm")}</p>
      </Dialog>

      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} title={t("workspace.history")}>
        {history.isLoading ? (
          <p className="text-small text-fg-muted">{t("common.loading")}</p>
        ) : history.data?.results.length ? (
          <ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
            {history.data.results.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => loadSubmission(s)}
                  className="flex min-h-touch w-full items-center gap-2 rounded-input px-3 py-2 text-left text-small hover:bg-surface-sunken"
                >
                  <Chip tone={s.passed ? "success" : s.status === "done" ? "danger" : "neutral"}>
                    {s.passed ? "Passed" : s.status === "done" ? "Failed" : s.status}
                  </Chip>
                  <span className="flex-1">{new Date(s.created_at).toLocaleString()}</span>
                  <span className="text-caption text-fg-muted">{LANG_LABEL[s.language]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-small text-fg-muted">{t("workspace.noHistory")}</p>
        )}
      </Dialog>
    </div>
  );
}
