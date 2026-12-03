"use client";
import * as React from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, CloudOff } from "lucide-react";
import { Button, buttonClasses, Card, cn, Kobi, useT } from "@cohort/ui";
import type { UnitDetail } from "@cohort/api-client";
import { api, errorMessage } from "@/lib/api";
import { enqueue } from "@/lib/outbox";
import { Blocks } from "./blocks";

export function PrevNext({ unit }: { unit: UnitDetail }) {
  const t = useT();
  return (
    <nav className="mt-8 flex items-center justify-between gap-3 border-t border-ink pt-4" aria-label="Unit navigation">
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

export function LessonView({ unit }: { unit: UnitDetail }) {
  const t = useT();
  const qc = useQueryClient();
  const endRef = React.useRef<HTMLDivElement>(null);
  const [reachedEnd, setReachedEnd] = React.useState(false);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [result, setResult] = React.useState<{ kind: "done" | "wrong" | "queued"; xp?: number; incorrect?: string[] } | null>(null);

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
      setResult(r.completed ? { kind: "done", xp: r.xp_awarded } : { kind: "wrong", incorrect: r.incorrect });
      if (r.completed) void qc.invalidateQueries();
    },
    onError: () => {
      if (!navigator.onLine) {
        enqueue({ kind: "complete_unit", unitId: unit.id, body: { check_answers: answers, reached_end: reachedEnd }, queuedAt: new Date().toISOString() });
        setResult({ kind: "queued" });
      }
    },
  });

  const allAnswered = unit.check_questions.every((q) => answers[q.id]);
  const done = unit.status === "completed" || result?.kind === "done";

  return (
    <article className="mx-auto w-full max-w-reading px-4 py-6 sm:py-10">
      <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{unit.module_title}</p>
      <h1 className="mb-4 text-h1 sm:text-display">{unit.title}</h1>
      <Blocks blocks={unit.blocks} />

      <div ref={endRef} />

      {unit.check_questions.length > 0 && (
        <Card className="mt-8 flex flex-col gap-4 p-5">
          <div>
            <h2 className="text-h2">{t("lesson.checkTitle")}</h2>
            <p className="text-small text-fg-muted">{t("lesson.checkBody")}</p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setResult(null);
              complete.mutate();
            }}
            className="flex flex-col gap-5"
          >
            {unit.check_questions.map((q, qi) => {
              const wrong = result?.kind === "wrong" && result.incorrect?.includes(q.id);
              return (
                <fieldset key={q.id} className="flex flex-col gap-2" aria-describedby={wrong ? `${q.id}-err` : undefined}>
                  <legend className="mb-1 text-body font-medium">
                    {qi + 1}. {q.prompt}
                  </legend>
                  {q.options.map((o) => (
                    <label
                      key={o.id}
                      className={cn(
                        "flex min-h-touch cursor-pointer items-center gap-3 rounded-input border border-ink px-3 text-small",
                        answers[q.id] === o.id ? "bg-brand-primary/10 font-semibold" : "hover:bg-surface-sunken",
                      )}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        value={o.id}
                        checked={answers[q.id] === o.id}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                        className="h-4 w-4 accent-[rgb(var(--brand-primary))]"
                        disabled={done}
                      />
                      {o.text}
                    </label>
                  ))}
                  {wrong && (
                    <p id={`${q.id}-err`} className="text-small text-status-danger">
                      {t("lesson.wrong")}
                    </p>
                  )}
                </fieldset>
              );
            })}

            {done ? (
              <p role="status" className="flex items-center gap-2 text-small font-medium text-status-success">
                <Kobi pose="well-done" size={48} decorative />
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {result?.kind === "done" && (result.xp ?? 0) > 0 ? t("lesson.completed", { xp: result.xp ?? 0 }) : t("lesson.alreadyComplete")}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <Button type="submit" size="lg" disabled={!allAnswered || !reachedEnd} loading={complete.isPending} className="self-start">
                  {t("lesson.submitAnswers")}
                </Button>
                {!reachedEnd && <p className="text-caption text-fg-muted">{t("lesson.reachEnd")}</p>}
                {result?.kind === "queued" && (
                  <p role="status" className="flex items-center gap-2 text-small text-fg">
                    <CloudOff className="h-4 w-4" aria-hidden /> {t("lesson.queued")}
                  </p>
                )}
                {complete.isError && navigator.onLine && <p role="alert" className="text-small text-status-danger">{errorMessage(complete.error)}</p>}
              </div>
            )}
          </form>
        </Card>
      )}
      <PrevNext unit={{ ...unit, status: done ? "completed" : unit.status }} />
    </article>
  );
}
