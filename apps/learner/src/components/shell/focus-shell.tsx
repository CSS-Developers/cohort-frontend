"use client";
import * as React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { ProgressBar, useT } from "@cohort/ui";
import { SkipLink, StatusBanners, ThemeToggle, XpStreak } from "./app-shell";

/**
 * Learning screens: navigation collapses so the work is the hero (§17.3 #1).
 * Build Mode bar: a close button, the unit title over a slim progress bar, then XP/streak (§17.3 #3).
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
    <header className="sticky top-0 z-30 bg-surface-raised">
      <SkipLink />
      <div className="mx-auto flex min-h-14 max-w-wide items-center gap-2 px-2 py-1 sm:gap-3 sm:px-4">
        <Link
          href={backHref}
          aria-label={t("shell.exitFocus")}
          className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-input text-fg-muted hover:bg-surface-sunken hover:text-fg"
        >
          <X className="h-6 w-6" strokeWidth={2.25} aria-hidden />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate text-small font-semibold text-fg-muted">{title}</p>
          {progress !== undefined && <ProgressBar value={progress} label={progressLabel ?? ""} className="h-2" />}
        </div>
        {right}
        <XpStreak compact />
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>
      </div>
      <StatusBanners />
    </header>
  );
}
