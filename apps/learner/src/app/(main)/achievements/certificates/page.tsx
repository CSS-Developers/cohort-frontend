"use client";
/* Certificates (§5.2, §19.1): download, share and verification link. */
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Award, CheckCircle2, Copy, Download, ExternalLink, Linkedin, XCircle } from "lucide-react";
import type { Certificate } from "@cohort/api-client";
import { Button, Card, Chip, EmptyState, ErrorState, Kobi, Skeleton, buttonClasses, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";

/** LinkedIn's "Add to profile" certification form, pre-filled (§5.2). */
function linkedInUrl(c: Certificate, verifyUrl: string) {
  const d = new Date(c.issued_at);
  const p = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: c.title,
    organizationName: "Cohort",
    issueYear: String(d.getFullYear()),
    issueMonth: String(d.getMonth() + 1),
    certUrl: verifyUrl,
    certId: c.public_id,
  });
  return `https://www.linkedin.com/profile/add?${p.toString()}`;
}

function CertCard({ c }: { c: Certificate }) {
  const t = useT();
  const [copied, setCopied] = React.useState(false);
  const verifyUrl = typeof window !== "undefined" ? `${window.location.origin}/verify/${c.public_id}` : `/verify/${c.public_id}`;
  const pdf = useMutation({
    mutationFn: () => api.certificatePdf(c.id),
    onSuccess: (r) => window.open(r.url, "_blank", "noopener"),
  });
  const valid = c.status === "valid";
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Award className="h-5 w-5 text-brand-primary" aria-hidden />
        <h2 className="text-h3">{c.title}</h2>
        <Chip tone={valid ? "success" : "danger"} icon={valid ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <XCircle className="h-3 w-3" aria-hidden />}>
          {valid ? t("certificates.valid") : t("certificates.revoked")}
        </Chip>
      </div>
      <p className="text-small">
        {t(`certificates.kind.${c.kind}`)} · {t("certificates.issued", { date: formatDate(c.issued_at) })} · <span className="font-mono">{c.public_id}</span>
      </p>
      <p className="text-caption text-fg-muted">{t("certificates.wording", { code: c.exam_code })}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<Download className="h-4 w-4" aria-hidden />} loading={pdf.isPending} onClick={() => pdf.mutate()}>
          {t("certificates.pdf")}
        </Button>
        <a href={linkedInUrl(c, verifyUrl)} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary")}>
          <Linkedin className="h-4 w-4" aria-hidden /> {t("certificates.linkedin")}
        </a>
        <Button
          variant="ghost"
          icon={<Copy className="h-4 w-4" aria-hidden />}
          onClick={async () => {
            await navigator.clipboard?.writeText(verifyUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? t("certificates.copied") : t("certificates.copy")}
        </Button>
        <Link href={`/verify/${c.public_id}`} className={buttonClasses("ghost")}>
          <ExternalLink className="h-4 w-4" aria-hidden /> {t("certificates.view")}
        </Link>
      </div>
      {pdf.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(pdf.error)}</p>}
    </Card>
  );
}

export default function CertificatesPage() {
  const t = useT();
  const q = useQuery({ queryKey: qk.certificates, queryFn: api.myCertificates });
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-40 w-full" />;
  if (q.data.length === 0)
    return (
      <EmptyState
        illustration={<Kobi pose="nest-complete" size={112} decorative />}
        title={t("certificates.none")}
        body={t("certificates.noneBody")}
        action={
          <Link href="/learn/cybersecurity" className={buttonClasses("primary")}>
            {t("shell.nav.learn")}
          </Link>
        }
      />
    );
  return (
    <div className="flex flex-col gap-3">
      {q.data.map((c) => (
        <CertCard key={c.id} c={c} />
      ))}
    </div>
  );
}
