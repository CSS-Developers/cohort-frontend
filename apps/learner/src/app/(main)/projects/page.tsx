"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { buttonClasses, Card, EmptyState, ErrorState, Kobi, Skeleton, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { ProjectStatusChip } from "@/components/projects/project-view";

export default function ProjectsPage() {
  const t = useT();
  const q = useQuery({ queryKey: qk.projects, queryFn: api.listMyProjects });
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-4">
      <h1 className="text-h1">{t("project.myProjects")}</h1>
      {q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <Skeleton className="h-20 w-full" />
      ) : q.data.length === 0 ? (
        <EmptyState
          illustration={<Kobi pose="hello" size={64} decorative />}
          title={t("project.noProjects")}
          action={
            <Link href="/learn/cybersecurity" className={buttonClasses("primary")}>
              {t("shell.nav.learn")}
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {q.data.map((p) => (
            <li key={p.id}>
              <Link href={`/units/${p.unit_id}`} aria-label={`${t("project.openProject")}: ${p.unit_title}`}>
                <Card className="flex items-center gap-3 hover:border-brand-primary">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium">{p.unit_title}</p>
                    <p className="truncate text-caption text-fg-muted">
                      {t("project.attempt", { n: p.attempt })} · {p.repo_url}
                    </p>
                  </div>
                  <ProjectStatusChip status={p.status} />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
