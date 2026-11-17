"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Target } from "lucide-react";
import { buttonClasses, Card, ErrorState, ProgressBar, Skeleton, SpeechBubble, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { unitIcon } from "@/components/learning/status";
import { AccessBanner } from "@/components/access/access-banner";
import { ReadinessSummary } from "@/components/readiness/summary";

export default function HomePage() {
  const t = useT();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const enrollments = useQuery({ queryKey: qk.enrollments, queryFn: api.listEnrollments });
  const enrollment = enrollments.data?.[0];
  const next = useQuery({
    queryKey: qk.next(enrollment?.id ?? ""),
    queryFn: () => api.getNext(enrollment!.id),
    enabled: !!enrollment,
  });

  if (enrollments.isError) return <ErrorState message={errorMessage(enrollments.error)} onRetry={() => enrollments.refetch()} />;

  const Icon = next.data ? unitIcon[next.data.unit_type] : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        {me.data ? (
          <h1 className="text-h1 tracking-tight">{t("home.greeting", { name: me.data.name.split(" ")[0] ?? "" })}</h1>
        ) : (
          <Skeleton className="h-8 w-64" />
        )}
        {me.data && !me.data.kobi_quiet && <SpeechBubble pose="hello" size={52}>{t("home.kobiHello")}</SpeechBubble>}
      </div>

      <AccessBanner />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="inline-flex rounded-input border-[1.5px] border-ink bg-brand-secondary px-2 py-0.5 text-caption font-semibold uppercase tracking-wide text-brand-on-secondary">
            {t("home.continueTitle")}
          </p>
          {next.data && Icon ? (
            <>
              <p className="mt-2 flex items-center gap-2 text-h2">
                <Icon className="h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
                <span className="truncate">{next.data.unit_title}</span>
              </p>
              <p className="text-small text-fg-muted">{t("home.inModule", { module: next.data.module_title, level: next.data.level_name })}</p>
            </>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          )}
        </div>
        {next.data && (
          <Link
            href={`/units/${next.data.unit_id}`}
            className={buttonClasses("primary", "lg")}
          >
            {t("home.continue")} <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        )}
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="flex flex-col gap-3">
          <h2 className="text-h3">{t("home.trackProgress")}</h2>
          {enrollment ? (
            <Link href={`/learn/${enrollment.track_slug}`} className="flex flex-col gap-2 rounded-input hover:bg-surface-sunken">
              <span className="text-body font-medium">{enrollment.track_name}</span>
              <ProgressBar value={enrollment.percent} label={t("common.percentComplete", { n: enrollment.percent })} />
              <span className="text-caption text-fg-muted">
                {t("common.percentComplete", { n: enrollment.percent })} · {t("home.cohort", { name: enrollment.cohort_name })}
              </span>
            </Link>
          ) : (
            <Skeleton className="h-16 w-full" />
          )}
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-h3">
            <Target className="h-4 w-4 text-brand-primary" aria-hidden /> {t("home.todayGoal")}
          </h2>
          <p className="text-small text-fg-muted">{t("home.todayGoalBody")}</p>
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-h3">
            <CalendarDays className="h-4 w-4 text-brand-primary" aria-hidden /> {t("home.upcoming")}
          </h2>
          <p className="text-small text-fg-muted">{t("home.noUpcoming")}</p>
        </Card>
      </div>
      <ReadinessSummary />
    </div>
  );
}
