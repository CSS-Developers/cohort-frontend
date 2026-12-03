"use client";
/*
 * Header popovers: the streak and XP counters open a small card that says what the number means
 * and what to do next, instead of jumping straight to another page. Escape or a click outside
 * closes them, and focus goes back to the button.
 */
import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Flame, Zap } from "lucide-react";
import { cn, MonoLabel, ProgressBar, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Open state for a popover anchored to a trigger, closed by Escape or a click outside. */
export function usePopover() {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);
  return { open, setOpen, ref, trigger };
}

/** The floating card: full width under the header on phones, anchored to the button from tablet up. */
export function PopCard({ id, label, children, className }: { id: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div
      id={id}
      role="dialog"
      aria-label={label}
      className={cn("pop-scale fixed inset-x-2 top-16 z-40 rounded-card bg-surface-raised p-4 shadow-overlay sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80", className)}
    >
      {children}
    </div>
  );
}

const pill = "inline-flex min-h-touch items-center gap-1 rounded-input px-2 transition-colors hover:bg-surface-sunken aria-expanded:bg-surface-sunken";

export function StreakButton() {
  const t = useT();
  const pop = usePopover();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const streak = useQuery({ queryKey: qk.streak, queryFn: api.myStreak, enabled: pop.open });
  const id = React.useId();
  if (!me.data) return null;
  const n = me.data.streak_days;
  const active = new Set(streak.data?.active_days ?? []);
  const today = new Date();
  const doneToday = active.has(dayKey(today));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return d;
  });
  return (
    <div ref={pop.ref} className="relative">
      <button
        ref={pop.trigger}
        type="button"
        className={cn(pill, "text-flame-ink")}
        aria-expanded={pop.open}
        aria-controls={pop.open ? id : undefined}
        title={t("shell.streak", { n })}
        onClick={() => pop.setOpen((o) => !o)}
      >
        <Flame className="h-5 w-5 fill-flame text-flame" aria-hidden />
        <span className="sr-only">{t("shell.streak", { n })}</span>
        <span aria-hidden>{n}</span>
      </button>
      {pop.open && (
        <PopCard id={id} label={t("shell.streak", { n })}>
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-tile bg-flame/15">
              <Flame className="h-7 w-7 fill-flame text-flame" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-h2 text-fg">{t("headerPop.streakTitle", { n })}</p>
              <p className="text-small text-fg-muted">{doneToday ? t("headerPop.streakSafe") : t("headerPop.streakKeep")}</p>
            </div>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label={t("headerPop.lastWeek")}>
            {week.map((d) => {
              const on = active.has(dayKey(d));
              const isToday = dayKey(d) === dayKey(today);
              return (
                <li key={dayKey(d)} className="flex flex-col items-center gap-1">
                  <span className={cn("font-mono text-caption", isToday ? "font-semibold text-fg" : "text-fg-muted")}>
                    {d.toLocaleDateString(undefined, { weekday: "narrow" })}
                  </span>
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-pill",
                      on ? "bg-flame text-white" : "bg-fg/[0.07]",
                      isToday && !on && "shadow-[inset_0_0_0_2px_rgb(var(--accent-flame))]",
                    )}
                  >
                    {on && <Flame className="h-4 w-4 fill-current" aria-hidden />}
                    <span className="sr-only">
                      {d.toLocaleDateString(undefined, { weekday: "long" })}: {on ? t("headerPop.active") : t("headerPop.inactive")}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex items-center justify-between gap-2">
            <MonoLabel as="span">{t("headerPop.longest", { n: streak.data?.longest ?? n })}</MonoLabel>
            <Link href="/achievements" onClick={() => pop.setOpen(false)} className="inline-flex min-h-touch items-center gap-1 text-small font-semibold text-brand-primary hover:underline">
              {t("headerPop.seeActivity")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </PopCard>
      )}
    </div>
  );
}

export function XpButton({ compact }: { compact?: boolean }) {
  const t = useT();
  const pop = usePopover();
  const { prefs } = usePrefs();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const xp = useQuery({ queryKey: qk.xp, queryFn: api.myXp, enabled: pop.open });
  const id = React.useId();
  if (!me.data) return null;
  const total = me.data.xp_total;
  const today = dayKey(new Date());
  const earned = (xp.data?.ledger ?? []).filter((e) => e.at.slice(0, 10) === today).reduce((s, e) => s + e.amount, 0);
  const goal = prefs.dailyGoalXp;
  return (
    <div ref={pop.ref} className="relative">
      <button
        ref={pop.trigger}
        type="button"
        className={cn(pill, "whitespace-nowrap")}
        aria-expanded={pop.open}
        aria-controls={pop.open ? id : undefined}
        title={t("shell.xp", { n: total })}
        onClick={() => pop.setOpen((o) => !o)}
      >
        <Zap className="h-5 w-5 fill-brand-secondary text-brand-secondary-lip" aria-hidden />
        <span className="sr-only">{t("shell.xp", { n: total })}</span>
        <span aria-hidden className={cn("text-fg", compact && "max-[359px]:hidden")}>{total}</span>
      </button>
      {pop.open && (
        <PopCard id={id} label={t("shell.xp", { n: total })}>
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-tile bg-brand-secondary/20">
              <Zap className="h-7 w-7 fill-brand-secondary text-brand-secondary-lip" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-h2 text-fg">{t("headerPop.xpTitle", { n: total })}</p>
              <p className="text-small text-fg-muted">{t("headerPop.xpHow")}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 rounded-tile bg-fg/[0.04] p-3">
            <div className="flex items-baseline justify-between font-mono text-small">
              <span className="font-semibold text-fg">{t("headerPop.xpToday")}</span>
              <span className="text-fg-muted">
                <span className="font-semibold text-fg">{earned}</span> / {goal} XP
              </span>
            </div>
            <ProgressBar value={Math.min(100, (earned / Math.max(1, goal)) * 100)} label={t("headerPop.xpToday")} />
            <p className="font-mono text-caption text-fg-muted">{t("headerPop.xpWeek", { n: xp.data?.this_week ?? 0 })}</p>
          </div>
          <div className="mt-3 flex justify-end">
            <Link href="/achievements/leaderboard" onClick={() => pop.setOpen(false)} className="inline-flex min-h-touch items-center gap-1 text-small font-semibold text-brand-primary hover:underline">
              {t("headerPop.leaderboard")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </PopCard>
      )}
    </div>
  );
}
