"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CloudDownload, MessagesSquare } from "lucide-react";
import { buttonClasses, Card, Chip, ErrorState, ProgressBar, Skeleton, cn, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { ProgressChip, unitIcon } from "@/components/learning/status";
import { cacheForOffline, lessonUrls } from "@/lib/offline-cache";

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

  if (outline.isError) return <ErrorState message={errorMessage(outline.error)} onRetry={() => outline.refetch()} />;
  if (!mod)
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-60" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );

  const resume = mod.units.find((u) => !u.locked && u.status !== "completed") ?? mod.units[0];

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <Link href={`/learn/${slug}`} className="inline-flex min-h-touch items-center gap-1 self-start text-small text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("common.back")}
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("track.week", { n: mod.week_number })}</p>
          <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{mod.title}</h1>
          <div className="mt-2 flex items-center gap-3">
            <ProgressBar value={mod.percent} label={t("common.percentComplete", { n: mod.percent })} className="max-w-[240px]" />
            <span className="text-caption text-fg-muted">{t("common.percentComplete", { n: mod.percent })}</span>
          </div>
        </div>
        {resume && (
          <Link
            href={`/units/${resume.id}`}
            className={buttonClasses("primary")}
          >
            {mod.percent === 0 ? t("module.start") : mod.percent === 100 ? t("module.review") : t("module.resume")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>

      {mod.objectives.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-fg-muted">{t("module.objectives")}:</span>
          {mod.objectives.map((o) => (
            <Chip key={o}>{o}</Chip>
          ))}
        </div>
      )}

      <section aria-labelledby="units-h">
        <h2 id="units-h" className="sr-only">
          {t("module.units")}
        </h2>
        <ol className="flex flex-col gap-2">
          {mod.units.map((u) => {
            const Icon = unitIcon[u.type];
            const inner = (
              <Card className={cn("flex items-center gap-3 p-3", !u.locked && "hover:bg-brand-secondary/20", u.id === resume?.id && "bg-brand-primary/10")}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input bg-surface-sunken text-fg-muted">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-medium text-fg">{u.title}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-caption text-fg-muted">
                    <span>{t(`unitType.${u.type}`)}</span>
                    {u.minutes > 0 && (
                      <>
                        <span aria-hidden>·</span>
                        <span>{t("common.minutes", { n: u.minutes })}</span>
                      </>
                    )}
                    {u.objective_tags.map((o) => (
                      <span key={o} className="hidden sm:inline">
                        · {o}
                      </span>
                    ))}
                  </span>
                </span>
                <ProgressChip status={u.status} locked={u.locked} />
              </Card>
            );
            return (
              <li key={u.id}>
                {u.locked ? (
                  <div aria-disabled title={t("module.lockedUnit")} className="opacity-60">
                    {inner}
                  </div>
                ) : (
                  <Link href={`/units/${u.id}`} className="block rounded-card">
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <Link href={`/community/m/${mod.id}`} className="flex min-h-touch items-center gap-3 rounded-card border border-ink bg-surface-raised p-3 hover:bg-surface-sunken">
        <MessagesSquare className="h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">{t("community.moduleLink")}</span>
          <span className="block text-caption text-fg-muted">{t("community.moduleLinkSub")}</span>
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>

      {offlineReady && (
        <p className="flex items-center gap-2 text-caption text-fg-muted">
          <CloudDownload className="h-4 w-4" aria-hidden /> {t("module.offlineReady")}
        </p>
      )}
    </div>
  );
}
