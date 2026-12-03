"use client";
/*
 * Track map (§19.1 "levels and modules as a winding path"), Build Mode: each open level is a winding
 * road of weekly stops (components/learning/track-path.tsx) ending in the level certificate; locked
 * levels are one compact row. Lists stay in week order for screen readers.
 */
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, GitBranch, Lock } from "lucide-react";
import { ErrorState, linkAction, MonoLabel, ProgressBar, RailCard, Skeleton, cn, useT, SkeletonRows } from "@cohort/ui";
import type { LevelOutline, LevelSummary } from "@cohort/api-client";
import { api, errorMessage, qk } from "@/lib/api";
import { useCurrentTrack } from "@/lib/use-track";
import { CountUp } from "@/components/motion";
import { TrackPath } from "@/components/learning/track-path";
import { PageRail } from "@/components/shell/app-shell";

/** Side rail: the next unit to open, then how far through each open level you are. */
function TrackRail({ levels }: { levels: LevelSummary[] }) {
  const t = useT();
  const { enrollment } = useCurrentTrack();
  const next = useQuery({ queryKey: qk.next(enrollment?.id ?? ""), queryFn: () => api.getNext(enrollment!.id), enabled: !!enrollment });
  if (!next.data) return null;
  return (
    <PageRail>
      <RailCard
        label={t("pages.learn.railNextLabel")}
        action={
          <Link href={`/units/${next.data.unit_id}`} className={linkAction}>
            {t("home.continue")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      >
        <p className="font-semibold text-fg">{next.data.unit_title}</p>
        <p className="mt-1">{t("home.inModule", { module: next.data.module_title, level: next.data.level_name })}</p>
      </RailCard>
      <RailCard label={t("track.levelProgress")}>
        <ul className="flex flex-col gap-3">
          {levels.map((l) => (
            <li key={l.id}>
              <div className="flex items-baseline justify-between gap-2">
                <span className={cn("truncate text-small font-semibold", l.status === "locked" ? "text-fg-muted" : "text-fg")}>{l.name}</span>
                <span className="shrink-0 font-mono text-caption text-fg-muted">{l.percent}%</span>
              </div>
              <ProgressBar framed={false} className="mt-1.5" value={l.percent} label={t("common.percentComplete", { n: l.percent })} />
            </li>
          ))}
        </ul>
      </RailCard>
    </PageRail>
  );
}

/* Branch colour per level: tag background and the line of finished commits. */
const BRANCH = [
  { tag: "bg-brand-primary text-brand-on", line: "bg-brand-primary", node: "bg-brand-primary text-brand-on" },
  { tag: "bg-hue-coral text-surface-raised dark:text-surface-base", line: "bg-hue-coral", node: "bg-hue-coral text-surface-raised dark:text-surface-base" },
  { tag: "bg-hue-green text-surface-raised dark:text-surface-base", line: "bg-hue-green", node: "bg-hue-green text-surface-raised dark:text-surface-base" },
  { tag: "bg-hue-gold text-brand-on-secondary", line: "bg-hue-gold", node: "bg-hue-gold text-brand-on-secondary" },
];
const branchOf = (order: number) => BRANCH[(order - 1) % BRANCH.length]!;

/* Locked levels keep the compact graph row. */
const RAIL = "relative pl-12 sm:pl-14";
const LINE = "absolute left-[19px] w-[2px]";

function LevelSection({ level, outline, flagship, trackSlug }: { level: LevelSummary; outline?: LevelOutline; flagship: string; trackSlug: string }) {
  const t = useT();
  const locked = level.status === "locked";
  const b = branchOf(level.order);
  const tag = (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-input px-2 py-1 font-mono text-caption font-semibold", locked ? "bg-surface-sunken text-fg-muted" : b.tag)}>
      <GitBranch className="h-3.5 w-3.5" aria-hidden />
      {t("track.branch", { n: level.order })}
    </span>
  );

  // Locked levels are one compact row each, so the open level and its weeks get the screen.
  if (locked)
    return (
      <section aria-labelledby={`lvl-${level.id}`} className={cn(RAIL, "pb-4")}>
        <span aria-hidden className={cn(LINE, "-top-4 bottom-0 bg-fg/10")} />
        <span aria-hidden className="absolute left-[9px] top-[14px] z-10 flex h-[22px] w-[22px] items-center justify-center rounded-pill bg-surface-sunken">
          <Lock className="h-3 w-3 text-fg-muted" />
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card px-4 py-3 opacity-75">
          {tag}
          <h2 id={`lvl-${level.id}`} className="text-body font-semibold text-fg-muted">
            {level.name}
          </h2>
          <p className="w-full font-mono text-caption text-fg-muted sm:ml-auto sm:w-auto">
            {t("track.weeks", { n: level.duration_weeks })} · {t("track.lockedHint")}
          </p>
        </div>
      </section>
    );

  return (
    <section aria-labelledby={`lvl-${level.id}`} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {tag}
        <h2 id={`lvl-${level.id}`} className="text-h2">
          {level.name}
        </h2>
        <p className="font-mono text-caption text-fg-muted sm:ml-auto">
          {t("track.weeks", { n: level.duration_weeks })} · {t("common.percentComplete", { n: level.percent })}
        </p>
      </div>
      {outline ? (
        <TrackPath level={level} modules={outline.modules} trackSlug={trackSlug} flagship={flagship} />
      ) : (
        <div className="flex flex-col items-center gap-10 py-8">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-16 rounded-full" />
          ))}
        </div>
      )}
    </section>
  );
}

export default function TrackMapPage() {
  const t = useT();
  const { slug } = useParams<{ slug: string }>();
  const { enrollment } = useCurrentTrack();
  const track = useQuery({ queryKey: qk.track(slug), queryFn: () => api.getTrack(slug) });
  const levels = track.data?.levels ?? [];
  const outlines = useQueries({
    queries: levels.map((l) => ({
      queryKey: qk.outline(l.id),
      queryFn: () => api.getLevelOutline(l.id),
      enabled: l.status !== "locked",
    })),
  });

  if (track.isError) return <ErrorState mascot="concerned" message={errorMessage(track.error)} onRetry={() => track.refetch()} />;
  if (!track.data)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <SkeletonRows rows={4} />
      </div>
    );

  return (
    <div className="flex w-full flex-col gap-8">
      <TrackRail levels={levels} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <MonoLabel>{t("pages.learn.label", { code: track.data.flagship_exam_code })}</MonoLabel>
          <h1 className="mt-1 text-[clamp(1.75rem,3.2vw,2.5rem)] font-bold leading-[1.1]">{track.data.name}</h1>
          <p className="mt-1 max-w-[60ch] text-body text-fg-muted">{track.data.summary}</p>
        </div>
        {enrollment?.track_slug === slug && (
          <div className="flex w-full shrink-0 items-center gap-3 sm:w-56 sm:flex-col sm:items-end sm:gap-2">
            <CountUp value={enrollment.percent} suffix="%" className="order-2 font-mono text-[28px] font-semibold leading-none text-brand-primary sm:order-1" />
            <ProgressBar className="order-1 sm:order-2" value={enrollment.percent} label={t("common.percentComplete", { n: enrollment.percent })} />
          </div>
        )}
      </header>
      <div className="flex flex-col gap-10">
        {levels.map((l, i) => (
          <LevelSection key={l.id} level={l} outline={outlines[i]?.data} flagship={track.data!.flagship_exam_code} trackSlug={slug} />
        ))}
      </div>
    </div>
  );
}
