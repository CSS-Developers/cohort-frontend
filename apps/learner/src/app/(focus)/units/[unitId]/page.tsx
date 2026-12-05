"use client";
import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { buttonClasses, cn, EmptyState, ErrorState, Skeleton, useT } from "@cohort/ui";
import { api, errorCode, errorMessage, qk } from "@/lib/api";
import { FocusHeader } from "@/components/shell/focus-shell";
import { LessonView } from "@/components/learning/lesson-view";

// Heavy unit types load on demand, so a lesson doesn't ship the terminal, editor or exam engine.
const loading = () => <div className="flex-1 animate-pulse bg-surface-sunken/40" aria-busy />;
const Workspace = dynamic(() => import("@/components/workspace/workspace").then((m) => m.Workspace), { ssr: false, loading });
const LabView = dynamic(() => import("@/components/labs/lab-view").then((m) => m.LabView), { ssr: false, loading });
const ProjectView = dynamic(() => import("@/components/projects/project-view").then((m) => m.ProjectView), { loading });
const QuizFlow = dynamic(() => import("@/components/assessment/flow").then((m) => m.QuizFlow), { loading });
const ExamFlow = dynamic(() => import("@/components/assessment/flow").then((m) => m.ExamFlow), { loading });

export default function UnitPage() {
  const t = useT();
  const { unitId } = useParams<{ unitId: string }>();
  const qc = useQueryClient();
  const unit = useQuery({ queryKey: qk.unit(unitId), queryFn: () => api.getUnit(unitId) });
  // Warm the next unit while this one is open, so "Next" opens instantly (HCI: < 100 ms response).
  const nextId = unit.data?.next_unit_id;
  React.useEffect(() => {
    if (nextId) void qc.prefetchQuery({ queryKey: qk.unit(nextId), queryFn: () => api.getUnit(nextId) });
  }, [nextId, qc]);

  if (unit.isError) {
    const locked = errorCode(unit.error) === "UNIT_LOCKED";
    return (
      <div className="flex min-h-dvh flex-col">
        <FocusHeader backHref="/" title="" />
        <main id="main" className="flex flex-1 items-center justify-center">
          {locked ? (
            <EmptyState
              mascot="focused"
              title={t("module.lockedUnit")}
              body={t("module.lockedUnitBody")}
              action={
                <Link href="/" className={buttonClasses("primary", "lg")}>
                  {t("module.lockedUnitAction")}
                </Link>
              }
            />
          ) : (
            <ErrorState mascot="concerned" message={errorMessage(unit.error)} onRetry={() => unit.refetch()} />
          )}
        </main>
      </div>
    );
  }

  if (!unit.data)
    return (
      <div className="flex min-h-dvh flex-col">
        <div className="h-12" />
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
        {(u.type === "quiz" || u.type === "mock_exam") && !u.exam && (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              mascot="focused"
              title={t("exam.notReady")}
              body={t("exam.notReadyBody")}
              action={
                <Link href={u.next_unit_id ? `/units/${u.next_unit_id}` : "/"} className={buttonClasses("primary", "lg")}>
                  {u.next_unit_id ? t("common.next") : t("module.lockedUnitAction")}
                </Link>
              }
            />
          </div>
        )}
      </main>
    </div>
  );
}
