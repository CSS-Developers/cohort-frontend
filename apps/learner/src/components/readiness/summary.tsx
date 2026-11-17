"use client";
/* Home dashboard readiness summary (§19.1 "readiness summary"). */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, Gauge } from "lucide-react";
import { Card, Chip, Skeleton, buttonClasses, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { useCurrentTrack } from "@/lib/use-track";

export function ReadinessSummary() {
  const t = useT();
  const { track } = useCurrentTrack();
  const code = track?.flagship_exam_code ?? "";
  const q = useQuery({ queryKey: qk.readiness(code), queryFn: () => api.readiness(code), enabled: !!code });
  if (!code) return null;
  if (!q.data) return q.isError ? null : <Skeleton className="h-28 w-full" />;
  const r = q.data;
  const gates = [r.gate.projects.met, r.gate.mocks.met, r.gate.domains.met];
  const weakest = [...r.mastery].sort((a, b) => a.score - b.score)[0];
  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <h2 className="flex flex-wrap items-center gap-2 text-h3">
          <Gauge className="h-4 w-4 text-brand-primary" aria-hidden /> {t("readiness.summaryTitle", { exam: r.exam_name })}
          {r.ready && <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>{t("readiness.readyToBook")}</Chip>}
        </h2>
        <p className="mt-1 flex items-center gap-1 text-small">
          {gates.map((g, i) =>
            g ? <CheckCircle2 key={i} className="h-4 w-4 text-status-success" aria-hidden /> : <Circle key={i} className="h-4 w-4 text-fg-muted" aria-hidden />,
          )}
          <span className="ml-1">{t("readiness.gatesMet", { n: gates.filter(Boolean).length })}</span>
        </p>
        {weakest && !r.ready && <p className="text-small text-fg-muted">{t("readiness.weakest", { name: weakest.name, n: weakest.score })}</p>}
      </div>
      <Link href="/readiness" className={buttonClasses("secondary")}>
        {t("readiness.open")}
      </Link>
    </Card>
  );
}
