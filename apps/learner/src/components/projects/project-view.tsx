"use client";
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, CircleDot, MessageSquareText, RefreshCw, Send } from "lucide-react";
import { Button, Card, Chip, Field, Input, Textarea, cn, useT, type Tone } from "@cohort/ui";
import type { ProjectStatus, ProjectSubmission, UnitDetail } from "@cohort/api-client";
import { ApiRequestError } from "@cohort/api-client";
import { api, errorMessage, qk } from "@/lib/api";
import { Blocks } from "@/components/learning/blocks";

export const statusTone: Record<ProjectStatus, Tone> = {
  submitted: "info",
  in_review: "brand",
  changes_requested: "warning",
  approved: "success",
};

export function ProjectStatusChip({ status }: { status: ProjectStatus }) {
  const t = useT();
  const Icon = status === "approved" ? CheckCircle2 : status === "changes_requested" ? RefreshCw : CircleDot;
  return (
    <Chip tone={statusTone[status]} icon={<Icon className="h-3 w-3" aria-hidden />}>
      {t(`project.status.${status}`)}
    </Chip>
  );
}

const STEPS: ProjectStatus[] = ["submitted", "in_review", "changes_requested", "approved"];

export function StatusTimeline({ sub }: { sub: ProjectSubmission }) {
  const t = useT();
  return (
    <ol className="flex flex-col gap-3" aria-label={t("project.timeline")}>
      {sub.history.map((h, i) => (
        <li key={i} className="flex items-start gap-3">
          {i === sub.history.length - 1 ? (
            <CircleDot className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" aria-hidden />
          )}
          <div>
            <p className="text-small font-medium">{t(`project.status.${h.status}`)}</p>
            <p className="text-caption text-fg-muted">{new Date(h.at).toLocaleString()}</p>
            {h.note && <p className="text-caption text-fg">{h.note}</p>}
          </div>
        </li>
      ))}
      {sub.status !== "approved" &&
        STEPS.slice(STEPS.indexOf(sub.status) + 1)
          .filter((s) => s !== "changes_requested")
          .map((s) => (
            <li key={s} className="flex items-start gap-3 opacity-60">
              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
              <p className="text-small">{t(`project.status.${s}`)}</p>
            </li>
          ))}
    </ol>
  );
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function ProjectView({ unit }: { unit: UnitDetail }) {
  const t = useT();
  const qc = useQueryClient();
  const brief = unit.project!;
  const mine = useQuery({ queryKey: qk.projects, queryFn: api.listMyProjects });
  const current = mine.data?.find((p) => p.unit_id === unit.id);

  const [repo, setRepo] = React.useState("");
  const [live, setLive] = React.useState("");
  const [writeup, setWriteup] = React.useState("");
  const [video, setVideo] = React.useState("");
  const [fieldErr, setFieldErr] = React.useState<{ field?: string; message: string } | null>(null);

  React.useEffect(() => {
    if (current) {
      setRepo(current.repo_url);
      setLive(current.live_url ?? "");
      setWriteup(current.writeup ?? "");
      setVideo(current.video_url ?? "");
    }
  }, [current]);

  const submit = useMutation({
    mutationFn: () => api.submitProject(unit.id, { repo_url: repo.trim(), live_url: live.trim() || undefined, writeup: writeup.trim() || undefined, video_url: video.trim() || undefined }),
    onSuccess: () => {
      setFieldErr(null);
      void qc.invalidateQueries({ queryKey: qk.projects });
    },
    onError: (e) => {
      const field = e instanceof ApiRequestError ? (e.details?.field as string | undefined) : undefined;
      setFieldErr({ field, message: errorMessage(e) });
    },
  });

  const canSubmit = !current || current.status === "changes_requested";
  const wc = words(writeup);
  const lastReview = current?.reviews[current.reviews.length - 1];

  return (
    <div className="mx-auto grid w-full max-w-content gap-6 px-4 py-6 lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.08em] text-fg-muted">{unit.module_title}</p>
          <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{unit.title}</h1>
        </div>
        <section aria-labelledby="brief-h">
          <h2 id="brief-h" className="text-h2">
            {t("project.brief")}
          </h2>
          <div className="max-w-reading">
            <Blocks blocks={brief.brief} />
          </div>
        </section>
        <section aria-labelledby="rubric-h" className="flex flex-col gap-2">
          <h2 id="rubric-h" className="text-h2">
            {t("project.rubric")}
          </h2>
          <ul className="flex flex-col gap-2">
            {brief.rubric.map((c) => (
              <li key={c.id} className="rounded-input p-3 bg-surface-sunken">
                <p className="text-small font-medium">{c.name}</p>
                <p className="text-small text-fg-muted">{c.description}</p>
              </li>
            ))}
          </ul>
          <p className="text-small text-fg-muted">{t("project.passRule", { rule: brief.pass_rule })}</p>
        </section>
      </div>

      <div className="flex flex-col gap-4">
        {current && (
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-h3">{t("project.timeline")}</h2>
              <div className="flex items-center gap-2">
                <span className="text-caption text-fg-muted">{t("project.attempt", { n: current.attempt })}</span>
                <ProjectStatusChip status={current.status} />
              </div>
            </div>
            <StatusTimeline sub={current} />
          </Card>
        )}

        {lastReview && (
          <Card className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 text-h3">
              <MessageSquareText className="h-4 w-4" aria-hidden /> {t("project.feedback")}
            </h2>
            <p className="text-small">{lastReview.feedback}</p>
            <ul className="flex flex-col gap-1">
              {brief.rubric.map((c) => (
                <li key={c.id} className="flex justify-between gap-2 text-small">
                  <span>{c.name}</span>
                  <span className="font-medium">{lastReview.rubric_scores[c.id] ?? "–"} / 4</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {canSubmit && (
          <Card>
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(repo.trim())) {
                  setFieldErr({ field: "repo_url", message: "Use a GitHub repository link like https://github.com/you/project." });
                  return;
                }
                if (wc > 500) {
                  setFieldErr({ field: "writeup", message: "Keep the write-up under 500 words." });
                  return;
                }
                submit.mutate();
              }}
              noValidate
            >
              <Field id="repo" label={t("project.repo")} hint={t("project.repoHint")} error={fieldErr?.field === "repo_url" ? fieldErr.message : undefined}>
                {(p) => <Input {...p} type="url" inputMode="url" required value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="https://github.com/you/project" />}
              </Field>
              <Field id="live" label={t("project.live")}>
                {(p) => <Input {...p} type="url" inputMode="url" placeholder={t("placeholders.liveUrl")} value={live} onChange={(e) => setLive(e.target.value)} />}
              </Field>
              <Field id="writeup" label={t("project.writeup")} hint={t("project.words", { n: wc })} error={fieldErr?.field === "writeup" ? fieldErr.message : undefined}>
                {(p) => <Textarea {...p} rows={6} placeholder={t("placeholders.writeup")} value={writeup} onChange={(e) => setWriteup(e.target.value)} />}
              </Field>
              {brief.allows_video && (
                <Field id="video" label={t("project.video")}>
                  {(p) => <Input {...p} type="url" placeholder={t("placeholders.videoUrl")} value={video} onChange={(e) => setVideo(e.target.value)} />}
                </Field>
              )}
              {fieldErr && !fieldErr.field && (
                <p role="alert" className="text-small text-status-danger">
                  {fieldErr.message}
                </p>
              )}
              <Button type="submit" size="lg" icon={<Send className="h-4 w-4" aria-hidden />} loading={submit.isPending}>
                {current ? t("project.resubmit") : t("project.submit")}
              </Button>
            </form>
          </Card>
        )}
        {submit.isSuccess && (
          <p role="status" className={cn("text-small text-status-success")}>
            {t("project.submittedOk")}
          </p>
        )}
      </div>
    </div>
  );
}
