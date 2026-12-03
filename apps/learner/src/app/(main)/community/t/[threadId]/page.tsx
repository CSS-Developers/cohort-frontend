"use client";
/* A discussion thread: question, replies, reply form, "mark as helpful" for the asker (§7.1, §19.1). */
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ThumbsUp } from "lucide-react";
import type { Post } from "@cohort/api-client";
import { Button, Card, cn, ErrorState, Field, Textarea, useT, SkeletonPage } from "@cohort/ui";
import { api, errorMessage, fieldError, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { CommunityRail, initials } from "@/components/community/community-rail";
import { DoneMark } from "@/components/learning/status";

function PostCard({ p, canMark, onMark, marking, question }: { p: Post; canMark: boolean; onMark?: () => void; marking?: boolean; question?: boolean }) {
  const t = useT();
  return (
    <article className={cn("relative flex gap-3 rounded-card p-4 sm:p-5", question ? "bg-surface-raised shadow-card" : p.helpful ? "bg-status-success/[0.08]" : "bg-surface-raised")}>
      <span aria-hidden className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-input font-mono text-caption font-semibold", p.mine ? "bg-brand-primary text-brand-on" : "bg-fg/[0.08] text-fg-muted")}>
        {initials(p.author)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-muted">
          <span className="text-small font-semibold text-fg">{p.author}</span>
          <span className="font-mono">{formatDate(p.created_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
          {p.helpful && <DoneMark label={t("community.helpful")} />}
        </p>
        <p className="whitespace-pre-wrap text-body">{p.body}</p>
        {canMark && (
          <Button variant={p.helpful ? "secondary" : "ghost"} size="sm" className="-ml-2 self-start" aria-pressed={p.helpful} icon={<ThumbsUp className="h-4 w-4" aria-hidden />} loading={marking} onClick={onMark}>
            {p.helpful ? t("community.unmark") : t("community.markHelpful")}
          </Button>
        )}
      </div>
    </article>
  );
}

export default function ThreadPage() {
  const t = useT();
  const qc = useQueryClient();
  const { threadId } = useParams<{ threadId: string }>();
  const q = useQuery({ queryKey: qk.thread(threadId), queryFn: () => api.thread(threadId) });
  const [body, setBody] = React.useState("");
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.thread(threadId) });
    if (q.data) void qc.invalidateQueries({ queryKey: qk.threads(q.data.thread.module_id) });
  };
  const reply = useMutation({
    mutationFn: () => api.reply(threadId, body),
    onSuccess: () => {
      setBody("");
      refresh();
    },
  });
  const mark = useMutation({ mutationFn: (id: string) => api.markHelpful(id), onSuccess: refresh });

  if (q.isError) return <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <SkeletonPage cards={2} />;
  const d = q.data;
  const replyErr = reply.error ? fieldError(reply.error) : null;

  return (
    // Very wide screens: the conversation and a sticky reply box side by side, so lines stay readable.
    <div className="grid w-full gap-4 min-[1700px]:grid-cols-[minmax(0,1fr)_400px] min-[1700px]:items-start min-[1700px]:gap-6">
      <CommunityRail moduleId={d.thread.module_id} thread={d.thread} />
      <div className="flex min-w-0 flex-col gap-4">
      <Link href={`/community/m/${d.thread.module_id}`} className="inline-flex min-h-touch items-center gap-1 self-start text-small font-semibold text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {d.thread.module_title || t("community.title")}
      </Link>
      <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{d.thread.title}</h1>
      <PostCard p={d.question} canMark={false} question />
      <h2 className="text-h2">{d.replies.length === 1 ? t("community.replyOne") : t("community.replies", { n: d.replies.length })}</h2>
      {d.can_mark_helpful && d.replies.length > 0 && <p className="text-caption text-fg-muted">{t("community.markHint")}</p>}
      {/* Replies hang off one thread line. */}
      <ul className="relative flex flex-col gap-2 pl-5 before:absolute before:bottom-4 before:left-[7px] before:top-4 before:w-[2px] before:rounded-full before:bg-fg/10 sm:pl-7 sm:before:left-[11px]">
        {d.replies.map((r) => (
          <li key={r.id}>
            <PostCard p={r} canMark={d.can_mark_helpful && !r.mine} onMark={() => mark.mutate(r.id)} marking={mark.isPending && mark.variables === r.id} />
          </li>
        ))}
      </ul>
      {mark.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(mark.error)}</p>}
      </div>
      <Card className="p-5 min-[1700px]:sticky min-[1700px]:top-6">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); reply.mutate(); }} noValidate>
          <Field id="reply" label={t("community.yourReply")} error={replyErr?.message}>
            {(p) => <Textarea {...p} rows={4} placeholder={t("placeholders.reply")} value={body} onChange={(e) => setBody(e.target.value)} />}
          </Field>
          <Button type="submit" className="self-start" loading={reply.isPending} disabled={!body.trim()}>
            {t("community.reply")}
          </Button>
        </form>
      </Card>
    </div>
  );
}
