"use client";
/*
 * Home widgets for the habit loop, Build Mode (design/REDESIGN.md §Home):
 *   - Activity: the streak, plus a contribution grid of the last weeks.
 *   - Today's target: the daily XP goal as a segmented bar, with a goal picker.
 *   - Bounties: the locked badges closest to done, with real progress counts.
 * Every number comes from the API (streak, XP ledger, badges); nothing is invented on the client.
 */
import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Crosshair, Flame, Snowflake, SlidersHorizontal } from "lucide-react";
import { cn, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { CountUp, stagger } from "@/components/motion";

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Monday-first days for the last `weeks` weeks, ending with this week. */
function lastWeeks(weeks: number): Date[] {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - (weeks - 1) * 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

export function WidgetCard({ className, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("flex h-full flex-col rounded-card bg-surface-raised p-4 shadow-card sm:p-5", className)} {...rest} />;
}

function CardTitle({ id, icon, children, action }: { id: string; icon: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <h2 id={id} className="text-h3 text-fg">
        {children}
      </h2>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

export function ActivityCard({ weeks = 12, className }: { weeks?: number; className?: string }) {
  const t = useT();
  const streak = useQuery({ queryKey: qk.streak, queryFn: api.myStreak });
  const s = streak.data;
  const active = new Set(s?.active_days ?? []);
  const today = dayKey(new Date());
  const doneToday = active.has(today);
  const days = lastWeeks(weeks);
  const activeCount = days.filter((d) => active.has(dayKey(d))).length;
  const hid = React.useId();

  return (
    <WidgetCard aria-labelledby={hid} className={className}>
      <CardTitle id={hid} icon={<Flame className="h-5 w-5 fill-flame text-flame" aria-hidden />}>
        {s ? t("home.streak.days", { n: s.current }) : "…"}
      </CardTitle>
      <p className="mt-1 text-small text-fg-muted">
        {s?.frozen ? (
          <span className="inline-flex items-center gap-1 text-sky">
            <Snowflake className="h-4 w-4" aria-hidden /> {t("home.streak.frozen")}
          </span>
        ) : doneToday ? (
          t("home.streak.safe")
        ) : (
          t("home.streak.keep")
        )}
      </p>
      {/* One column per week, one row per weekday. Colour is decoration; the count is text. */}
      <div
        role="img"
        aria-label={t("home.streak.activityLabel", { weeks, n: activeCount })}
        className="mt-4 grid grid-flow-col grid-rows-7 gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}
      >
        {days.map((d, i) => {
          const k = dayKey(d);
          const on = active.has(k);
          const future = k > today;
          return (
            <span
              key={k}
              className={cn(
                "cell-pop aspect-square max-h-6 rounded-[3px]",
                on ? "bg-brand-primary" : future ? "bg-transparent" : "bg-surface-sunken",
                k === today && !on && "bg-flame/25",
              )}
              style={stagger(i)}
            />
          );
        })}
      </div>
      <p className="mt-3 flex flex-wrap justify-between gap-x-3 font-mono text-caption text-fg-muted">
        <span>{t("home.streak.activityCount", { weeks, n: activeCount })}</span>
        {s && s.longest > 0 && <span>{t("home.streak.longestShort", { n: s.longest })}</span>}
      </p>
    </WidgetCard>
  );
}

const GOALS = [10, 20, 30, 50] as const;

export function TargetCard({ className }: { className?: string }) {
  const t = useT();
  const { prefs, set } = usePrefs();
  const xp = useQuery({ queryKey: qk.xp, queryFn: api.myXp });
  const today = dayKey(new Date());
  const earned = (xp.data?.ledger ?? []).filter((e) => e.at.slice(0, 10) === today).reduce((sum, e) => sum + e.amount, 0);
  const goal = prefs.dailyGoalXp;
  const met = earned >= goal;
  const [editing, setEditing] = React.useState(false);
  const hid = React.useId();
  const SEG = 5;
  const filled = Math.min(SEG, Math.floor((earned / goal) * SEG + 1e-9));

  return (
    <WidgetCard aria-labelledby={hid} className={className}>
      <CardTitle
        id={hid}
        icon={<Crosshair className="h-5 w-5 text-brand-primary" aria-hidden />}
        action={
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            aria-label={t("home.goal.change")}
            title={t("home.goal.change")}
            className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-input text-fg-muted hover:bg-surface-sunken hover:text-fg"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
          </button>
        }
      >
        {t("home.goal.title")}
      </CardTitle>
      <p className="mt-1 font-mono text-[28px] font-semibold leading-none text-fg">
        {xp.data ? <CountUp value={Math.min(earned, goal)} /> : "–"}
        <span className="text-body text-fg-muted"> / {goal} XP</span>
      </p>
      <div className="mt-3 grid grid-cols-5 gap-1" aria-hidden>
        {Array.from({ length: SEG }, (_, i) => (
          <span key={i} className="h-2.5 overflow-hidden rounded-[3px] bg-surface-sunken">
            {i < filled && <span className={cn("grow-x block h-full", met ? "bg-status-success" : "bg-brand-primary")} style={stagger(i)} />}
          </span>
        ))}
      </div>
      <p className={cn("mt-2 inline-flex items-center gap-1 text-small", met ? "font-semibold text-status-success" : "text-fg-muted")}>
        {met && <Check className="tick-draw h-4 w-4" aria-hidden />}
        {met ? t("home.goal.met") : t("home.goal.left", { n: goal - earned })}
      </p>
      {editing && (
        <fieldset className="mt-3">
          <legend className="mb-2 text-small font-semibold text-fg">{t("home.goal.pick")}</legend>
          <div className="grid grid-cols-2 gap-1 rounded-tile bg-surface-sunken p-1 sm:grid-cols-4">
            {GOALS.map((g) => (
              <label
                key={g}
                className={cn(
                  "flex min-h-[48px] cursor-pointer flex-col items-center justify-center rounded-input text-center transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-primary",
                  goal === g ? "bg-surface-raised text-brand-primary" : "text-fg-muted hover:text-fg",
                )}
              >
                <input type="radio" name={`daily-goal${hid}`} value={g} checked={goal === g} onChange={() => set({ dailyGoalXp: g })} className="sr-only" />
                <span className="text-small font-semibold">{t(`home.goal.level.${g}`)}</span>
                <span className="font-mono text-caption">{g} XP</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </WidgetCard>
  );
}

/** Bounties: the locked badges closest to done, each with a real progress count. */
export function BountiesCard({ limit, wide, className }: { limit?: number; wide?: boolean; className?: string }) {
  const t = useT();
  const badges = useQuery({ queryKey: qk.badges, queryFn: api.myBadges });
  const hid = React.useId();
  const list = (badges.data?.locked ?? [])
    .filter((b) => b.progress && b.progress.target > 0)
    .sort((a, b) => b.progress!.current / b.progress!.target - a.progress!.current / a.progress!.target)
    .slice(0, limit ?? (wide ? 4 : 3));
  if (badges.data && list.length === 0) return null;
  return (
    <WidgetCard aria-labelledby={hid} className={className}>
      <CardTitle
        id={hid}
        icon={<span aria-hidden className="mx-1 h-3 w-3 rotate-45 rounded-[2px] bg-hue-coral" />}
        action={
          <Link href="/achievements/badges" className="inline-flex min-h-touch items-center gap-0.5 text-small font-semibold text-brand-primary hover:underline">
            {t("home.quests.all")} <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      >
        {t("home.quests.title")}
      </CardTitle>
      <ul className={cn("mt-1 grid grid-cols-[minmax(0,1fr)]", wide && "md:grid-cols-[repeat(2,minmax(0,1fr))] md:gap-x-8")}>
        {(badges.data ? list : [null, null, null]).map((b, i) => (
          <li key={b?.id ?? i} className={cn("min-w-0 py-3", wide ? "" : "last:pb-0")}>
            {b ? (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate text-small font-medium text-fg">{b.name}</p>
                  <span className="shrink-0 font-mono text-caption text-fg-muted">
                    {b.progress!.current}/{b.progress!.target}
                  </span>
                </div>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-[3px] bg-surface-sunken"
                  role="progressbar"
                  aria-label={b.name}
                  aria-valuenow={b.progress!.current}
                  aria-valuemin={0}
                  aria-valuemax={b.progress!.target}
                >
                  <div className="h-full" style={{ width: `${Math.round((b.progress!.current / b.progress!.target) * 100)}%` }}>
                    <div className="grow-x h-full rounded-[3px] bg-hue-coral" style={stagger(i)} />
                  </div>
                </div>
              </>
            ) : (
              <div aria-hidden className="h-8 animate-pulse rounded-input bg-surface-sunken" />
            )}
          </li>
        ))}
      </ul>
    </WidgetCard>
  );
}
