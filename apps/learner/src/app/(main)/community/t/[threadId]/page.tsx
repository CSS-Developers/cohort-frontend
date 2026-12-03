"use client";
/* A discussion thread: question, replies, reply form, "mark as helpful" for the asker (§7.1, §19.1). */
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ThumbsUp } from "lucide-react";
import type { Post } from "@cohort/api-client";
import { Button, Card, Chip, ErrorState, Field, Skeleton, Textarea, useT } from "@cohort/ui";
import { api, errorMessage, fieldError, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";

function PostCard({ p, canMark, onMark, marking }: { p: Post; canMark: boolean; onMark?: () => void; marking?: boolean }) {
  const t = useT();
  return (
    <Card className={p.helpful ? "flex flex-col gap-2 border-l-4 border-l-status-success" : "flex flex-col gap-2"}>
      <p className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
        <span className="font-semibold text-fg">{p.author}</span> · {formatDate(p.created_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
        {p.helpful && (
          <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>
            {t("community.helpful")}
          </Chip>
        )}
      </p>
      <p className="whitespace-pre-wrap text-body">{p.body}</p>
      {canMark && (
        <Button variant={p.helpful ? "secondary" : "ghost"} size="sm" className="self-start" aria-pressed={p.helpful} icon={<ThumbsUp className="h-4 w-4" aria-hidden />} loading={marking} onClick={onMark}>
          {p.helpful ? t("community.unmark") : t("community.markHelpful")}
        </Button>
      )}
    </Card>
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

  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-64 w-full" />;
  const d = q.data;
  const replyErr = reply.error ? fieldError(reply.error) : null;

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-4">
      <Link href={`/community/m/${d.thread.module_id}`} className="inline-flex min-h-touch items-center gap-1 self-start text-small font-semibold text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {d.thread.module_title || t("community.title")}
      </Link>
      <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{d.thread.title}</h1>
      <PostCard p={d.question} canMark={false} />
      <h2 className="text-h2">{d.replies.length === 1 ? t("community.replyOne") : t("community.replies", { n: d.replies.length })}</h2>
      {d.can_mark_helpful && d.replies.length > 0 && <p className="text-caption text-fg-muted">{t("community.markHint")}</p>}
      <ul className="flex flex-col gap-2">
        {d.replies.map((r) => (
          <li key={r.id}>
            <PostCard p={r} canMark={d.can_mark_helpful && !r.mine} onMark={() => mark.mutate(r.id)} marking={mark.isPending && mark.variables === r.id} />
          </li>
        ))}
      </ul>
      {mark.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(mark.error)}</p>}
      <Card className="p-5">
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
