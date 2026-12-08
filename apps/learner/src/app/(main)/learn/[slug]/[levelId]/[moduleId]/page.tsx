"use client";
/*
 * Module page (§19.1), Build Mode: the week's units as build steps on one surface, joined by a
 * step rail like the track graph. The step marker carries the status (done, current, open, locked)
 * with an icon, and the words are there for screen readers; the current step is the only highlight.
 */
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, ArrowRight, Check, ChevronRight, CloudDownload, Lock, MessagesSquare } from "lucide-react";
import { buttonClasses, ErrorState, linkAction, MonoLabel, ProgressBar, RailCard, Skeleton, cn, useT, SkeletonRows } from "@cohort/ui";
import type { ModuleSummary } from "@cohort/api-client";
import { PageRail } from "@/components/shell/app-shell";
import { api, errorMessage, qk } from "@/lib/api";
import { DoneMark, unitIcon } from "@/components/learning/status";
import { CountUp, stagger } from "@/components/motion";
import { cacheForOffline, lessonUrls } from "@/lib/offline-cache";

/** Wide-screen rail: how far through the week you are, and what opens after it. */
function ModuleRail({ mod, next, slug, levelId }: { mod: ModuleSummary; next?: ModuleSummary; slug: string; levelId: string }) {
  const t = useT();
  const doneN = mod.units.filter((u) => u.status === "completed").length;
  const left = mod.units.filter((u) => u.status !== "completed").reduce((n, u) => n + (u.minutes || 0), 0);
  return (
    <PageRail>
      <RailCard label={t("module.railProgress")} number={<CountUp value={mod.percent} />} numberSuffix="%">
        <div aria-hidden className="mt-1 flex gap-1">
          {mod.units.map((u) => (
            <span key={u.id} className={cn("h-1.5 flex-1 rounded-full", u.status === "completed" ? "bg-status-success" : u.status === "in_progress" ? "bg-brand-primary" : "bg-fg/[0.08]")} />
          ))}
        </div>
        <p className="mt-3 font-mono text-caption">
          {t("module.railUnits", { n: doneN, total: mod.units.length })} · {t("module.railLeft", { n: left })}
        </p>
      </RailCard>
      {next && (
        <RailCard
          label={t("module.railNext")}
          action={
            next.status !== "locked" ? (
              <Link href={`/learn/${slug}/${levelId}/${next.id}`} className={linkAction}>
                {t("common.open")} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : undefined
          }
        >
          <p className="font-mono text-caption">{t("track.weekMono", { n: String(next.week_number).padStart(2, "0") })}</p>
          <p className="mt-0.5 font-semibold text-fg">{next.title}</p>
          {next.status === "locked" && <p className="mt-1">{t("module.railNextLocked")}</p>}
        </RailCard>
      )}
    </PageRail>
  );
}

export default function ModulePage() {
  const t = useT();
  const { slug, levelId, moduleId } = useParams<{ slug: string; levelId: string; moduleId: string }>();
  const outline = useQuery({ queryKey: qk.outline(levelId), queryFn: () => api.getLevelOutline(levelId) });
  const mod = outline.data?.modules.find((m) => m.id === moduleId);

  // Cache this module's lessons for offline reading (§21.3).
  const [offlineReady, setOfflineReady] = React.useState(false);
  React.useEffect(() => {
    if (!mod) return;
    const ids = mod.units.filter((u) => u.type === "lesson" && !u.locked).map((u) => u.id);
    if (!ids.length) return;
    cacheForOffline(lessonUrls(ids));
    ids.forEach((id) => void api.getUnit(id).catch(() => {}));
    setOfflineReady(true);
  }, [mod]);

  if (outline.isError) return <ErrorState mascot="concerned" message={errorMessage(outline.error)} onRetry={() => outline.refetch()} />;
  if (!mod)
    return (
      <div className="flex w-full flex-col gap-3">
        <Skeleton className="h-8 w-60" />
        <SkeletonRows rows={6} />
      </div>
    );

  const resume = mod.units.find((u) => !u.locked && u.status !== "completed") ?? mod.units[0];
  const minutes = mod.units.reduce((n, u) => n + (u.minutes || 0), 0);

  return (
    <div className="grid w-full gap-6 min-[1700px]:grid-cols-[minmax(0,1fr)_380px] min-[1700px]:items-start">
      <ModuleRail mod={mod} next={outline.data?.modules.find((m) => m.order === mod.order + 1)} slug={slug} levelId={levelId} />
      <Link href={`/learn/${slug}`} className="inline-flex min-h-touch items-center gap-1 justify-self-start min-[1700px]:col-span-2 self-start text-small text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("common.back")}
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between min-[1700px]:col-span-2">
        <div className="min-w-0 flex-1">
          <MonoLabel tone="brand">{t("module.meta", { week: String(mod.week_number).padStart(2, "0"), n: mod.units.length, min: minutes })}</MonoLabel>
          <h1 className="mt-2 text-[clamp(1.75rem,3.2vw,2.5rem)] font-bold leading-[1.1]">{mod.title}</h1>
          <div className="mt-3 flex max-w-[320px] items-center gap-3">
            <ProgressBar value={mod.percent} label={t("common.percentComplete", { n: mod.percent })} />
            <CountUp value={mod.percent} suffix="%" className="shrink-0 font-mono text-small font-semibold text-fg-muted" />
          </div>
        </div>
        {resume && (
          <Link href={`/units/${resume.id}`} className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
            {mod.percent === 0 ? t("module.start") : mod.percent === 100 ? t("module.review") : t("module.resume")}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        )}
      </header>

      <div className="flex min-w-0 flex-col gap-6">
      {mod.objectives.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-fg-muted">
          <span>{t("module.objectives")}</span>
          {mod.objectives.map((o) => (
            <span key={o} className="rounded-[6px] bg-fg/[0.06] px-2 py-0.5 font-mono text-caption text-fg">
              {o}
            </span>
          ))}
        </p>
      )}

      <section aria-labelledby="units-h" className="rounded-card bg-surface-raised p-2 shadow-card sm:p-3">
        <h2 id="units-h" className="sr-only">
          {t("module.units")}
        </h2>
        <ol className="flex flex-col">
          {mod.units.map((u, i) => {
            const Icon = unitIcon[u.type];
            const done = u.status === "completed";
            const current = u.id === resume?.id && !done;
            const last = i === mod.units.length - 1;
            // Watched (or sat the quiz) but not passed: say so, so the learner knows what's left.
            const assessed = u.type === "quiz" || u.type === "mock_exam";
            const notPassed = !u.locked && !done && u.viewed === true && u.passed === false;
            const notPassedText = !notPassed
              ? null
              : assessed
                ? u.best_score != null
                  ? t("module.quizNotPassedBest", { n: Math.round(u.best_score) })
                  : t("module.quizNotPassed")
                : t("module.watchedNotPassed");
            const status = u.locked ? t("common.locked") : done ? t("common.completed") : notPassedText ?? (u.status === "in_progress" ? t("common.inProgress") : t("common.notStarted"));

            const row = (
              <>
                {/* Step marker; the rail runs through its centre. */}
                <span
                  aria-hidden
                  className={cn(
                    "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-tile",
                    done && "bg-status-success/10 text-status-success",
                    current && "halo bg-brand-primary text-brand-on",
                    u.locked && "bg-surface-sunken text-fg-muted",
                    !done && !current && !u.locked && "bg-brand-primary/10 text-brand-primary",
                  )}
                >
                  {done ? <Check className="h-5 w-5" strokeWidth={2.75} /> : u.locked ? <Lock className="h-4 w-4" /> : <Icon className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate", current ? "text-h3 font-semibold text-fg" : u.locked ? "text-body text-fg-muted" : "text-body font-medium text-fg")}>{u.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-caption text-fg-muted">
                    <span>{t(`unitType.${u.type}`)}</span>
                    {u.minutes > 0 && <span>· {t("common.minutes", { n: u.minutes })}</span>}
                    {u.objective_tags.map((o) => (
                      <span key={o} className="hidden sm:inline">
                        · {o}
                      </span>
                    ))}
                  </span>
                  {notPassedText && (
                    <span className="mt-1 flex items-center gap-1 text-caption font-medium text-fg">
                      <AlertCircle aria-hidden className="h-3.5 w-3.5 shrink-0 text-status-warning" />
                      {notPassedText}
                    </span>
                  )}
                  <span className="sr-only">{status}</span>
                </span>
                {current ? (
                  <span aria-hidden className="hidden items-center gap-1 text-small font-semibold text-brand-primary sm:inline-flex">
                    {u.status === "in_progress" ? t("module.resume") : t("module.start")} <ArrowRight className="h-4 w-4" />
                  </span>
                ) : done ? (
                  <DoneMark i={i} className="shrink-0" />
                ) : !u.locked ? (
                  <ChevronRight aria-hidden className="h-4 w-4 text-fg-muted" />
                ) : null}
              </>
            );

            const cls = cn("relative flex min-h-[68px] items-center gap-3 rounded-tile px-2 py-2 sm:px-3", current && "bg-wash");
            return (
              <li key={u.id} className="rise-in relative" style={stagger(i)}>
                {!last && <span aria-hidden className={cn("absolute bottom-[-14px] left-[27px] top-[50px] w-[2px] rounded-full sm:left-[31px]", done ? "bg-status-success/40" : "bg-fg/10")} />}
                {u.locked ? (
                  <div aria-disabled title={t("module.lockedUnit")} className={cn(cls, "opacity-75")}>
                    {row}
                  </div>
                ) : (
                  <Link
                    href={`/units/${u.id}`}
                    aria-current={current ? "step" : undefined}
                    className={cn(cls, "transition-colors hover:bg-surface-sunken", current && "hover:bg-wash", "focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary")}
                  >
                    {row}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      </div>

      <div className="flex flex-col gap-4 min-[1700px]:sticky min-[1700px]:top-6">
      <Link href={`/community/m/${mod.id}`} className="lift flex min-h-touch items-center gap-3 rounded-card bg-surface-raised p-3 shadow-card sm:p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-tile bg-hue-coral/10 text-hue-coral">
          <MessagesSquare className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">{t("community.moduleLink")}</span>
          <span className="block text-small text-fg-muted">{t("community.moduleLinkSub")}</span>
        </span>
        <ArrowRight className="h-4 w-4 text-fg-muted" aria-hidden />
      </Link>

      {offlineReady && (
        <p className="flex items-center gap-2 text-caption text-fg-muted">
          <CloudDownload className="h-4 w-4" aria-hidden /> {t("module.offlineReady")}
        </p>
      )}
      </div>
    </div>
  );
}
