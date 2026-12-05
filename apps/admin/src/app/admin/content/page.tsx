"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button, DataTable, Dialog, ErrorState, Field, Input, Select, Tabs, useT, type Column } from "@cohort/ui";
import type { ContentItem, ContentKind } from "@cohort/api-client";
import { api, errorField, errorMessage } from "@/lib/api";
import { ContentStatusChip } from "@/components/cms/status";

type Filter = "all" | ContentKind;

export default function ContentListPage() {
  const t = useT();
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>("all");
  const q = useQuery({ queryKey: ["cms", filter], queryFn: () => api.cmsList(filter === "all" ? undefined : filter) });
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<ContentKind>("lesson");
  const [title, setTitle] = React.useState("");
  const [target, setTarget] = React.useState("");
  const catalogue = useQuery({ queryKey: ["cms-catalogue"], queryFn: () => api.cmsCatalogue(), enabled: open });
  const isQuestion = kind === "question";
  const units = (catalogue.data?.tracks ?? []).flatMap((tr) => tr.units.filter((u) => u.kind === kind).map((u) => ({ ...u, track: tr.name })));
  const tracks = catalogue.data?.tracks ?? [];
  const unit = units.find((u) => u.id === target);
  const create = useMutation({
    mutationFn: () => api.cmsCreate(kind, title.trim() || unit?.title || "", isQuestion ? { track_id: target } : { unit_id: target }),
    onSuccess: (item) => router.push(`/admin/content/${encodeURIComponent(item.id)}`),
  });

  const columns: Column<ContentItem>[] = [
    {
      key: "title",
      header: t("cms.titleField"),
      value: (r) => r.title,
      render: (r) => <Link href={`/admin/content/${encodeURIComponent(r.id)}`} className="font-semibold text-brand-primary underline-offset-2 hover:underline">{r.title}</Link>,
    },
    { key: "kind", header: t("cms.kind"), value: (r) => r.kind, render: (r) => t(`cms.kinds.${r.kind}`) },
    { key: "status", header: "Status", value: (r) => r.status, render: (r) => <ContentStatusChip status={r.status} /> },
    { key: "version", header: "Version", value: (r) => r.version, render: (r) => t("cms.version", { n: r.version }), hideBelow: "md" },
    { key: "module", header: t("cms.module"), value: (r) => r.module_title, hideBelow: "lg" },
    { key: "author", header: t("cms.author"), value: (r) => r.author, hideBelow: "md" },
    { key: "reviewer", header: t("cms.reviewer"), value: (r) => r.reviewer ?? "—", hideBelow: "lg" },
    { key: "updated", header: t("cms.updated"), value: (r) => r.updated_at, render: (r) => new Date(r.updated_at).toLocaleDateString(), hideBelow: "lg" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.content")}</p>
          <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{t("cms.title")}</h1>
          <p className="text-small text-fg-muted">{t("cms.intro")}</p>
        </div>
        <Button icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setOpen(true)}>
          {t("cms.new")}
        </Button>
      </div>
      <Tabs<Filter>
        label={t("cms.kind")}
        value={filter}
        onChange={setFilter}
        className="grid max-w-xl grid-cols-3 sm:flex [&>button]:min-w-0 [&>button]:break-words [&>button]:px-2"
        tabs={[
          { value: "all", label: t("cms.all") },
          { value: "lesson", label: t("cms.kinds.lesson") },
          { value: "practice", label: t("cms.kinds.practice") },
          { value: "lab", label: t("cms.kinds.lab") },
          { value: "question", label: t("cms.kinds.question") },
        ]}
      />
      {/* The tabs filter this one table, so it is the panel each tab controls. */}
      <div role="tabpanel" id={`panel-${filter}`} aria-labelledby={`tab-${filter}`}>
        {q.isError ? (
          <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
        ) : (
          <DataTable
            caption={t("cms.title")}
            rows={q.data}
            loading={q.isLoading}
            columns={columns}
            rowKey={(r) => r.id}
            onRowClick={(r) => router.push(`/admin/content/${encodeURIComponent(r.id)}`)}
            filterPlaceholder={t("common.search")}
          />
        )}
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("cms.new")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button loading={create.isPending} disabled={!target || (isQuestion && !title.trim())} onClick={() => create.mutate()}>
              {t("common.create")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field id="new-kind" label={t("cms.kind")}>
            {(p) => (
              <Select
                {...p}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as ContentKind);
                  setTarget("");
                }}
              >
                {(["lesson", "practice", "lab", "question"] as const).map((k) => (
                  <option key={k} value={k}>
                    {t(`cms.kinds.${k}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {catalogue.isError ? (
            <p role="alert" className="text-small text-status-danger">
              {errorMessage(catalogue.error)}
            </p>
          ) : isQuestion ? (
            <Field id="new-target" label={t("cms.track")}>
              {(p) => (
                <Select {...p} value={target} onChange={(e) => setTarget(e.target.value)} disabled={catalogue.isLoading}>
                  <option value="">{t("cms.pickTrack")}</option>
                  {tracks.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <Field id="new-target" label={t("cms.unit")} hint={!catalogue.isLoading && units.length === 0 ? t("cms.noUnits", { kind: t(`cms.kinds.${kind}`).toLowerCase() }) : undefined}>
              {(p) => (
                <Select {...p} value={target} onChange={(e) => setTarget(e.target.value)} disabled={catalogue.isLoading || units.length === 0}>
                  <option value="">{t("cms.pickUnit")}</option>
                  {units.map((u) => {
                    const label = `${u.track} · ${u.module} · ${u.title}`;
                    return (
                      <option key={u.id} value={u.id}>
                        {u.draft_id ? t("cms.hasDraft", { title: label }) : label}
                      </option>
                    );
                  })}
                </Select>
              )}
            </Field>
          )}
          {!unit?.draft_id && (
            <Field id="new-title" label={isQuestion ? t("cms.questionField") : t("cms.titleField")} error={errorField(create.error) === "title" ? errorMessage(create.error) : undefined}>
              {(p) => <Input {...p} value={title} placeholder={unit?.title} onChange={(e) => setTitle(e.target.value)} />}
            </Field>
          )}
          {create.isError && errorField(create.error) !== "title" && (
            <p role="alert" className="text-small text-status-danger">
              {errorMessage(create.error)}
            </p>
          )}
        </div>
      </Dialog>
    </div>
  );
}
