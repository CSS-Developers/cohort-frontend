"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProgressBar, useT, Wordmark } from "@cohort/ui";
import { SkipLink, StatusBanners, ThemeToggle, XpStreak } from "./app-shell";

/**
 * Learning screens: navigation collapses so the work is the hero (§17.3 #1),
 * with a thin progress bar and XP/streak in the top bar (§17.3 #3).
 */
export function FocusHeader({
  backHref,
  title,
  progress,
  progressLabel,
  right,
}: {
  backHref: string;
  title: string;
  progress?: number;
  progressLabel?: string;
  right?: React.ReactNode;
}) {
  const t = useT();
  return (
    <header className="sticky top-0 z-30 border-b border-ink bg-surface-base">
      <SkipLink />
      <div className="flex h-14 items-center gap-2 px-2 sm:px-4">
        <Link
          href={backHref}
          aria-label={t("shell.exitFocus")}
          className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-input border border-transparent text-fg hover:bg-surface-sunken"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
        <Wordmark className="hidden sm:inline-flex" />
        <span aria-hidden className="mx-1 hidden h-5 w-px bg-border sm:block" />
        <p className="min-w-0 flex-1 truncate text-small font-semibold text-fg sm:text-h3">{title}</p>
        {right}
        <XpStreak compact />
        <ThemeToggle />
      </div>
      {progress !== undefined && <ProgressBar value={progress} label={progressLabel ?? ""} framed={false} className="h-1 rounded-none" />}
      <StatusBanners />
    </header>
  );
}
