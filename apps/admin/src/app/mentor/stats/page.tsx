"use client";
import { useQuery } from "@tanstack/react-query";
import { ErrorState, Skeleton, StatTile, useT } from "@cohort/ui";
import { api, errorMessage } from "@/lib/api";

export default function MentorStatsPage() {
  const t = useT();
  const q = useQuery({ queryKey: ["mentor-stats"], queryFn: api.mentorStats });
  return (
    <div className="flex flex-col gap-4">
      <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.mentor")}</p>
      <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{t("mentor.statsTitle")}</h1>
      {q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label={t("mentor.reviewsMonth")} value={q.data.reviews_this_month} />
          <StatTile label={t("mentor.avgTime")} value={t("mentor.hours", { n: q.data.avg_hours_to_review })} />
          <StatTile label={t("mentor.agreement")} value={`${Math.round(q.data.agreement_rate * 100)}%`} />
          <StatTile label={t("mentor.capacity")} value={q.data.capacity_per_week} sub={t("mentor.open", { n: q.data.assigned_open })} />
        </div>
      )}
    </div>
  );
}
