"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Repeat } from "lucide-react";
import { Chip, DataTable, ErrorState, useT, type Column } from "@cohort/ui";
import type { MentorQueueItem } from "@cohort/api-client";
import { api, errorMessage } from "@/lib/api";

export default function MentorQueuePage() {
  const t = useT();
  const router = useRouter();
  const q = useQuery({ queryKey: ["mentor-queue"], queryFn: api.mentorQueue });

  const columns: Column<MentorQueueItem>[] = [
    { key: "learner", header: t("mentor.learner"), value: (r) => r.learner_name },
    {
      key: "project",
      header: t("mentor.project"),
      value: (r) => r.project_title,
      render: (r) => (
        <span className="flex flex-wrap items-center gap-1">
          <Link href={`/mentor/review/${r.submission_id}`} className="font-semibold text-brand-primary underline-offset-2 hover:underline">{r.project_title}</Link>
          {r.attempt > 1 && <Chip>{t("mentor.attempt", { n: r.attempt })}</Chip>}
          {r.second_review && (
            <Chip tone="info" icon={<Repeat className="h-3 w-3" aria-hidden />}>
              {t("mentor.secondReview")}
            </Chip>
          )}
        </span>
      ),
    },
    { key: "track", header: t("mentor.track"), value: (r) => r.track_name, hideBelow: "md" },
    {
      key: "waiting",
      header: t("mentor.waiting"),
      value: (r) => r.waiting_days,
      render: (r) =>
        r.waiting_days > 5 ? (
          <Chip tone="warning" icon={<AlertTriangle className="h-3 w-3" aria-hidden />}>
            {t("mentor.days", { n: r.waiting_days })} · {t("mentor.overdue")}
          </Chip>
        ) : (
          t("mentor.days", { n: r.waiting_days })
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.mentor")}</p>
        <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{t("mentor.queueTitle")}</h1>
        <p className="text-small text-fg-muted">{t("mentor.queueIntro")}</p>
      </div>
      {q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : (
        <DataTable
          caption={t("mentor.queueTitle")}
          rows={q.data}
          loading={q.isLoading}
          columns={columns}
          rowKey={(r) => r.submission_id}
          onRowClick={(r) => router.push(`/mentor/review/${r.submission_id}`)}
          emptyTitle={t("mentor.empty")}
          filterPlaceholder={t("common.search")}
        />
      )}
    </div>
  );
}
