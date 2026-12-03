"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { buttonClasses, Card, EmptyState, ErrorState, Kobi, MonoLabel, PageHero, RailCard, useT, SkeletonRows } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { PageRail } from "@/components/shell/app-shell";
import { ProjectStatusChip } from "@/components/projects/project-view";

export default function ProjectsPage() {
  const t = useT();
  const q = useQuery({ queryKey: qk.projects, queryFn: api.listMyProjects });
  return (
    <div className="flex flex-col gap-4">
      <PageRail>
        <RailCard label={t("pages.projects.railLabel")} status={t("pages.projects.railStatus")}>
          {t("pages.projects.railBody")}
        </RailCard>
      </PageRail>
      <PageHero
        eyebrow={t("pages.projects.label")}
        lead={t("pages.projects.lead")}
        accent={t("pages.projects.accent")}
        lede={t("pages.projects.lede")}
        aside={<Kobi pose="hint" size={88} decorative className="hidden sm:block" />}
      />
      <MonoLabel as="h2">{t("project.myProjects")}</MonoLabel>
      {q.isError ? (
        <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <SkeletonRows rows={3} />
      ) : q.data.length === 0 ? (
        <EmptyState
          mascot="thinking"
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
                <Card className="flex items-center gap-3">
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
