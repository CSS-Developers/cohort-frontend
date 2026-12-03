"use client";
/*
 * Runs one attempt on the shared exam engine (§4.4). Every answer is saved to the server
 * as it changes, and the learner sees whether it really saved (§13.3). Submitting waits
 * for pending saves and is blocked while any answer failed to save.
 */
import * as React from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, CloudOff, Flag, Loader2, Send } from "lucide-react";
import type { AttemptResult, ExamInfo, ItemResponse } from "@cohort/api-client";
import { Button, Card, Dialog, ErrorState, Skeleton, cn, useT } from "@cohort/ui";
import { api, errorCode, errorMessage, newIdempotencyKey, qk } from "@/lib/api";
import { QuestionRenderer, isAnswered } from "./renderers";
import { ExamTimer, QuestionNavigator } from "./parts";

type SaveState = "saving" | "saved" | "error";

function SaveBadge({ state, onRetry }: { state?: SaveState; onRetry: () => void }) {
  const t = useT();
  if (!state) return null;
  if (state === "saving")
    return (
      <span className="inline-flex items-center gap-1 text-caption text-fg-muted" aria-live="polite">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> {t("exam.saving")}
      </span>
    );
  if (state === "saved")
    return (
      <span className="inline-flex items-center gap-1 text-caption font-semibold" aria-live="polite">
        <Check className="h-3 w-3 text-status-success" aria-hidden /> {t("exam.saved")}
      </span>
    );
  return (
    <span role="alert" className="inline-flex items-center gap-2 text-caption font-semibold text-status-danger">
      <CloudOff className="h-3 w-3" aria-hidden /> {t("exam.notSaved")}
      <button type="button" onClick={onRetry} className="underline">
        {t("common.retry")}
      </button>
    </span>
  );
}

export function AttemptRunner({
  exam,
  attemptId,
  layout,
  onDone,
  headerExtra,
}: {
  exam: ExamInfo;
  attemptId: string;
  layout: "one" | "all";
  onDone: (r: AttemptResult) => void;
  headerExtra?: React.ReactNode;
}) {
  const t = useT();
  const state = useQuery({ queryKey: qk.attempt(attemptId), queryFn: () => api.attempt(attemptId), staleTime: Infinity, gcTime: 0 });
  const total = state.data?.total ?? exam.question_count;
  const [n, setN] = React.useState(1);
  const [responses, setResponses] = React.useState<Record<number, ItemResponse | null>>({});
  const [flags, setFlags] = React.useState<Record<number, boolean>>({});
  const [save, setSave] = React.useState<Record<number, SaveState>>({});
  const saveRef = React.useRef<Record<number, SaveState>>({});
  const [confirm, setConfirm] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const queues = React.useRef<Record<number, Promise<void>>>({});
  const timers = React.useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const latest = React.useRef<Record<number, { response: ItemResponse | null; flagged: boolean }>>({});
  const submitKey = React.useRef(newIdempotencyKey());
  const finished = React.useRef(false);

  const indices = layout === "all" ? Array.from({ length: total }, (_, i) => i + 1) : [n];
  const items = useQueries({
    queries: indices.map((i) => ({ queryKey: qk.item(attemptId, i), queryFn: () => api.attemptItem(attemptId, i), staleTime: Infinity, gcTime: 0, retry: 1 })),
  });
  const itemData = (i: number) => items[indices.indexOf(i)]?.data;
  const respOf = (i: number) => (i in responses ? responses[i]! : itemData(i)?.response ?? null);
  const flagOf = (i: number) => (i in flags ? flags[i]! : itemData(i)?.flagged ?? false);

  const setSaveState = (i: number, s: SaveState) => {
    saveRef.current = { ...saveRef.current, [i]: s };
    setSave(saveRef.current);
  };

  // The server submits at the deadline (§4.4); fetch the result, retrying while it finishes.
  const finishFromServer = React.useCallback(async () => {
    if (finished.current) return;
    finished.current = true;
    for (let tries = 0; tries < 6; tries++) {
      try {
        onDone(await api.attemptResult(attemptId));
        return;
      } catch (e) {
        if (errorCode(e) !== "NOT_SUBMITTED") {
          setError(errorMessage(e));
          break;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    finished.current = false;
  }, [attemptId, onDone]);

  const doSave = (i: number) => {
    const v = latest.current[i];
    if (!v) return;
    delete timers.current[i];
    setSaveState(i, "saving");
    queues.current[i] = (queues.current[i] ?? Promise.resolve())
      .then(() => api.saveAnswer(attemptId, i, v))
      .then(() => {
        if (latest.current[i] === v) setSaveState(i, "saved");
      })
      .catch((e) => {
        if (errorCode(e) === "TIME_UP" || errorCode(e) === "ATTEMPT_CLOSED") void finishFromServer();
        else setSaveState(i, "error");
      });
  };

  const change = (i: number, response: ItemResponse, opts?: { debounce?: boolean }) => {
    setResponses((r) => ({ ...r, [i]: response }));
    latest.current[i] = { response, flagged: flagOf(i) };
    clearTimeout(timers.current[i]);
    if (opts?.debounce) {
      setSaveState(i, "saving");
      timers.current[i] = setTimeout(() => doSave(i), 600);
    } else doSave(i);
  };

  const toggleFlag = (i: number) => {
    const f = !flagOf(i);
    setFlags((x) => ({ ...x, [i]: f }));
    latest.current[i] = { response: respOf(i), flagged: f };
    doSave(i);
  };

  const flushAll = async () => {
    for (const i of Object.keys(timers.current).map(Number)) {
      clearTimeout(timers.current[i]);
      doSave(i);
    }
    await Promise.all(Object.values(queues.current));
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await flushAll();
      if (Object.values(saveRef.current).includes("error")) {
        setError(t("exam.unsavedBlock"));
        return;
      }
      const r = await api.submitAttempt(attemptId, submitKey.current);
      finished.current = true;
      onDone(r);
    } catch (e) {
      if (errorCode(e) === "TIME_UP" || errorCode(e) === "ATTEMPT_CLOSED") void finishFromServer();
      else setError(errorMessage(e));
    } finally {
      setSubmitting(false);
      setConfirm(false);
    }
  };

  // Answered and flagged: the server's view, updated by local changes.
  const answered = new Set(state.data?.answered ?? []);
  const flagged = new Set(state.data?.flagged ?? []);
  for (const [k, r] of Object.entries(responses)) {
    if (isAnswered(r)) answered.add(Number(k));
    else answered.delete(Number(k));
  }
  for (const [k, f] of Object.entries(flags)) {
    if (f) flagged.add(Number(k));
    else flagged.delete(Number(k));
  }
  const unanswered = total - answered.size;

  if (state.isError) return <ErrorState mascot="concerned" message={errorMessage(state.error)} onRetry={() => state.refetch()} />;

  const question = (i: number) => {
    const q = items[indices.indexOf(i)];
    return (
      <Card key={i} className="rise-in flex flex-col gap-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-small font-semibold text-fg-muted">
            <span className="text-brand-primary">Q{String(i).padStart(2, "0")}</span> / {String(total).padStart(2, "0")}
            <span className="sr-only"> {t("exam.questionN", { n: i, total })}</span>
          </h2>
          <span className="ml-auto flex items-center gap-3">
            <SaveBadge state={save[i]} onRetry={() => doSave(i)} />
            {exam.allow_flag && (
              <Button variant={flagOf(i) ? "secondary" : "ghost"} size="sm" aria-pressed={flagOf(i)} icon={<Flag className={cn("h-4 w-4", flagOf(i) && "text-status-warning")} aria-hidden />} onClick={() => toggleFlag(i)}>
                {flagOf(i) ? t("exam.flaggedLabel") : t("exam.flag")}
              </Button>
            )}
          </span>
        </div>
        {q?.isError ? (
          <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
        ) : !q?.data ? (
          <div className="flex flex-col gap-2" aria-busy>
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : (
          <QuestionRenderer q={q.data.question} response={respOf(i)} idPrefix={`q${i}`} onChange={(r, o) => change(i, r, o)} />
        )}
      </Card>
    );
  };

  const submitButton = (
    <Button size="lg" icon={<Send className="h-4 w-4" aria-hidden />} onClick={() => setConfirm(true)} loading={submitting} className="w-full sm:w-auto">
      {t("exam.reviewSubmit")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-[200px] flex-1 items-center gap-3">
          <div className="h-1.5 max-w-[240px] flex-1 overflow-hidden rounded-[3px] bg-surface-sunken" aria-hidden>
            <div className="h-full rounded-[3px] bg-brand-primary transition-[width] duration-500" style={{ width: `${Math.round((answered.size / Math.max(1, total)) * 100)}%` }} />
          </div>
          <p className="font-mono text-small text-fg-muted">{t("exam.progress", { a: answered.size, total })}</p>
        </div>
        <div className="flex items-center gap-3">
          {headerExtra}
          {state.data?.deadline_at && <ExamTimer deadline={state.data.deadline_at} serverNow={state.data.server_now} onExpire={() => setTimeout(() => void finishFromServer(), 2500)} />}
        </div>
      </div>

      {layout === "all" ? (
        <div className="flex flex-col gap-4">
          {indices.map(question)}
          <div className="flex justify-end">{submitButton}</div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
          <section aria-label={t("exam.questionN", { n, total })} className="flex min-w-0 flex-col gap-3">
            {question(n)}
            <div className="flex items-center justify-between gap-2">
              <Button variant="secondary" disabled={n === 1} onClick={() => setN(n - 1)} icon={<ChevronLeft className="h-4 w-4" aria-hidden />}>
                {t("common.previous")}
              </Button>
              {n < total ? (
                <Button variant="secondary" onClick={() => setN(n + 1)}>
                  {t("common.next")} <ChevronRight className="h-4 w-4" aria-hidden />
                </Button>
              ) : (
                submitButton
              )}
            </div>
          </section>
          <aside className="flex flex-col gap-4 rounded-card bg-surface-raised p-4 shadow-card lg:sticky lg:top-20 lg:self-start">
            <QuestionNavigator total={total} current={n} answered={[...answered]} flagged={[...flagged]} onGo={setN} />
            {n < total && <div className="hidden lg:block">{submitButton}</div>}
          </aside>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-tile bg-status-danger/10 p-3 text-small text-status-danger">
          {error}
        </p>
      )}

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("exam.confirmTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              {t("exam.keepWorking")}
            </Button>
            <Button onClick={() => void submit()} loading={submitting}>
              {t("exam.submit")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2 text-small">
          <p>{t("exam.confirmBody", { a: answered.size, total })}</p>
          {unanswered > 0 && <p className="font-semibold">{t("exam.confirmUnanswered", { n: unanswered })}</p>}
          {flagged.size > 0 && <p>{t("exam.confirmFlagged", { n: flagged.size })}</p>}
          <p className="text-fg-muted">{t("exam.confirmFinal")}</p>
        </div>
      </Dialog>
    </div>
  );
}
