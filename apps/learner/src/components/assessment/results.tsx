"use client";
/*
 * Results (§4.4, §19.1): score, pass or fail, domain breakdown and, for quizzes and mocks,
 * a review of each question with explanations. Certification results show domain scores
 * only, never the missed questions, and may be "under review" first. No Kobi for
 * certification exams (§20.3).
 */
import Link from "next/link";
import { CheckCircle2, Eye, RotateCcw, XCircle, Zap } from "lucide-react";
import type { AttemptResult } from "@cohort/api-client";
import { Button, Card, Chip, Kobi, MonoLabel, buttonClasses, useT } from "@cohort/ui";
import { CountUp, stagger } from "@/components/motion";
import { DomainScoreBars } from "./parts";
import { describeResponse } from "./renderers";

export function ResultView({
  result,
  onRetake,
  next,
}: {
  result: AttemptResult;
  onRetake?: () => void;
  next?: { href: string; label: string };
}) {
  const t = useT();
  const cert = result.kind === "certification";
  const review = result.status === "under_review";

  return (
    <div className="flex flex-col gap-4">
      <Card className="rise-in flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-7">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <MonoLabel>{result.title}</MonoLabel>
          {review ? (
            <>
              <h1 className="flex items-center gap-2 text-h1">
                <Eye className="h-6 w-6 text-status-warning" aria-hidden /> {t("exam.underReview")}
              </h1>
              <p className="text-small">{t("exam.underReviewBody")}</p>
            </>
          ) : (
            <>
              <h1 className="pop-scale font-display text-[64px] font-bold leading-none tracking-[-0.03em]">
                <CountUp value={result.score} suffix="%" className={result.passed ? "text-status-success" : "text-fg"} />
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={result.passed ? "success" : "danger"} icon={result.passed ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <XCircle className="h-3 w-3" aria-hidden />}>
                  {result.passed ? t("exam.passed") : t("exam.notPassed")}
                </Chip>
                <span className="text-small text-fg-muted">{t("exam.passMark", { n: result.pass_mark })}</span>
                {result.xp_awarded > 0 && (
                  <Chip tone="brand" icon={<Zap className="h-3 w-3" aria-hidden />}>
                    +{result.xp_awarded} XP
                  </Chip>
                )}
              </div>
              <p className="text-body text-fg-muted">{result.passed ? t(`exam.passLine.${result.kind}`) : t(`exam.failLine.${result.kind}`)}</p>
            </>
          )}
        </div>
        {!cert && <Kobi pose={result.passed ? "well-done" : "concerned"} size={96} decorative className="self-center" />}
      </Card>

      {!review && result.domain_scores.length > 0 && (
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="text-h2">{t("exam.byDomain")}</h2>
          <DomainScoreBars scores={result.domain_scores} threshold={result.kind === "quiz" ? undefined : 75} />
          {cert && <p className="text-caption text-fg-muted">{t("exam.certNoReview")}</p>}
        </Card>
      )}

      {result.review && (
        <section aria-labelledby="review-h" className="flex flex-col gap-3">
          <h2 id="review-h" className="text-h2">
            {t("exam.reviewTitle")}
          </h2>
          {result.unscored_count > 0 && <p className="text-small text-fg-muted">{t("exam.trialNote")}</p>}
          <ol className="flex flex-col gap-3">
            {result.review.map((r, i) => (
              <li key={r.n} className="rise-in" style={stagger(i)}>
                <Card className="flex flex-col gap-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-small font-semibold text-fg-muted">Q{String(r.n).padStart(2, "0")}</span>
                    <span className="sr-only">{t("exam.questionShort", { n: r.n })}</span>
                    <Chip tone={r.correct ? "success" : "danger"} icon={r.correct ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <XCircle className="h-3 w-3" aria-hidden />}>
                      {r.correct ? t("exam.correct") : t("exam.incorrect")}
                    </Chip>
                  </div>
                  <p className="text-body font-semibold">{r.question.stem}</p>
                  <p className="text-small">
                    <span className="font-semibold">{t("exam.yourAnswer")}</span> {describeResponse(r.question, r.response)}
                  </p>
                  {!r.correct && (
                    <p className="text-small">
                      <span className="font-semibold">{t("exam.correctAnswer")}</span> {r.correct_answer}
                    </p>
                  )}
                  <div className="rounded-tile bg-brand-primary/5 p-3 text-small">
                    <MonoLabel tone="brand" className="mb-1">{t("exam.why")}</MonoLabel>
                    <p>{r.explanation}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {onRetake && (
          <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={onRetake}>
            {t("exam.retake")}
          </Button>
        )}
        {next && (
          <Link href={next.href} className={buttonClasses("primary")}>
            {next.label}
          </Link>
        )}
      </div>
    </div>
  );
}
