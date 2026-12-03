"use client";
/*
 * Learner home (§19.1) in branch A's dashboard layout: greeting hero, access banner, the dark
 * "continue" band (the one primary action, §17.3 #2), path and readiness panels, and a side rail
 * with access and streak.
 */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Target } from "lucide-react";
import {
  buttonClasses,
  ErrorState,
  InverseBand,
  linkAction,
  MonoLabel,
  PageHero,
  Panel,
  PanelHeading,
  ProgressBar,
  RailCard,
  Skeleton,
  SpeechBubble,
  useT,
} from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { unitIcon } from "@/components/learning/status";
import { AccessBanner } from "@/components/access/access-banner";
import { ReadinessSummary } from "@/components/readiness/summary";
import { PageRail } from "@/components/shell/app-shell";

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? "home.greetingMorning" : h < 18 ? "home.greetingAfternoon" : "home.greetingEvening";
}

function HomeRail() {
  const t = useT();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const access = useQuery({ queryKey: qk.access, queryFn: api.access });
  const a = access.data;
  return (
    <PageRail>
      {a && (
        <RailCard
          label={t("home.rail.accessLabel")}
          status={t(`home.rail.state.${a.state}`)}
          action={
            <Link href="/billing" className={linkAction}>
              {t("home.rail.review")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        >
          <p>{a.idle_days ? t("home.rail.idle", { n: a.idle_days }) : t("home.rail.idleZero")}</p>
          <p className="mt-1">{t("home.rail.pauses", { n: a.pause_tokens_left })}</p>
        </RailCard>
      )}
      {me.data && (
        <RailCard label={t("home.rail.streakLabel")} number={me.data.streak_days}>
          <p>{t("home.rail.streakBody")}</p>
          <p className="mt-1">{t("home.rail.xp", { n: me.data.xp_total })}</p>
        </RailCard>
      )}
    </PageRail>
  );
}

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
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });

  return (
    <div className="flex flex-col gap-5">
      <HomeRail />
      {me.data ? (
        <PageHero
          eyebrow={t("home.eyebrow", { date: today })}
          lead={t(greetingKey())}
          accent={`${me.data.name.split(" ")[0] ?? ""}.`}
          lede={t("home.lede")}
          className="max-sm:pb-0 max-sm:pt-0"
        />
      ) : (
        <Skeleton className="h-40 w-full max-w-lg" />
      )}

      <AccessBanner />

      <InverseBand className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <MonoLabel tone="inverse">{t("home.continueLabel")}</MonoLabel>
          {next.data && Icon ? (
            <>
              <h2 className="mt-3 flex items-center gap-3 text-[28px] font-bold leading-tight tracking-[-0.05em]">
                <Icon className="h-6 w-6 shrink-0 text-inverse-label" aria-hidden />
                <span className="min-w-0 truncate">{next.data.unit_title}</span>
              </h2>
              <p className="mt-1 text-small text-inverse-muted">{t("home.inModule", { module: next.data.module_title, level: next.data.level_name })}</p>
            </>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              <div aria-hidden className="h-7 w-full max-w-72 animate-pulse rounded-input bg-white/10" />
              <div aria-hidden className="h-4 w-full max-w-48 animate-pulse rounded-input bg-white/10" />
            </div>
          )}
        </div>
        {next.data && (
          <Link href={`/units/${next.data.unit_id}`} className={buttonClasses("inverse", "lg", "shrink-0")}>
            {t("home.continue")} <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        )}
      </InverseBand>

      {me.data && (enrollment || !me.data.kobi_quiet) && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          {enrollment && (
            <Link href={`/learn/${enrollment.track_slug}`} className={buttonClasses("secondary")}>
              {t("home.openPath")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
          {!me.data.kobi_quiet && <SpeechBubble pose="hello" size={72}>{t("home.kobiHello")}</SpeechBubble>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel>
          <PanelHeading
            label={t("home.pathLabel")}
            action={
              enrollment && (
                <Link href={`/learn/${enrollment.track_slug}`} className={linkAction}>
                  {t("home.viewMap")} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )
            }
          />
          {enrollment ? (
            <>
              <h3 className="mt-3 text-[24px] font-bold leading-tight tracking-[-0.04em]">{enrollment.track_name}</h3>
              <ProgressBar className="mt-4" value={enrollment.percent} label={t("common.percentComplete", { n: enrollment.percent })} />
              <p className="mt-2 text-small text-fg-muted">
                {t("common.percentComplete", { n: enrollment.percent })} · {t("home.cohort", { name: enrollment.cohort_name })}
              </p>
            </>
          ) : (
            <Skeleton className="mt-3 h-16 w-full" />
          )}
          <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-2 text-small font-semibold">
                <Target className="h-4 w-4 text-brand-primary" aria-hidden /> {t("home.todayGoal")}
              </h3>
              <p className="mt-1 text-small text-fg-muted">{t("home.todayGoalBody")}</p>
            </div>
            <div>
              <h3 className="flex items-center gap-2 text-small font-semibold">
                <CalendarDays className="h-4 w-4 text-brand-primary" aria-hidden /> {t("home.upcoming")}
              </h3>
              <p className="mt-1 text-small text-fg-muted">{t("home.noUpcoming")}</p>
            </div>
          </div>
        </Panel>
        <ReadinessSummary />
      </div>
    </div>
  );
}
