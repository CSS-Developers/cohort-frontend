"use client";
/*
 * Public certificate verification (§5.2): learner name, certificate, date, the exam objectives
 * it is aligned to, and projects with links. Revoked certificates say so. In production this
 * page should be server-rendered for speed and link previews.
 */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { Card, Chip, ErrorState, Skeleton, buttonClasses, useT } from "@cohort/ui";
import { api, errorCode, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { PublicShell } from "@/components/shell/public-shell";

export default function VerifyPage() {
  const t = useT();
  const { publicId } = useParams<{ publicId: string }>();
  const q = useQuery({ queryKey: ["verify", publicId], queryFn: () => api.verifyCertificate(decodeURIComponent(publicId)), retry: false });

  return (
    <PublicShell>
      {q.isError ? (
        errorCode(q.error) === "CERTIFICATE_NOT_FOUND" ? (
          <Card className="flex flex-col gap-3 p-5">
            <h1 className="flex items-center gap-2 text-h1">
              <XCircle className="h-6 w-6 text-status-danger" aria-hidden /> {t("verify.notFound")}
            </h1>
            <p className="text-small">{errorMessage(q.error)}</p>
            <Link href="/verify" className={buttonClasses("secondary", "md", "self-start")}>
              {t("verify.tryAnother")}
            </Link>
          </Card>
        ) : (
          <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
        )
      ) : !q.data ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <Card className={`flex flex-col gap-4 border-l-4 p-5 ${q.data.status === "valid" ? "border-l-status-success" : "border-l-status-danger"}`}>
          <div className="flex flex-wrap items-center gap-2">
            {q.data.status === "valid" ? (
              <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>
                {t("verify.valid")}
              </Chip>
            ) : (
              <Chip tone="danger" icon={<XCircle className="h-3 w-3" aria-hidden />}>
                {t("verify.revoked", { date: formatDate(q.data.revoked_at) })}
              </Chip>
            )}
            <span className="font-mono text-small">{q.data.public_id}</span>
          </div>
          <div>
            <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("verify.awardedTo")}</p>
            <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{q.data.learner_name}</h1>
          </div>
          <dl className="grid gap-x-4 gap-y-2 text-small sm:grid-cols-[auto_1fr]">
            <dt className="font-semibold">{t("verify.certificate")}</dt>
            <dd>{q.data.title}</dd>
            <dt className="font-semibold">{t("verify.issued")}</dt>
            <dd>{formatDate(q.data.issued_at)}</dd>
            {q.data.objectives.length > 0 && (
              <>
                <dt className="font-semibold">{t("verify.objectives")}</dt>
                <dd>{q.data.objectives.join(", ")}</dd>
              </>
            )}
          </dl>
          {q.data.projects.length > 0 && (
            <div>
              <h2 className="text-h3">{t("verify.projects")}</h2>
              <ul className="mt-1 flex flex-col gap-1">
                {q.data.projects.map((p) => (
                  <li key={p.url}>
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-small font-semibold underline">
                      {p.title} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-caption text-fg-muted">{t("certificates.wording", { code: q.data.exam_code })}</p>
        </Card>
      )}
    </PublicShell>
  );
}
