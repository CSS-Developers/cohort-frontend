"use client";
/* Per-module discussion threads (§19.1 Community). */
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MessageSquare, Plus } from "lucide-react";
import { Button, Card, cn, EmptyState, ErrorState, Field, Input, Textarea, useT, SkeletonRows } from "@cohort/ui";
import { api, errorMessage, fieldError, qk, type FieldError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { CommunityRail } from "@/components/community/community-rail";
import { DoneMark } from "@/components/learning/status";

export default function ModuleThreadsPage() {
  const t = useT();
  const router = useRouter();
  const { moduleId } = useParams<{ moduleId: string }>();
  const q = useQuery({ queryKey: qk.threads(moduleId), queryFn: () => api.threads(moduleId) });
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [err, setErr] = React.useState<FieldError | null>(null);
  const create = useMutation({
    mutationFn: () => api.createThread(moduleId, { title, body }),
    onSuccess: (th) => router.push(`/community/t/${th.id}`),
    onError: (e) => setErr(fieldError(e)),
  });
  const moduleTitle = q.data?.[0]?.module_title;

  return (
    <div className="flex w-full flex-col gap-4">
      <CommunityRail moduleId={moduleId} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-caption font-semibold uppercase tracking-[0.08em] text-fg-muted">{t("community.eyebrow")}</p>
          <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{moduleTitle ?? t("community.title")}</h1>
        </div>
        {!open && (
          <Button icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setOpen(true)}>
            {t("community.ask")}
          </Button>
        )}
      </div>

      {open && (
        <Card className="p-5">
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }} noValidate>
            <Field id="th-title" label={t("community.questionTitle")} error={err?.field === "title" ? err.message : undefined}>
              {(p) => <Input {...p} placeholder={t("placeholders.threadTitle")} value={title} onChange={(e) => setTitle(e.target.value)} />}
            </Field>
            <Field id="th-body" label={t("community.details")} hint={t("community.detailsHint")} error={err?.field === "body" ? err.message : undefined}>
              {(p) => <Textarea {...p} rows={5} placeholder={t("placeholders.threadBody")} value={body} onChange={(e) => setBody(e.target.value)} />}
            </Field>
            <p className="text-caption text-fg-muted">{t("community.etiquette")}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={create.isPending}>
                {t("community.post")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {q.isError ? (
        <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <SkeletonRows rows={4} />
      ) : q.data.length === 0 ? (
        <EmptyState mascot="thinking" title={t("community.empty")} body={t("community.emptyBody")} />
      ) : (
        <ul className="grid gap-2 min-[1700px]:grid-cols-2 min-[1700px]:gap-3">
          {q.data.map((th) => (
            <li key={th.id}>
              <Link href={`/community/t/${th.id}`} className="lift flex h-full items-center gap-4 rounded-card bg-surface-raised p-4 shadow-card sm:p-5">
                {/* Reply count leads: it's what people scan for. */}
                <span className={cn("flex w-12 shrink-0 flex-col items-center rounded-tile py-1.5", th.solved ? "bg-status-success/10 text-status-success" : "bg-fg/[0.06] text-fg")}>
                  <span className="font-mono text-h3 font-semibold leading-none">{th.reply_count}</span>
                  <MessageSquare className="mt-1 h-3.5 w-3.5 opacity-70" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-body font-semibold">{th.title}</span>
                  <span className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
                    {th.author} · <span className="font-mono">{formatDate(th.created_at, { day: "numeric", month: "short" })}</span>
                    <span className="sr-only">{th.reply_count === 1 ? t("community.replyOne") : t("community.replies", { n: th.reply_count })}</span>
                    {th.solved && <DoneMark label={t("community.answered")} />}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
