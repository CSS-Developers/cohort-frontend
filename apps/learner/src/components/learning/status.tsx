"use client";
import type * as React from "react";
import { BookOpen, Circle, CircleDot, Code2, FlaskConical, FolderGit2, ListChecks, Lock, Timer } from "lucide-react";
import { Chip, cn, useT } from "@cohort/ui";
import type { ProgressStatus, UnitType } from "@cohort/api-client";

export const unitIcon: Record<UnitType, typeof BookOpen> = {
  lesson: BookOpen,
  practice: Code2,
  quiz: ListChecks,
  lab: FlaskConical,
  project: FolderGit2,
  mock_exam: Timer,
};

/**
 * Done mark (Build Mode): a solid green tag whose tick draws itself in and pops on arrival.
 * Replaces the flat "✓ Completed" text so finishing something feels like an event.
 */
export function DoneMark({ label, className, i = 0 }: { label?: string; className?: string; i?: number }) {
  const t = useT();
  return (
    <span
      className={cn("pop-scale inline-flex items-center gap-1.5 rounded-[7px] bg-status-success py-0.5 pl-1 pr-2 text-caption font-bold text-surface-base", className)}
      style={{ "--i": i } as React.CSSProperties}
    >
      <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-[5px] bg-white/25">
        <svg viewBox="0 0 16 16" className="tick-draw h-3 w-3" style={{ "--i": i } as React.CSSProperties}>
          <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {label ?? t("common.done")}
    </span>
  );
}

/** Status is always icon + word, never colour alone (§18.1). */
export function ProgressChip({ status, locked }: { status: ProgressStatus; locked?: boolean }) {
  const t = useT();
  if (locked)
    return (
      <Chip icon={<Lock className="h-3 w-3" aria-hidden />}>{t("common.locked")}</Chip>
    );
  if (status === "completed") return <DoneMark label={t("common.completed")} />;
  if (status === "in_progress")
    return (
      <Chip tone="brand" icon={<CircleDot className="h-3 w-3" aria-hidden />}>
        {t("common.inProgress")}
      </Chip>
    );
  return (
    <Chip icon={<Circle className="h-3 w-3" aria-hidden />}>{t("common.notStarted")}</Chip>
  );
}
