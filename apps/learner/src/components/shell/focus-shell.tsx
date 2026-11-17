"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProgressBar, useT } from "@cohort/ui";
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
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-surface-raised">
      <SkipLink />
      <div className="flex h-12 items-center gap-2 px-2 sm:px-4">
        <Link
          href={backHref}
          aria-label={t("shell.exitFocus")}
          className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-input border-2 border-transparent text-fg hover:border-ink hover:bg-surface-sunken"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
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
