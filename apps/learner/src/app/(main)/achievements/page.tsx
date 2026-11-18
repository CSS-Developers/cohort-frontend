"use client";
/*
 * Achievements overview (§7, §19.1): streak calendar, XP totals and recent XP. Badges have their own tab.
 * Rewards come from real learning only; nothing here counts logins or page views (§7).
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Snowflake, Zap } from "lucide-react";
import { Card, ErrorState, Skeleton, StatTile, cn, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";


function StreakCalendar() {
  const t = useT();
  const q = useQuery({ queryKey: qk.streak, queryFn: api.myStreak });
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-40 w-full" />;
  const s = q.data;
  const active = new Set(s.active_days);
  // 12 weeks, Monday-first columns, oldest on the left.
  const today = new Date();
  const monday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - ((today.getUTCDay() + 6) % 7)));
  const weeks = Array.from({ length: 12 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = new Date(monday.getTime() - (11 - w) * 7 * 86_400_000 + d * 86_400_000);
      return { key: day.toISOString().slice(0, 10), future: day > today };
    }),
  );
  const todayKey = today.toISOString().slice(0, 10);
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-h2">{t("achievements.streakTitle")}</h2>
        {s.frozen && (
          <span className="inline-flex items-center gap-1 text-small font-semibold">
            <Snowflake className="h-4 w-4 text-status-info" aria-hidden /> {t("achievements.frozen")}
          </span>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        {[
          [t("achievements.current"), t("achievements.days", { n: s.current }), ""],
          [t("achievements.longest"), t("achievements.days", { n: s.longest }), ""],
          [t("achievements.weekly"), t("achievements.weeks", { n: s.weekly_current }), t("achievements.weeklyHint")],
          [t("achievements.activeDays"), String(s.active_days.length), t("achievements.last12")],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-input border border-ink bg-surface-base px-3 py-2" title={hint || undefined}>
            <dt className="text-caption text-fg-muted">{label}</dt>
            <dd className="text-h3">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto">
        <div role="img" aria-label={t("achievements.calendarLabel", { n: s.active_days.length })} className="inline-grid grid-flow-col grid-rows-7 gap-1">
          {weeks.flat().map((d) => (
            <span
              key={d.key}
              title={`${formatDate(d.key)}${active.has(d.key) ? ` · ${t("achievements.activeDay")}` : ""}`}
              className={cn(
                "h-4 w-4 rounded-[3px] border",
                d.future ? "border-transparent" : active.has(d.key) ? "border-ink bg-brand-primary" : "border-ink/30 bg-surface-sunken",
                d.key === todayKey && "outline outline-2 outline-offset-1 outline-ink",
              )}
            />
          ))}
        </div>
      </div>
      <p className="flex items-center gap-3 text-caption text-fg-muted">
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="h-3 w-3 rounded-[3px] border border-ink bg-brand-primary" /> {t("achievements.activeDay")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="h-3 w-3 rounded-[3px] border border-ink/30 bg-surface-sunken" /> {t("achievements.quietDay")}
        </span>
      </p>
      <p className="text-small">{s.repair_available ? t("achievements.repairAvailable") : t("achievements.repairRule")}</p>
    </Card>
  );
}

export default function AchievementsPage() {
  const t = useT();
  const xp = useQuery({ queryKey: qk.xp, queryFn: api.myXp });

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
      <StreakCalendar />
      <div className="flex min-w-0 flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <StatTile label={t("achievements.totalXp")} value={xp.data ? xp.data.total : "—"} />
          <StatTile label={t("achievements.weekXp")} value={xp.data ? xp.data.this_week : "—"} sub={t("achievements.resetsMonday")} />
        </div>
        <Card className="flex flex-col gap-2 p-4">
          <h2 className="text-h3">{t("achievements.xpHistory")}</h2>
          {!xp.data ? (
            <Skeleton className="h-32 w-full" />
          ) : xp.data.ledger.length === 0 ? (
            <p className="text-small text-fg-muted">{t("achievements.noXp")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {xp.data.ledger.slice(0, 4).map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2 text-small">
                  <span className="w-14 shrink-0 text-fg-muted">{formatDate(e.at, { day: "numeric", month: "short" })}</span>
                  <span className="min-w-0 flex-1 truncate" title={e.reason}>
                    {e.reason}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Zap className="h-3.5 w-3.5 text-brand-primary" aria-hidden />+{e.amount}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <details className="text-small">
            <summary className="min-h-touch cursor-pointer py-2 font-semibold">{t("achievements.howXp")}</summary>
            <ul className="flex flex-col gap-1 pl-1">
              {(["lesson", "task", "quiz", "lab", "project", "mock", "badge", "helpful"] as const).map((k) => (
                <li key={k}>{t(`achievements.xpRule.${k}`)}</li>
              ))}
            </ul>
          </details>
        </Card>
      </div>
    </div>
  );
}
