"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { Button, ErrorState, Field, Input, Skeleton, useT } from "@cohort/ui";
import type { ContentItem, ContentStatus } from "@cohort/api-client";
import { api, errorMessage } from "@/lib/api";
import { ContentStatusChip } from "@/components/cms/status";
import { LessonEditor } from "@/components/cms/lesson-editor";
import { PracticeEditor } from "@/components/cms/practice-editor";
import { LabEditor, QuestionEditor } from "@/components/cms/lab-question-editors";

const NEXT: Record<ContentStatus, Array<"in_review" | "approved" | "published" | "draft">> = {
  draft: ["in_review"],
  in_review: ["draft", "approved"],
  approved: ["draft", "published"],
  published: [],
};

export default function ContentEditorPage() {
  const t = useT();
  const qc = useQueryClient();
  const router = useRouter();
  const { id: rawId } = useParams<{ id: string }>();
  const id = decodeURIComponent(rawId);
  const q = useQuery({ queryKey: ["cms-item", id], queryFn: () => api.cmsGet(id) });
  const [draft, setDraft] = React.useState<ContentItem | null>(null);
  const [tags, setTags] = React.useState("");
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    if (q.data && !dirty) {
      setDraft(q.data);
      setTags(q.data.objective_tags.join(", "));
      // Not created yet: the first save creates it, so start with Save on.
      if (q.data.unsaved) setDirty(true);
    }
  }, [q.data, dirty]);

  // Warn before leaving with unsaved edits.
  React.useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const refresh = (item: ContentItem) => {
    qc.setQueryData(["cms-item", id], item);
    void qc.invalidateQueries({ queryKey: ["cms"] });
  };

  const save = useMutation({
    mutationFn: () =>
      api.cmsSave(id, {
        title: draft!.title,
        objective_tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
        body: draft!.body,
      }),
    onSuccess: (item) => {
      setDirty(false);
      refresh(item);
      if (item.id !== id) {
        qc.setQueryData(["cms-item", item.id], item);
        router.replace(`/admin/content/${encodeURIComponent(item.id)}`);
      }
    },
  });
  const move = useMutation({ mutationFn: (to: "in_review" | "approved" | "published" | "draft") => api.cmsTransition(id, to), onSuccess: refresh });

  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!draft) return <Skeleton className="h-96 w-full" />;

  const update = (patch: Partial<ContentItem>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setDirty(true);
  };
  const setBody = (body: ContentItem["body"]) => update({ body });

  return (
    <div className="flex flex-col gap-4 pb-24">
      <Link href="/admin/content" className="inline-flex min-h-touch items-center gap-1 self-start text-small text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("cms.title")}
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <p className="basis-full font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.content")}</p>
        <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{draft.title || t(`cms.kinds.${draft.kind}`)}</h1>
        <ContentStatusChip status={q.data!.status} />
        <span className="text-caption text-fg-muted">
          {t("cms.version", { n: q.data!.version })} · {t(`cms.kinds.${draft.kind}`)} · {t("cms.author")}: {q.data!.author}
          {q.data!.reviewer ? ` · ${t("cms.reviewer")}: ${q.data!.reviewer}` : ""}
        </span>
      </div>
      {q.data!.status === "published" && <p className="text-small text-fg-muted">{t("cms.publishedNote")}</p>}
      {q.data!.unsaved && <p className="text-small text-fg-muted">{t("cms.notSaved")}</p>}
      {q.data!.secrets_hidden && <p className="text-small text-fg-muted">{t("cms.secretsHidden")}</p>}

      <div className="grid gap-3 rounded-card bg-surface-raised p-4 shadow-card sm:grid-cols-2">
        <Field id="title" label={t("cms.titleField")}>
          {(p) => <Input {...p} value={draft.title} onChange={(e) => update({ title: e.target.value })} />}
        </Field>
        <Field id="tags" label={t("cms.objectives")} hint={t("cms.objectivesHint")}>
          {(p) => (
            <Input
              {...p}
              value={tags}
              onChange={(e) => {
                setTags(e.target.value);
                setDirty(true);
              }}
            />
          )}
        </Field>
      </div>

      {draft.body.kind === "lesson" && <LessonEditor body={draft.body} onChange={setBody} />}
      {draft.body.kind === "practice" && <PracticeEditor itemId={id} body={draft.body} onChange={setBody} dirty={dirty} />}
      {draft.body.kind === "lab" && <LabEditor body={draft.body} onChange={setBody} />}
      {draft.body.kind === "question" && <QuestionEditor body={draft.body} onChange={setBody} />}

      {/* Sticky action bar: save, then move through the review workflow (§9.1). */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-surface-raised/95 shadow-overlay backdrop-blur lg:left-[232px]">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <span className="mr-auto text-caption text-fg-muted" aria-live="polite">
            {save.isPending ? t("common.saving") : dirty ? t("common.unsaved") : save.isSuccess ? t("common.saved") : ""}
          </span>
          {(save.isError || move.isError) && (
            <p role="alert" className="w-full text-small text-status-danger sm:w-auto">
              {errorMessage(save.error ?? move.error)}
            </p>
          )}
          <Button variant="secondary" icon={<Save className="h-4 w-4" aria-hidden />} onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty}>
            {t("common.save")}
          </Button>
          {(q.data!.unsaved ? [] : NEXT[q.data!.status]).map((to) => (
            <Button key={to} variant={to === "draft" ? "ghost" : "primary"} disabled={dirty} loading={move.isPending && move.variables === to} onClick={() => move.mutate(to)}>
              {t(`cms.workflow.${to}`)}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
