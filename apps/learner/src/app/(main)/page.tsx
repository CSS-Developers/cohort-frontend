"use client";
/*
 * Learner home (§19.1), Build Mode (design/REDESIGN.md §Home). One dashboard grid, so wide screens
 * use their width instead of a narrow column with a side rail (layout in globals.css, .home-grid):
 *   phone:   up next, today's target, activity, path, readiness, bounties (one column)
 *   tablet:  two columns
 *   laptop+: [up next | up next | target] [path | readiness | activity] [bounties | bounties | activity]
 */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { buttonClasses, cn, ErrorState, InverseBand, Kobi, linkAction, MonoLabel, Panel, PanelHeading, ProgressBar, Skeleton, useT, SkeletonText } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { unitIcon } from "@/components/learning/status";
import { AccessBanner } from "@/components/access/access-banner";
import { ReadinessSummary } from "@/components/readiness/summary";
import { BountiesCard, TargetCard, ActivityCard } from "@/components/gamification/home-widgets";
import { CountUp, stagger } from "@/components/motion";

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? "home.greetingMorning" : h < 18 ? "home.greetingAfternoon" : "home.greetingEvening";
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export default function HomePage() {
  const t = useT();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const streak = useQuery({ queryKey: qk.streak, queryFn: api.myStreak });
  const enrollments = useQuery({ queryKey: qk.enrollments, queryFn: api.listEnrollments });
  const enrollment = enrollments.data?.[0];
  const next = useQuery({
    queryKey: qk.next(enrollment?.id ?? ""),
    queryFn: () => api.getNext(enrollment!.id),
    enabled: !!enrollment,
  });

  if (enrollments.isError) return <ErrorState mascot="concerned" message={errorMessage(enrollments.error)} onRetry={() => enrollments.refetch()} />;

  const Icon = next.data ? unitIcon[next.data.unit_type] : null;
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  const doneToday = streak.data?.active_days.includes(dayKey(new Date())) ?? false;
  const firstName = me.data?.name.split(" ")[0] ?? "";
  const kobi = me.data && !me.data.kobi_quiet;

  return (
    <div className="flex w-full flex-col gap-5">
      {me.data ? (
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <MonoLabel>{t("home.eyebrow", { date: today })}</MonoLabel>
            <h1 className="mt-1 text-[clamp(1.5rem,2.4vw,2rem)] font-bold leading-[1.15] text-fg">
              {t(greetingKey())} <span className="text-brand-primary">{firstName}</span>
            </h1>
            {/* On large screens Kobi says this from the Up next band instead. */}
            <p className={cn("mt-1 text-body text-fg-muted", kobi && "lg:hidden")}>{kobi ? (doneToday ? t("home.kobiStreakSafe") : t("home.kobiHello")) : t("home.lede")}</p>
          </div>
          {kobi && (
            <span className="hidden shrink-0 sm:block lg:hidden">
              <Kobi pose={doneToday ? "streak" : "hello"} size={72} decorative />
            </span>
          )}
        </header>
      ) : (
        <div className="flex flex-col gap-2.5"><Skeleton className="h-3 w-32" /><Skeleton className="h-9 w-[min(380px,80%)]" /></div>
      )}

      <AccessBanner />

      <div className="home-grid">
        {/* The one primary action on the screen. */}
        {/* Kobi stands in front of the band and breaks out of its top edge (large screens). */}
        <div className="rise-in relative [grid-area:next]" style={stagger(0)}>
        <InverseBand className={cn("flex h-full min-h-[220px] flex-col justify-between gap-5 sm:flex-row sm:items-end", kobi && "lg:pr-[250px]")}>
          <div className="min-w-0">
            <MonoLabel tone="inverse">{t("home.continueLabel")}</MonoLabel>
            {next.data ? (
              <>
                <p className="mt-3 flex flex-wrap items-center gap-x-2 font-mono text-caption text-inverse-muted">
                  {Icon && <Icon className="h-4 w-4" aria-hidden />}
                  <span>{next.data.level_name}</span>
                  <span aria-hidden>/</span>
                  <span>{next.data.module_title}</span>
                </p>
                <h2 className="mt-1 text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-[1.1]">{next.data.unit_title}</h2>
              </>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <div aria-hidden className="h-4 w-40 animate-pulse rounded-input bg-white/15" />
                <div aria-hidden className="h-8 w-64 animate-pulse rounded-input bg-white/15" />
              </div>
            )}
          </div>
          {next.data && (
            <Link href={`/units/${next.data.unit_id}`} className={buttonClasses("inverse", "lg", "w-full shrink-0 sm:w-auto")}>
              {t("home.continue")} <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          )}
        </InverseBand>
        {kobi && (
          <div aria-hidden className="pointer-events-none absolute -top-12 right-3 hidden lg:block">
            <span className="pop-scale absolute right-[196px] top-4 w-max max-w-[260px] rounded-card rounded-br-[4px] bg-surface-raised px-3.5 py-2.5 text-small font-bold leading-snug text-fg shadow-overlay" style={stagger(3)}>
              {doneToday ? t("home.kobiStreakSafe") : t("home.kobiHello")}
            </span>
            <Kobi pose={doneToday ? "streak" : "hello"} size={230} decorative />
          </div>
        )}
        </div>

        <div className="rise-in [grid-area:target]" style={stagger(1)}>
          <TargetCard />
        </div>

        <Panel className="rise-in flex flex-col shadow-card [grid-area:path]" style={stagger(2)}>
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
              <h3 className="mt-2 text-h2">{enrollment.track_name}</h3>
              <p className="mt-1 text-small text-fg-muted">{t("home.cohort", { name: enrollment.cohort_name })}</p>
              <div className="mt-5 flex items-center gap-3">
                <ProgressBar value={enrollment.percent} label={t("common.percentComplete", { n: enrollment.percent })} />
                <CountUp value={enrollment.percent} suffix="%" className="shrink-0 font-mono text-small font-semibold text-brand-primary" />
              </div>
              <div className="min-h-5 flex-1" />
              <Link href={`/learn/${enrollment.track_slug}`} className={buttonClasses("secondary", "md", "w-full")}>
                {t("home.openPath")}
              </Link>
            </>
          ) : (
            <SkeletonText lines={3} className="mt-3" />
          )}
        </Panel>

        <div className="rise-in [grid-area:ready]" style={stagger(3)}>
          <ReadinessSummary className="h-full shadow-card" />
        </div>

        <div className="rise-in self-start [grid-area:activity]" style={stagger(4)}>
          <ActivityCard />
        </div>

        <div className="rise-in [grid-area:bounty]" style={stagger(5)}>
          <BountiesCard wide />
        </div>
      </div>
    </div>
  );
}
