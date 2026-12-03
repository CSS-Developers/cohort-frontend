"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { cn, EmptyState, ErrorState, Skeleton, useT } from "@cohort/ui";
import { ExamFlow, QuizFlow } from "@/components/assessment/flow";
import { api, errorCode, errorMessage, qk } from "@/lib/api";
import { FocusHeader } from "@/components/shell/focus-shell";
import { LessonView } from "@/components/learning/lesson-view";
import { Workspace } from "@/components/workspace/workspace";
import { LabView } from "@/components/labs/lab-view";
import { ProjectView } from "@/components/projects/project-view";

export default function UnitPage() {
  const t = useT();
  const { unitId } = useParams<{ unitId: string }>();
  const unit = useQuery({ queryKey: qk.unit(unitId), queryFn: () => api.getUnit(unitId) });

  if (unit.isError) {
    const locked = errorCode(unit.error) === "UNIT_LOCKED";
    return (
      <div className="flex min-h-dvh flex-col">
        <FocusHeader backHref="/" title="" />
        <main id="main" className="flex flex-1 items-center justify-center">
          {locked ? (
            <EmptyState
              illustration={<Lock className="h-8 w-8 text-fg-muted" aria-hidden />}
              title={t("module.lockedUnit")}
              action={
                <Link href="/" className="text-small font-medium text-brand-primary">
                  {t("notFound.home")}
                </Link>
              }
            />
          ) : (
            <ErrorState message={errorMessage(unit.error)} onRetry={() => unit.refetch()} />
          )}
        </main>
      </div>
    );
  }

  if (!unit.data)
    return (
      <div className="flex min-h-dvh flex-col">
        <div className="h-12 border-b border-ink" />
        <div className="mx-auto flex w-full max-w-reading flex-col gap-3 p-6" aria-busy>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    );

  const u = unit.data;
  const back = `/learn/${u.track_slug}/${u.level_id}/${u.module_id}`;
  const fullHeight = u.type === "practice" || u.type === "lab";

  return (
    <div className={fullHeight ? cn(
      "flex h-dvh flex-col overflow-hidden",
      u.type === "practice" && "[@media(max-height:480px)]:h-auto [@media(max-height:480px)]:min-h-dvh [@media(max-height:480px)]:overflow-visible",
    ) : "flex min-h-dvh flex-col"}>
      <FocusHeader backHref={back} title={u.title} progress={u.module_percent} progressLabel={t("common.percentComplete", { n: u.module_percent })} />
      <main id="main" className={fullHeight ? "flex min-h-0 flex-1 flex-col" : "flex-1"}>
        {u.type === "lesson" && <LessonView unit={u} />}
        {u.type === "practice" && u.practice && <Workspace key={u.id} unit={u} />}
        {u.type === "lab" && u.lab && <LabView key={u.id} unit={u} />}
        {u.type === "project" && u.project && <ProjectView unit={u} />}
        {u.type === "quiz" && u.exam && (
          <QuizFlow key={u.id} blueprintId={u.exam.blueprint_id} next={u.next_unit_id ? { href: `/units/${u.next_unit_id}`, label: t("common.next") } : undefined} />
        )}
        {u.type === "mock_exam" && u.exam && <ExamFlow key={u.id} blueprintId={u.exam.blueprint_id} next={{ href: "/readiness", label: t("exam.seeReadiness") }} />}
      </main>
    </div>
  );
}
