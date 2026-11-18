"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, Award, CheckCircle2, Lock, Gauge } from "lucide-react";
import { Chip, ErrorState, HeroStat, Kobi, linkAction, PageHero, RailCard, Skeleton, cn, useT } from "@cohort/ui";
import type { LevelOutline, LevelSummary, ModuleSummary } from "@cohort/api-client";
import { api, errorMessage, qk } from "@/lib/api";
import { useCurrentTrack } from "@/lib/use-track";
import { PageRail } from "@/components/shell/app-shell";

/** Side rail: the next unit to open. */
function TrackRail() {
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
    </PageRail>
  );
}

/** A woven nest that fills as modules are completed (§20.2). */
function Nest({ percent, size = 56 }: { percent: number; size?: number }) {
  const strands = 8;
  const filled = Math.round((percent / 100) * strands);
  return (
    <svg width={size} height={size * 0.6} viewBox="0 0 100 60" aria-hidden className="shrink-0">
      {Array.from({ length: strands }).map((_, i) => {
        const d = `M${8 + i * 2} ${20 + i * 4} Q50 ${46 + i * 1.5} ${92 - i * 2} ${20 + i * 4}`;
        return i < filled ? (
          // Woven strand: yellow with an ink edge so it reads on paper and on dark.
          <g key={i}>
            <path d={d} fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-ink" />
            <path d={d} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-brand-secondary" />
          </g>
        ) : (
          <path key={i} d={d} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-ink/20" />
        );
      })}
    </svg>
  );
}

function ModuleNode({ m, trackSlug, levelId, style }: { m: ModuleSummary; trackSlug: string; levelId: string; style?: React.CSSProperties }) {
  const t = useT();
  const locked = m.status === "locked";
  const body = (
    <div
      className={cn(
        "flex h-full items-center gap-3 rounded-card border p-3 transition-colors duration-150",
        // Opaque backgrounds so the path line behind the cards never shows through.
        m.status === "current" && "border-ink border-l-4 border-l-brand-primary bg-surface-raised",
        m.status === "completed" && "border-ink bg-surface-raised",
        !locked && "hover:bg-surface-sunken",
        locked && "border-dashed border-ink/50 bg-surface-base text-fg-muted",
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-pill border text-small font-semibold",
          m.status === "completed" && "border-ink bg-status-success/15 text-status-success",
          m.status === "current" && "border-ink bg-brand-primary text-brand-on",
          locked && "border-ink/40 bg-surface-sunken text-fg-muted",
        )}
        aria-hidden
      >
        {m.status === "completed" ? <CheckCircle2 className="h-5 w-5" /> : locked ? <Lock className="h-4 w-4" /> : m.week_number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-caption text-fg-muted">{t("track.week", { n: m.week_number })}</span>
        <span className={cn("block line-clamp-2 text-small font-semibold", locked ? "text-fg-muted" : "text-fg")} title={m.title}>
          {m.title}
        </span>
        <span className="text-caption text-fg-muted">
          {m.status === "completed" ? t("common.completed") : locked ? t("common.locked") : t("common.percentComplete", { n: m.percent })}
        </span>
      </span>
    </div>
  );
  return (
    <li className="relative z-10" style={style}>
      {locked ? (
        <div aria-disabled title={t("module.lockedUnit")} className="h-full">
          {body}
        </div>
      ) : (
        <Link href={`/learn/${trackSlug}/${levelId}/${m.id}`} aria-label={t("track.openModule", { title: m.title })} className="block h-full rounded-card">
          {body}
        </Link>
      )}
    </li>
  );
}

const PER_ROW = 4;

/*
 * The winding path (§19.1: "levels and modules as a winding path"). On laptops the weeks run in rows
 * of four that turn back on themselves, joined by a line, so a whole level fits on one screen. On
 * phones and tablets it's one vertical path. Lists stay in week order for screen readers; only the
 * visual placement winds.
 */
function ModulePath({ modules, trackSlug, levelId }: { modules: ModuleSummary[]; trackSlug: string; levelId: string }) {
  const rows: ModuleSummary[][] = [];
  for (let i = 0; i < modules.length; i += PER_ROW) rows.push(modules.slice(i, i + PER_ROW));
  const centre = (col: number) => `${((col - 0.5) / PER_ROW) * 100}%`;
  return (
    <>
      <ol className="relative flex flex-col gap-2 before:absolute before:bottom-6 before:left-[29px] before:top-6 before:w-0.5 before:bg-ink lg:hidden">
        {modules.map((m) => (
          <ModuleNode key={m.id} m={m} trackSlug={trackSlug} levelId={levelId} />
        ))}
      </ol>
      <div className="hidden flex-col lg:flex">
        {rows.map((row, r) => {
          const reversed = r % 2 === 1;
          // Columns this row occupies, in walking order.
          const cols = row.map((_, i) => (reversed ? PER_ROW - i : i + 1));
          const first = cols[0]!;
          const last = cols[cols.length - 1]!;
          return (
            <React.Fragment key={r}>
              {r > 0 && (
                // The turn: a short vertical link down from where the previous row ended.
                <div aria-hidden className="relative h-4">
                  <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: centre(first) }} />
                </div>
              )}
              <ol start={r * PER_ROW + 1} className="relative grid gap-x-4" style={{ gridTemplateColumns: `repeat(${PER_ROW}, minmax(0, 1fr))` }}>
                {row.length > 1 && (
                  <span
                    aria-hidden
                    className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-ink"
                    style={{ left: centre(Math.min(first, last)), width: `${((Math.abs(last - first)) / PER_ROW) * 100}%` }}
                  />
                )}
                {row.map((m, i) => (
                  <ModuleNode key={m.id} m={m} trackSlug={trackSlug} levelId={levelId} style={{ gridColumnStart: cols[i], gridRowStart: 1 }} />
                ))}
              </ol>
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
}

function LevelSection({ level, outline, flagship, trackSlug }: { level: LevelSummary; outline?: LevelOutline; flagship: string; trackSlug: string }) {
  const t = useT();
  const locked = level.status === "locked";
  // Locked levels are one line each, so the open level and its weeks get the screen.
  if (locked)
    return (
      <section aria-labelledby={`lvl-${level.id}`} className="flex items-center gap-3 rounded-card border border-dashed border-ink/50 px-3 py-2 text-fg-muted">
        <Lock className="h-4 w-4 shrink-0" aria-hidden />
        <h2 id={`lvl-${level.id}`} className="text-small font-semibold">
          {t("track.level", { n: level.order, name: level.name })}
        </h2>
        <span className="text-caption">
          {t("track.weeks", { n: level.duration_weeks })} · {t("common.locked")}
        </span>
        <span className="ml-auto hidden text-caption md:inline">{t("track.lockedHint")}</span>
      </section>
    );
  return (
    <section aria-labelledby={`lvl-${level.id}`} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Nest percent={level.percent} size={44} />
        <div className="min-w-0 flex-1">
          <h2 id={`lvl-${level.id}`} className="text-[22px] font-bold leading-tight tracking-[-0.04em]">
            {t("track.level", { n: level.order, name: level.name })}
          </h2>
          <p className="text-small text-fg-muted">
            {t("track.weeks", { n: level.duration_weeks })} · {locked ? t("common.locked") : t("common.percentComplete", { n: level.percent })}
          </p>
        </div>
      </div>
      {outline ? (
        <>
          <ModulePath modules={outline.modules} trackSlug={trackSlug} levelId={level.id} />
          <div className="flex flex-wrap gap-2">
            <Chip tone="brand" icon={<Award className="h-3 w-3" aria-hidden />}>
              {t("track.certificateMilestone")}
            </Chip>
            {level.order === 2 && (
              <Chip tone="info" icon={<Gauge className="h-3 w-3" aria-hidden />}>
                {t("track.examMilestone", { code: flagship })}
              </Chip>
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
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

  if (track.isError) return <ErrorState message={errorMessage(track.error)} onRetry={() => track.refetch()} />;
  if (!track.data)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );

  return (
    <div className="flex flex-col gap-5">
      <TrackRail />
      <PageHero
        eyebrow={t("pages.learn.label", { code: track.data.flagship_exam_code })}
        lead={track.data.name}
        accent={t("pages.learn.accent")}
        lede={track.data.summary}
        aside={
          <>
            <Kobi pose="focused" size={88} decorative className="hidden sm:block" />
            {enrollment?.track_slug === slug && <HeroStat label={t("pages.learn.statLabel")} value={enrollment.percent} unit="%" note={t("pages.learn.statNote")} />}
          </>
        }
      />
      {levels.map((l, i) => (
        <LevelSection key={l.id} level={l} outline={outlines[i]?.data} flagship={track.data!.flagship_exam_code} trackSlug={slug} />
      ))}
    </div>
  );
}
