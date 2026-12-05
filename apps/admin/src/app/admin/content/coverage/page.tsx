"use client";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Chip, DataTable, ErrorState, Select, useT, type Column } from "@cohort/ui";
import type { CoverageRow } from "@cohort/api-client";
import { api, errorMessage } from "@/lib/api";

const EXAMS = ["SY0-701", "CCST", "CKA", "AZ-900", "PL-300"];

export default function CoveragePage() {
  const t = useT();
  const [exam, setExam] = React.useState("SY0-701");
  const q = useQuery({ queryKey: ["coverage", exam], queryFn: () => api.cmsCoverage(exam) });
  // The exams the author's tracks and objectives cover; the fixed list until that loads.
  const catalogue = useQuery({ queryKey: ["cms-catalogue"], queryFn: () => api.cmsCatalogue() });
  const exams = catalogue.data?.exam_codes.length ? catalogue.data.exam_codes : EXAMS;
  React.useEffect(() => {
    if (catalogue.data?.exam_codes.length && !catalogue.data.exam_codes.includes(exam)) setExam(catalogue.data.tracks[0]?.exam_code || catalogue.data.exam_codes[0]!);
  }, [catalogue.data, exam]);

  const level = (r: CoverageRow) => (r.lessons === 0 || r.questions === 0 ? "gap" : r.questions < 3 || r.tasks === 0 ? "thin" : "covered");
  const count = (n: number) => <span className={n === 0 ? "font-semibold text-status-danger" : undefined}>{n}</span>;

  const columns: Column<CoverageRow>[] = [
    { key: "objective", header: t("cms.objective"), value: (r) => r.objective, render: (r) => <span className="font-mono">{r.objective}</span> },
    { key: "description", header: "Description", value: (r) => r.description },
    { key: "domain", header: t("cms.domain"), value: (r) => r.domain, hideBelow: "lg" },
    { key: "lessons", header: t("cms.lessons"), value: (r) => r.lessons, render: (r) => count(r.lessons) },
    { key: "tasks", header: t("cms.tasks"), value: (r) => r.tasks, render: (r) => count(r.tasks) },
    { key: "questions", header: t("cms.questions"), value: (r) => r.questions, render: (r) => count(r.questions) },
    {
      key: "state",
      header: "Status",
      value: (r) => level(r),
      render: (r) => {
        const l = level(r);
        return l === "gap" ? (
          <Chip tone="danger" icon={<XCircle className="h-3 w-3" aria-hidden />}>
            {t("cms.gap")}
          </Chip>
        ) : l === "thin" ? (
          <Chip tone="warning" icon={<AlertTriangle className="h-3 w-3" aria-hidden />}>
            {t("cms.thin")}
          </Chip>
        ) : (
          <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>
            {t("cms.covered")}
          </Chip>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.content")}</p>
          <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{t("cms.coverageTitle")}</h1>
          <p className="text-small text-fg-muted">{t("cms.coverageIntro")}</p>
        </div>
        <Select aria-label={t("cms.examCode")} value={exam} onChange={(e) => setExam(e.target.value)} className="!w-40">
          {exams.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </Select>
      </div>
      {q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : (
        <DataTable caption={t("cms.coverageTitle")} rows={q.data?.rows} loading={q.isLoading} columns={columns} rowKey={(r) => r.objective} filterPlaceholder={t("common.search")} />
      )}
    </div>
  );
}
