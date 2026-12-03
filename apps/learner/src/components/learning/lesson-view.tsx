"use client";
/*
 * Lesson (§3.1), Build Mode. Reading first, then a checkpoint card. "Run checks" grades the answers
 * and prints the result in a dark console docked at the bottom, line by line, the way a test runner
 * would: a pass or a not-quite per question, then a summary with the XP earned.
 */
import * as React from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CloudOff, Play, X } from "lucide-react";
import { Button, buttonClasses, cn, MonoLabel, useT } from "@cohort/ui";
import type { UnitDetail } from "@cohort/api-client";
import { api, errorMessage } from "@/lib/api";
import { enqueue } from "@/lib/outbox";
import { stagger } from "@/components/motion";
import { Blocks } from "./blocks";
import { LessonGuide, ModuleSteps } from "./lesson-rails";

export function PrevNext({ unit }: { unit: UnitDetail }) {
  const t = useT();
  return (
    <nav className="mt-10 flex items-center justify-between gap-3" aria-label="Unit navigation">
      {unit.prev_unit_id ? (
        <Link href={`/units/${unit.prev_unit_id}`} className={buttonClasses("ghost")}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> {t("common.previous")}
        </Link>
      ) : (
        <span />
      )}
      {unit.next_unit_id && (
        // Primary only once the lesson is complete, so the screen never has two competing primaries (§17.3 #2).
        <Link href={`/units/${unit.next_unit_id}`} className={buttonClasses(unit.status === "completed" ? "primary" : "secondary")}>
          {t("common.next")} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}

type Result = { kind: "done" | "wrong" | "queued"; xp?: number; incorrect?: string[]; dismissed?: boolean; run: number };

export function LessonView({ unit }: { unit: UnitDetail }) {
  const t = useT();
  const qc = useQueryClient();
  const endRef = React.useRef<HTMLDivElement>(null);
  const articleRef = React.useRef<HTMLElement>(null);
  const [reachedEnd, setReachedEnd] = React.useState(false);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [result, setResult] = React.useState<Result | null>(null);
  const runs = React.useRef(0);

  React.useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setReachedEnd(true), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const complete = useMutation({
    mutationFn: () => api.completeUnit(unit.id, { check_answers: answers, reached_end: reachedEnd }),
    onSuccess: (r) => {
      runs.current += 1;
      setResult(r.completed ? { kind: "done", xp: r.xp_awarded, run: runs.current } : { kind: "wrong", incorrect: r.incorrect, run: runs.current });
      if (r.completed) void qc.invalidateQueries();
    },
    onError: () => {
      if (!navigator.onLine) {
        enqueue({ kind: "complete_unit", unitId: unit.id, body: { check_answers: answers, reached_end: reachedEnd }, queuedAt: new Date().toISOString() });
        setResult({ kind: "queued", run: runs.current });
      }
    },
  });

  const qs = unit.check_questions;
  const answeredN = qs.filter((q) => answers[q.id]).length;
  const allAnswered = answeredN === qs.length;
  const done = unit.status === "completed" || result?.kind === "done";
  const showConsole = result && (result.kind === "done" || result.kind === "wrong") && !result.dismissed;

  return (
    // Wide screens: module steps on the left (xl+), the lesson guide on the right (lg+), reading column in between.
    <div className="mx-auto grid w-full max-w-[1680px] gap-10 px-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:px-8 xl:grid-cols-[260px_minmax(0,760px)_300px] xl:justify-between xl:gap-14 xl:px-10 min-[1700px]:grid-cols-[300px_minmax(0,800px)_340px]">
    <aside className="hidden xl:block">
      <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto py-10 [scrollbar-width:thin]">
        <ModuleSteps unit={unit} />
      </div>
    </aside>
    <article ref={articleRef} className="w-full min-w-0 py-6 sm:py-10">
      <MonoLabel tone="brand">{unit.module_title}</MonoLabel>
      <h1 className="mb-6 mt-2 text-[clamp(1.75rem,4vw,2.5rem)] font-bold leading-[1.1]">{unit.title}</h1>
      <Blocks blocks={unit.blocks} />

      <div ref={endRef} />

      {qs.length > 0 && (
        <section aria-labelledby="check-h" className="mt-12 rounded-card bg-surface-raised p-4 shadow-card sm:p-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <MonoLabel>{t("lesson.checkLabel")}</MonoLabel>
              <h2 id="check-h" className="mt-1 text-h2">
                {t("lesson.checkTitle")}
              </h2>
            </div>
            <p className="shrink-0 font-mono text-small text-fg-muted" aria-live="polite">
              {t("lesson.answeredCount", { n: answeredN, total: qs.length })}
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setResult(null);
              complete.mutate();
            }}
            className="mt-6 flex flex-col gap-8"
          >
            {qs.map((q, qi) => {
              const wrong = result?.kind === "wrong" && result.incorrect?.includes(q.id);
              return (
                <fieldset key={q.id} className={cn("flex flex-col gap-2", wrong && "shake")} aria-describedby={wrong ? `${q.id}-err` : undefined}>
                  <legend className="mb-3 flex gap-3 text-[18px] font-semibold leading-snug">
                    <span className="mt-0.5 shrink-0 font-mono text-small font-semibold text-brand-primary">Q{qi + 1}</span>
                    <span>{q.prompt}</span>
                  </legend>
                  {q.options.map((o, oi) => {
                    const picked = answers[q.id] === o.id;
                    return (
                      <label
                        key={o.id}
                        className={cn(
                          "relative flex min-h-[54px] cursor-pointer items-center gap-3 rounded-tile px-3 py-2 text-body transition-[background-color,color,transform] duration-150 active:scale-[0.99]",
                          "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-primary",
                          picked && wrong
                            ? "bg-status-danger/10 font-medium text-fg"
                            : picked
                              ? "bg-brand-primary font-semibold text-brand-on"
                              : "bg-surface-sunken text-fg hover:bg-fg/[0.08]",
                          done && "pointer-events-none",
                        )}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={o.id}
                          checked={picked}
                          onChange={() => {
                            setAnswers((prev) => ({ ...prev, [q.id]: o.id }));
                            if (result?.kind === "wrong") setResult(null);
                          }}
                          // invisible but covering the whole row, so a tap anywhere lands on the radio itself
                          className="absolute inset-0 z-10 m-0 h-full w-full cursor-pointer appearance-none rounded-tile opacity-0"
                          disabled={done}
                        />
                        <span
                          aria-hidden
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-input font-mono text-small font-semibold",
                            picked && wrong ? "bg-status-danger text-surface-base" : picked ? "bg-white/20 text-brand-on" : "bg-surface-raised text-fg-muted",
                          )}
                        >
                          {picked && wrong ? <X className="h-4 w-4" strokeWidth={3} /> : String.fromCharCode(65 + oi)}
                        </span>
                        <span className="min-w-0">{o.text}</span>
                      </label>
                    );
                  })}
                  {wrong && (
                    <p id={`${q.id}-err`} className="mt-1 text-small font-medium text-status-danger">
                      {t("lesson.wrong")}
                    </p>
                  )}
                </fieldset>
              );
            })}

            {!done && (
              // Sticky run bar on phones: the thumb always reaches it.
              <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 bg-surface-raised/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:items-center sm:bg-transparent sm:p-0">
                <Button type="submit" size="lg" icon={<Play className="h-4 w-4" aria-hidden />} disabled={!allAnswered || !reachedEnd} loading={complete.isPending} className="w-full sm:w-auto">
                  {t("lesson.submitAnswers")}
                </Button>
                {!reachedEnd ? (
                  <p className="text-small text-fg-muted">{t("lesson.reachEnd")}</p>
                ) : !allAnswered ? (
                  <p className="text-small text-fg-muted">{t("lesson.answerAll")}</p>
                ) : null}
                {result?.kind === "queued" && (
                  <p role="status" className="flex items-center gap-2 text-small font-medium text-fg">
                    <CloudOff className="h-4 w-4" aria-hidden /> {t("lesson.queued")}
                  </p>
                )}
                {complete.isError && navigator.onLine && <p role="alert" className="text-small font-medium text-status-danger">{errorMessage(complete.error)}</p>}
              </div>
            )}
          </form>
        </section>
      )}

      {/* Check console: prints the run like a test runner. */}
      {showConsole && (
        <div role="status" aria-label={t("lesson.consoleLabel")} className="console-in fixed inset-x-0 bottom-0 z-40 sm:bottom-4 sm:px-4">
          <div className="mx-auto max-w-reading overflow-hidden bg-console text-console-fg shadow-overlay sm:rounded-card">
            <div className="flex items-center justify-between gap-3 bg-white/[0.04] px-4 py-2 font-mono text-caption text-console-muted">
              <span>
                <span className="text-console-accent">$</span> cohort check {unit.id}
              </span>
              <button
                type="button"
                onClick={() => setResult({ ...result, dismissed: true })}
                aria-label={t("lesson.sheetClose")}
                className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-input text-console-muted hover:bg-white/10 hover:text-console-fg"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <ol key={result.run} className="flex flex-col gap-1 px-4 pt-3 font-mono text-small">
              {qs.map((q, i) => {
                const bad = result.kind === "wrong" && result.incorrect?.includes(q.id);
                return (
                  <li key={q.id} className="print-line flex gap-3" style={stagger(i)}>
                    <span className={bad ? "text-console-fail" : "text-console-pass"}>{bad ? "✗" : "✓"}</span>
                    <span className="text-console-muted">Q{i + 1}</span>
                    <span className={bad ? "text-console-fail" : "text-console-fg"}>{bad ? t("lesson.consoleFail") : t("lesson.consolePass")}</span>
                  </li>
                );
              })}
            </ol>
            <div className="print-line flex flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:items-center sm:pb-4" style={stagger(qs.length)}>
              <div className="relative flex-1">
                <p className={cn("text-h3 font-semibold", result.kind === "done" ? "text-console-pass" : "text-console-fg")}>
                  {result.kind === "done"
                    ? t("lesson.consoleAllPass")
                    : t("lesson.consoleSome", { n: qs.length - (result.incorrect?.length ?? 0), total: qs.length })}
                </p>
                <p className="text-small text-console-muted">
                  {result.kind === "done" ? ((result.xp ?? 0) > 0 ? t("lesson.completed", { xp: result.xp ?? 0 }) : t("lesson.alreadyComplete")) : t("lesson.sheetWrongBody")}
                </p>
                {result.kind === "done" && (result.xp ?? 0) > 0 && (
                  <span aria-hidden className="xp-float pointer-events-none absolute -top-2 right-0 font-mono text-h3 font-semibold text-console-accent sm:right-6">
                    +{result.xp} XP
                  </span>
                )}
              </div>
              {result.kind === "done" && unit.next_unit_id ? (
                <Link href={`/units/${unit.next_unit_id}`} className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
                  {t("common.next")} <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
              ) : result.kind === "done" ? (
                <Button size="lg" variant="inverse" className="w-full sm:w-auto" onClick={() => setResult({ ...result, dismissed: true })}>
                  {t("lesson.sheetClose")}
                </Button>
              ) : (
                <Button
                  size="lg"
                  variant="inverse"
                  className="w-full sm:w-auto"
                  onClick={() => {
                    const first = result.incorrect?.[0];
                    setResult({ ...result, dismissed: true });
                    if (first) document.getElementById(`${first}-err`)?.scrollIntoView({ block: "center", behavior: "smooth" });
                  }}
                >
                  {t("lesson.sheetFix")}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {done && qs.length > 0 && result?.kind !== "done" && (
        <p role="status" className="mt-6 flex items-center gap-2 rounded-tile bg-status-success/10 p-3 text-small font-medium text-status-success">
          <CheckCircle2 className="h-5 w-5" aria-hidden /> {t("lesson.alreadyComplete")}
        </p>
      )}
      {result?.kind === "done" && !showConsole && (
        <p role="status" className="mt-6 flex items-center gap-2 rounded-tile bg-status-success/10 p-3 text-small font-medium text-status-success">
          <Check className="tick-draw h-5 w-5" aria-hidden /> {t("lesson.consoleAllPass")}
        </p>
      )}
      <PrevNext unit={{ ...unit, status: done ? "completed" : unit.status }} />
      {/* Room for the console so it never covers the last controls. */}
      {showConsole && <div aria-hidden className="h-56" />}
    </article>
    <aside className="hidden lg:block">
      <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto py-10 [scrollbar-width:thin]">
        <LessonGuide unit={unit} articleRef={articleRef} answered={answeredN} done={done} />
      </div>
    </aside>
    </div>
  );
}
