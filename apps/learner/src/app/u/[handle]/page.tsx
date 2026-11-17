"use client";
/* Public portfolio (§3.4, §19.1): approved projects and valid certificates, opt-in only. */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Award, ExternalLink, FolderGit2 } from "lucide-react";
import { Card, EmptyState, ErrorState, Kobi, Skeleton, useT } from "@cohort/ui";
import { api, errorCode, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { PublicShell } from "@/components/shell/public-shell";

export default function PortfolioPage() {
  const t = useT();
  const { handle } = useParams<{ handle: string }>();
  const q = useQuery({ queryKey: ["portfolio", handle], queryFn: () => api.portfolio(handle), retry: false });

  return (
    <PublicShell>
      {q.isError ? (
        errorCode(q.error) === "PORTFOLIO_NOT_FOUND" ? (
          <EmptyState illustration={<Kobi pose="resting" size={96} decorative />} title={t("portfolio.private")} body={errorMessage(q.error)} />
        ) : (
          <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
        )
      ) : !q.data ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-caption font-semibold uppercase tracking-wide text-fg-muted">{t("portfolio.eyebrow")}</p>
            <h1 className="text-display">{q.data.name}</h1>
          </div>
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 text-h2">
              <FolderGit2 className="h-5 w-5 text-brand-primary" aria-hidden /> {t("portfolio.projects")}
            </h2>
            {q.data.projects.length === 0 ? (
              <p className="text-small text-fg-muted">{t("portfolio.noProjects")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {q.data.projects.map((p) => (
                  <li key={p.repo_url} className="rounded-input border-2 border-ink bg-surface-base p-3">
                    <p className="text-small font-semibold">{p.title}</p>
                    {p.approved_at && <p className="text-caption text-fg-muted">{t("portfolio.approved", { date: formatDate(p.approved_at) })}</p>}
                    <div className="flex flex-wrap gap-x-4">
                      <a href={p.repo_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-small font-semibold underline">
                        {t("portfolio.code")} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </a>
                      {p.live_url && (
                        <a href={p.live_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-small font-semibold underline">
                          {t("portfolio.live")} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 text-h2">
              <Award className="h-5 w-5 text-brand-primary" aria-hidden /> {t("portfolio.certificates")}
            </h2>
            {q.data.certificates.length === 0 ? (
              <p className="text-small text-fg-muted">{t("portfolio.noCertificates")}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {q.data.certificates.map((c) => (
                  <li key={c.id}>
                    <Link href={`/verify/${c.public_id}`} className="inline-flex min-h-touch items-center gap-2 text-small font-semibold underline">
                      {c.title} · {formatDate(c.issued_at)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </PublicShell>
  );
}
