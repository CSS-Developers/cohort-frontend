"use client";
/* Home dashboard readiness summary (§19.1 "readiness summary"), as a panel in branch A's look. */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { Chip, linkAction, Panel, PanelHeading, Skeleton, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { useCurrentTrack } from "@/lib/use-track";

export function ReadinessSummary({ className }: { className?: string }) {
  const t = useT();
  const { track } = useCurrentTrack();
  const code = track?.flagship_exam_code ?? "";
  const q = useQuery({ queryKey: qk.readiness(code), queryFn: () => api.readiness(code), enabled: !!code });
  if (!code) return null;
  if (!q.data) return q.isError ? null : <Skeleton className="h-40 w-full" />;
  const r = q.data;
  const gates = [
    { met: r.gate.projects.met, label: t("readiness.gateProjects") },
    { met: r.gate.mocks.met, label: t("readiness.gateMocks", { score: r.gate.mocks.min_score, days: r.gate.mocks.min_gap_days }) },
    { met: r.gate.domains.met, label: t("readiness.gateDomains", { n: r.gate.domains.threshold }) },
  ];
  const weakest = [...r.mastery].sort((a, b) => a.score - b.score)[0];
  return (
    <Panel className={className}>
      <PanelHeading
        label={t("pages.readiness.short")}
        action={
          <Link href="/readiness" className={linkAction}>
            {t("readiness.open")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      />
      <h3 className="mt-3 flex flex-wrap items-center gap-2 text-[24px] font-bold leading-tight tracking-[-0.04em]">
        {r.exam_name}
        {r.ready && <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>{t("readiness.readyToBook")}</Chip>}
      </h3>
      <ul className="mt-3 flex flex-col">
        {gates.map((g) => (
          <li key={g.label} className="flex items-center justify-between gap-3 border-t border-border py-2 text-small">
            <span className={g.met ? "text-fg" : "text-fg-muted"}>{g.label}</span>
            {g.met ? <CheckCircle2 className="h-4 w-4 shrink-0 text-status-success" aria-label={t("readiness.met")} /> : <Circle className="h-4 w-4 shrink-0 text-fg-muted" aria-label={t("readiness.notMet")} />}
          </li>
        ))}
      </ul>
      {weakest && !r.ready && <p className="mt-2 text-small text-fg-muted">{t("readiness.weakest", { name: weakest.name, n: weakest.score })}</p>}
    </Panel>
  );
}
