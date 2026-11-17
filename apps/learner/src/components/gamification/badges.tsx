"use client";
/* Badges (§7): earned and still-to-earn, with a celebration for badges earned since the last visit. */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpenCheck, Flame, Gauge, Linkedin, Lock, Users } from "lucide-react";
import type { Badge } from "@cohort/api-client";
import { Card, ErrorState, ProgressBar, Skeleton, cn, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useMe } from "@/lib/session";
import { Celebration } from "./celebration";

const FAMILY_ICON = { domain: Gauge, milestone: BookOpenCheck, streak: Flame, readiness: Award, community: Users } as const;
const SEEN_KEY = "cohort-seen-badges";

function BadgeTile({ b, shareUrl, earned = !!b.earned_at }: { b: Badge; shareUrl?: string; earned?: boolean }) {
  const t = useT();
  const Icon = FAMILY_ICON[b.family];
  return (
    <li className={cn("flex min-w-0 flex-col gap-1.5 rounded-card border-2 px-3 py-2", earned ? "border-ink bg-surface-raised" : "border-dashed border-ink/50 bg-surface-base")}>
      <div className="flex items-center gap-2">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border-2", earned ? "border-ink bg-brand-secondary text-brand-on-secondary" : "border-ink/40 bg-surface-sunken text-fg-muted")}>
          {earned ? <Icon className="h-5 w-5" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="truncate text-small font-semibold">{b.name}</span>
            {earned && (
              <span className="shrink-0 text-caption text-fg-muted">
                {b.earned_at ? formatDate(b.earned_at, { day: "numeric", month: "short" }) : t("achievements.earnedBadge")}
              </span>
            )}
          </p>
          <p className="line-clamp-2 text-caption text-fg-muted">{b.description}</p>
        </div>
        {earned && shareUrl && (
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-touch shrink-0 items-center gap-1 text-caption font-semibold underline"
          >
            <Linkedin className="h-3.5 w-3.5" aria-hidden /> {t("achievements.share")}
          </a>
        )}
        {!earned && b.progress && (
          <span className="shrink-0 whitespace-nowrap text-caption font-semibold">
            {b.progress.current} / {b.progress.target}
          </span>
        )}
      </div>
      {!earned && b.progress && (
        <ProgressBar className="mt-auto" value={(b.progress.current / b.progress.target) * 100} label={t("achievements.progress", { a: b.progress.current, b: b.progress.target })} />
      )}
    </li>
  );
}

export function BadgesPanel() {
  const t = useT();
  const me = useMe();
  const badges = useQuery({ queryKey: qk.badges, queryFn: api.myBadges });
  const [celebrate, setCelebrate] = React.useState<Badge | null>(null);

  // Celebrate badges earned since the learner last looked, once each.
  React.useEffect(() => {
    if (!badges.data) return;
    let seen: string[] | null = null;
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null");
    } catch {
      /* storage blocked */
    }
    const ids = badges.data.earned.map((b) => b.id);
    if (seen) {
      const fresh = badges.data.earned.find((b) => !seen!.includes(b.id));
      if (fresh) setCelebrate(fresh);
    }
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    } catch {
      /* ignore */
    }
  }, [badges.data]);

  const shareUrl = me.data?.portfolio_opt_in && typeof window !== "undefined" ? `${window.location.origin}/u/${me.data.portfolio_handle}` : undefined;

  return (
    <>
      <Card className="flex flex-col gap-3 p-4">
        {badges.isError ? (
          <ErrorState message={errorMessage(badges.error)} onRetry={() => badges.refetch()} />
        ) : !badges.data ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 className="text-h3">{t("achievements.earned", { n: badges.data.earned.length })}</h2>
              {!shareUrl && badges.data.earned.length > 0 && <p className="text-caption text-fg-muted">{t("achievements.shareNeedsPortfolio")}</p>}
            </div>
            {badges.data.earned.length === 0 ? (
              <p className="text-small text-fg-muted">{t("achievements.noBadges")}</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {badges.data.earned.map((b) => (
                  <BadgeTile key={b.id} b={b} shareUrl={shareUrl} earned />
                ))}
              </ul>
            )}
            {badges.data.locked.length > 0 && (
              <>
                <h2 className="mt-2 text-h3">{t("achievements.locked", { n: badges.data.locked.length })}</h2>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {badges.data.locked.map((b) => (
                    <BadgeTile key={b.id} b={b} />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </Card>
      {celebrate && <Celebration title={t("achievements.newBadge")} body={celebrate.name} onClose={() => setCelebrate(null)} />}
    </>
  );
}
