"use client";
import { BookOpen, CheckCircle2, Circle, CircleDot, Code2, FlaskConical, FolderGit2, ListChecks, Lock, Timer } from "lucide-react";
import { Chip, useT } from "@cohort/ui";
import type { ProgressStatus, UnitType } from "@cohort/api-client";

export const unitIcon: Record<UnitType, typeof BookOpen> = {
  lesson: BookOpen,
  practice: Code2,
  quiz: ListChecks,
  lab: FlaskConical,
  project: FolderGit2,
  mock_exam: Timer,
};

/** Status is always icon + word, never colour alone (§18.1). */
export function ProgressChip({ status, locked }: { status: ProgressStatus; locked?: boolean }) {
  const t = useT();
  if (locked)
    return (
      <Chip icon={<Lock className="h-3 w-3" aria-hidden />}>{t("common.locked")}</Chip>
    );
  if (status === "completed")
    return (
      <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>
        {t("common.completed")}
      </Chip>
    );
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
