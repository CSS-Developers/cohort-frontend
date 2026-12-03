"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ExternalLink, RefreshCw, XCircle } from "lucide-react";
import { Button, Card, Chip, ErrorState, Field, Skeleton, Textarea, cn, useT } from "@cohort/ui";
import { api, errorMessage } from "@/lib/api";

/** Parses rules like "No criterion below 2 and a total of at least 15." */
function parseRule(rule: string): { min: number; total: number } {
  const min = Number(rule.match(/below (\d)/)?.[1] ?? 1);
  const total = Number(rule.match(/at least (\d+)/)?.[1] ?? 0);
  return { min, total };
}

export default function ReviewPage() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ["mentor-review", id], queryFn: () => api.mentorReview(id) });
  const [scores, setScores] = React.useState<Record<string, number>>({});
  const [comments, setComments] = React.useState<Record<string, string>>({});
  const [feedback, setFeedback] = React.useState("");

  const send = useMutation({
    mutationFn: (outcome: "approve" | "request_changes") =>
      api.postReview({ submission_id: id, rubric_scores: scores, criterion_comments: comments, feedback, outcome }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["mentor-queue"] });
      router.push("/mentor");
    },
  });

  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-96 w-full" />;

  const { submission: s, brief } = q.data;
  // The API's rubric gives the range and pass rule as numbers; older briefs only have the sentence.
  const rule = parseRule(brief.pass_rule);
  const scale = brief.scoring ?? { min: 1, max: 4, total: rule.total, criterion_min: {} as Record<string, number> };
  const points = Array.from({ length: scale.max - scale.min + 1 }, (_, i) => scale.min + i);
  const values = brief.rubric.map((c) => scores[c.id]);
  const complete = values.every((v) => v !== undefined);
  const total = values.reduce<number>((a, v) => a + (v ?? 0), 0);
  const meets = complete && brief.rubric.every((c) => (scores[c.id] ?? 0) >= (scale.criterion_min[c.id] ?? rule.min)) && total >= scale.total;

  return (
    <div className="flex flex-col gap-4">
      <Link href="/mentor" className="inline-flex min-h-touch items-center gap-1 self-start text-small text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("mentor.queueTitle")}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <p className="basis-full font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.mentor")}</p>
        <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{s.unit_title}</h1>
        <Chip>{t("mentor.attempt", { n: s.attempt })}</Chip>
      </div>
      <p className="text-small text-fg-muted">{s.learner_name}</p>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Submission on the left (§19.2) */}
        <section aria-labelledby="sub-h" className="flex flex-col gap-3">
          <h2 id="sub-h" className="text-h2">
            {t("mentor.submission")}
          </h2>
          <Card className="flex flex-col gap-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-small">
              <dt className="text-fg-muted">{t("mentor.repo")}</dt>
              <dd>
                <a href={s.repo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-brand-primary underline">
                  {s.repo_url} <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                </a>
              </dd>
              {s.live_url && (
                <>
                  <dt className="text-fg-muted">{t("mentor.live")}</dt>
                  <dd>
                    <a href={s.live_url} target="_blank" rel="noopener noreferrer" className="break-all text-brand-primary underline">
                      {s.live_url}
                    </a>
                  </dd>
                </>
              )}
              {s.video_url && (
                <>
                  <dt className="text-fg-muted">{t("mentor.video")}</dt>
                  <dd>
                    <a href={s.video_url} target="_blank" rel="noopener noreferrer" className="break-all text-brand-primary underline">
                      {s.video_url}
                    </a>
                  </dd>
                </>
              )}
            </dl>
            {s.writeup && (
              <div>
                <h3 className="text-h3">{t("mentor.writeup")}</h3>
                <p className="whitespace-pre-wrap text-small">{s.writeup}</p>
              </div>
            )}
          </Card>
          <Card>
            <h3 className="mb-2 text-h3">{t("mentor.history")}</h3>
            <ol className="flex flex-col gap-1 text-small">
              {s.history.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-fg-muted">{new Date(h.at).toLocaleDateString()}</span>
                  <span>{h.status.replace("_", " ")}</span>
                  {h.note && <span className="text-fg-muted">· {h.note}</span>}
                </li>
              ))}
            </ol>
          </Card>
        </section>

        {/* Rubric on the right */}
        <section aria-labelledby="rubric-h" className="flex flex-col gap-3">
          <h2 id="rubric-h" className="text-h2">
            {t("mentor.rubric")}
          </h2>
          <Card className="flex flex-col gap-4">
            {brief.rubric.map((c) => (
              <fieldset key={c.id} className="flex flex-col gap-2">
                <legend className="text-small font-medium">{c.name}</legend>
                <p className="text-caption text-fg-muted">{c.description}</p>
                <div role="radiogroup" aria-label={t("mentor.score", { name: c.name })} className="flex gap-2">
                  {points.map((n) => (
                    <label
                      key={n}
                      className={cn(
                        "flex min-h-touch min-w-touch cursor-pointer items-center justify-center rounded-input border text-small font-semibold",
                        scores[c.id] === n ? "border-ink bg-brand-primary text-brand-on" : "border-ink hover:bg-brand-secondary/30",
                      )}
                    >
                      <input type="radio" className="sr-only" name={c.id} value={n} checked={scores[c.id] === n} onChange={() => setScores((p) => ({ ...p, [c.id]: n }))} />
                      {n}
                    </label>
                  ))}
                </div>
                <Textarea
                  aria-label={t("mentor.commentFor", { name: c.name })}
                  placeholder={t("mentor.commentFor", { name: c.name })}
                  rows={2}
                  value={comments[c.id] ?? ""}
                  onChange={(e) => setComments((p) => ({ ...p, [c.id]: e.target.value }))}
                />
              </fieldset>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink pt-3 text-small">
              <span className="font-medium">{t("mentor.total", { total, max: brief.rubric.length * scale.max })}</span>
              {complete && (
                <Chip tone={meets ? "success" : "warning"} icon={meets ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <XCircle className="h-3 w-3" aria-hidden />}>
                  {meets ? t("mentor.meetsRule") : t("mentor.missesRule")}
                </Chip>
              )}
            </div>
            <p className="text-caption text-fg-muted">{t("mentor.passRule", { rule: brief.pass_rule })}</p>
            <Field id="feedback" label={t("mentor.feedback")} hint={t("mentor.feedbackHint")}>
              {(p) => <Textarea {...p} rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} />}
            </Field>
            {send.isError && (
              <p role="alert" className="text-small text-status-danger">
                {errorMessage(send.error)}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                icon={<RefreshCw className="h-4 w-4" aria-hidden />}
                disabled={!complete || !feedback.trim()}
                loading={send.isPending && send.variables === "request_changes"}
                onClick={() => send.mutate("request_changes")}
              >
                {t("mentor.requestChanges")}
              </Button>
              <Button
                icon={<CheckCircle2 className="h-4 w-4" aria-hidden />}
                disabled={!meets || !feedback.trim()}
                loading={send.isPending && send.variables === "approve"}
                onClick={() => send.mutate("approve")}
              >
                {t("mentor.approve")}
              </Button>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
