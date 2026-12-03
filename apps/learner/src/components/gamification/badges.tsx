"use client";
/*
 * Badges (§7), Build Mode: a trophy shelf of medallions. Earned badges in full colour with the date
 * and a share link; still-to-earn badges sorted closest first, each with a progress ring and a
 * "n to go" count. A celebration shows for badges earned since the last visit.
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Linkedin } from "lucide-react";
import type { Badge } from "@cohort/api-client";
import { ErrorState, MonoLabel, cn, useT, SkeletonCard } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useMe } from "@/lib/session";
import { stagger } from "@/components/motion";
import { Celebration } from "./celebration";
import { Medallion } from "./medallion";

const SEEN_KEY = "cohort-seen-badges";

function BadgeCard({ b, shareUrl, earned, i }: { b: Badge; shareUrl?: string; earned: boolean; i: number }) {
  const t = useT();
  const p = b.progress;
  const pct = p && p.target > 0 ? p.current / p.target : 0;
  const left = p ? Math.max(0, p.target - p.current) : 0;
  return (
    <li className="rise-in group flex min-w-0 flex-col items-center gap-3 rounded-card bg-surface-raised p-4 text-center shadow-card transition-transform hover:-translate-y-0.5 sm:p-5" style={stagger(i)}>
      <Medallion family={b.family} earned={earned} progress={earned ? undefined : pct} size={76} />
      <div className="min-w-0">
        <p className={cn("text-small font-semibold leading-snug", earned ? "text-fg" : "text-fg")}>{b.name}</p>
        <p className="mt-1 line-clamp-2 text-caption text-fg-muted">{b.description}</p>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-center gap-x-2 font-mono text-caption">
        {earned ? (
          <>
            <span className="text-status-success">✓ {b.earned_at ? formatDate(b.earned_at, { day: "numeric", month: "short" }) : t("achievements.earnedBadge")}</span>
            {shareUrl && (
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-touch items-center gap-1 font-sans font-semibold text-brand-primary hover:underline"
              >
                <Linkedin className="h-3.5 w-3.5" aria-hidden /> {t("achievements.share")}
              </a>
            )}
          </>
        ) : p ? (
          <span className={pct >= 0.8 ? "font-semibold text-brand-primary" : "text-fg-muted"}>
            {p.current}/{p.target}
            <span className="font-sans"> · {t("achievements.toGo", { n: left })}</span>
            <span className="sr-only"> {t("achievements.progress", { a: p.current, b: p.target })}</span>
          </span>
        ) : null}
      </div>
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
  if (badges.isError) return <ErrorState mascot="concerned" message={errorMessage(badges.error)} onRetry={() => badges.refetch()} />;
  if (!badges.data) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <SkeletonCard key={i} lines={2} media />)}</div>;

  const earned = badges.data.earned;
  const locked = [...badges.data.locked].sort((a, b) => (b.progress ? b.progress.current / b.progress.target : 0) - (a.progress ? a.progress.current / a.progress.target : 0));
  const total = earned.length + locked.length;
  const grid = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5";

  return (
    <>
      <section aria-labelledby="earned-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <MonoLabel>{t("achievements.shelf", { n: earned.length, total })}</MonoLabel>
            <h2 id="earned-h" className="mt-1 text-h2">
              {t("achievements.earned", { n: earned.length })}
            </h2>
          </div>
          {/* Collection progress: one segment per badge. */}
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={cn("h-2 w-4 rounded-[2px]", i < earned.length ? "bg-brand-secondary" : "bg-fg/10")} />
            ))}
          </div>
        </div>
        {!shareUrl && earned.length > 0 && <p className="text-caption text-fg-muted">{t("achievements.shareNeedsPortfolio")}</p>}
        {earned.length === 0 ? (
          <p className="rounded-card bg-surface-raised p-5 text-small text-fg-muted shadow-card">{t("achievements.noBadges")}</p>
        ) : (
          <ul className={grid}>
            {earned.map((b, i) => (
              <BadgeCard key={b.id} b={b} shareUrl={shareUrl} earned i={i} />
            ))}
          </ul>
        )}
      </section>

      {locked.length > 0 && (
        <section aria-labelledby="locked-h" className="mt-4 flex flex-col gap-3">
          <h2 id="locked-h" className="text-h2">
            {t("achievements.locked", { n: locked.length })}
          </h2>
          <ul className={grid}>
            {locked.map((b, i) => (
              <BadgeCard key={b.id} b={b} earned={false} i={earned.length + i} />
            ))}
          </ul>
        </section>
      )}
      {celebrate && <Celebration title={t("achievements.newBadge")} body={celebrate.name} onClose={() => setCelebrate(null)} />}
    </>
  );
}
