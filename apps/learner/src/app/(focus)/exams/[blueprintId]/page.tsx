"use client";
/* Mock and certification exams started from the readiness dashboard (§5.1, §19.1 exam lobby). */
import { useParams } from "next/navigation";
import { useT } from "@cohort/ui";
import { FocusHeader } from "@/components/shell/focus-shell";
import { ExamFlow } from "@/components/assessment/flow";

export default function ExamPage() {
  const t = useT();
  const { blueprintId } = useParams<{ blueprintId: string }>();
  return (
    <div className="flex min-h-dvh flex-col">
      <FocusHeader backHref="/readiness" title={t("exam.lobbyTitle")} />
      <main id="main" className="flex-1">
        <ExamFlow blueprintId={blueprintId} next={{ href: "/readiness", label: t("exam.seeReadiness") }} />
      </main>
    </div>
  );
}
