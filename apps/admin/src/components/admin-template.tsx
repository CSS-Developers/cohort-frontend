"use client";
/*
 * Shared table-and-form template for all admin areas (plan, Friday: "Admin and CMS
 * screens use one shared table-and-form template"). Dense, table-first (§19.3),
 * with the record's audit trail always visible on its detail panel.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CircleDot, ExternalLink, Plus, X, XCircle } from "lucide-react";
import { Button, Callout, Chip, DataTable, Dialog, EmptyState, ErrorState, Field, IconButton, Input, Select, Skeleton, Textarea, useT, type Column, type Tone } from "@cohort/ui";
import type { AdminAction, AdminArea, AdminResource, AdminRow } from "@cohort/api-client";
import { api, errorCode, errorField, errorMessage } from "@/lib/api";

const STATUS_KEYS = new Set(["status", "state", "repo_check"]);
const toneFor = (v: string): Tone => {
  if (/^(active|active_free|active_paid|paid|valid|verified|succeeded|delivered|sent|released|approved|accepted|completed|final|true)$/.test(v)) return "success";
  if (/^(at_risk|under_review|in_review|paused|comeback|pending|queued|refunded|submitted|in_progress|changes_requested)$/.test(v)) return "warning";
  if (/^(lapsed|revoked|failed|rejected|suspended|deleted|deactivated|withheld|expired|false)$/.test(v)) return "danger";
  return "neutral";
};
const iconFor = (tone: Tone) =>
  tone === "success" ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : tone === "danger" ? <XCircle className="h-3 w-3" aria-hidden /> : tone === "warning" ? <AlertTriangle className="h-3 w-3" aria-hidden /> : <CircleDot className="h-3 w-3" aria-hidden />;

export const humanise = (k: string) => (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, " ");

function Cell({ k, v }: { k: string; v: AdminRow[string] }) {
  if (typeof v === "boolean") {
    const tone = v ? "success" : "neutral";
    return (
      <Chip tone={tone} icon={iconFor(tone)}>
        {v ? "Yes" : "No"}
      </Chip>
    );
  }
  if (STATUS_KEYS.has(k) && typeof v === "string") {
    const tone = toneFor(v);
    return (
      <Chip tone={tone} icon={iconFor(tone)}>
        {humanise(v)}
      </Chip>
    );
  }
  // Evidence files, proctoring snapshots and repositories: open in a new tab.
  if (typeof v === "string" && /^https?:\/\//.test(v))
    return (
      <a href={v} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all font-medium text-brand-primary underline-offset-2 hover:underline">
        {humanise(k)} <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
      </a>
    );
  return <>{v === null || v === "" ? "—" : String(v)}</>;
}

function ActionDialog({
  area,
  action,
  rowIds,
  onClose,
}: {
  area: AdminArea;
  action: AdminAction | null;
  rowIds: Array<string | null>;
  onClose: () => void;
}) {
  const t = useT();
  const qc = useQueryClient();
  const [reason, setReason] = React.useState("");
  const [fields, setFields] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    setReason("");
    setFields({});
  }, [action]);

  const run = useMutation({
    mutationFn: async () => {
      for (const id of rowIds) await api.adminAction(area, id, action!.id, { reason, fields });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", area] });
      void qc.invalidateQueries({ queryKey: ["admin", "audit"] });
      void qc.invalidateQueries({ queryKey: ["audit-trail"] });
      onClose();
    },
  });
  if (!action) return null;
  const bad = errorField(run.error);
  const missingReason = action.requires_reason && !reason.trim();
  const missingField = (action.fields ?? []).some((f) => !f.optional && !(fields[f.name] ?? "").trim());

  return (
    <Dialog
      open={!!action}
      onClose={onClose}
      title={rowIds.length > 1 ? `${action.label} · ${t("admin.bulk", { n: rowIds.length })}` : action.label}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant={action.danger ? "danger" : "primary"} loading={run.isPending} disabled={missingReason || missingField} onClick={() => run.mutate()}>
            {t("admin.confirm")}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!missingReason && !missingField) run.mutate();
        }}
      >
        {(action.fields ?? []).map((f) => (
          <Field key={f.name} id={`f-${f.name}`} label={f.label} error={bad === f.name ? errorMessage(run.error) : undefined}>
            {(p) =>
              f.type === "select" ? (
                <Select {...p} value={fields[f.name] ?? ""} onChange={(e) => setFields((s) => ({ ...s, [f.name]: e.target.value }))}>
                  <option value="">—</option>
                  {f.options?.map((o) =>
                    typeof o === "string" ? (
                      <option key={o} value={o}>
                        {humanise(o)}
                      </option>
                    ) : (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ),
                  )}
                </Select>
              ) : (
                <Input {...p} type={f.type} value={fields[f.name] ?? ""} onChange={(e) => setFields((s) => ({ ...s, [f.name]: e.target.value }))} />
              )
            }
          </Field>
        ))}
        <Field
          id="reason"
          label={action.requires_reason ? t("admin.reason") : t("admin.reasonOptional")}
          hint={action.requires_reason ? t("admin.reasonHint") : undefined}
          error={bad === "reason" ? errorMessage(run.error) : undefined}
        >
          {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} required={action.requires_reason} />}
        </Field>
        {run.isError && !bad && (
          <p role="alert" className="text-small text-status-danger">
            {errorMessage(run.error)}
          </p>
        )}
      </form>
    </Dialog>
  );
}

/** Extra lists for the open row (a learner's progress, an attempt's proctoring events). */
function RelatedList({ rel, rowId }: { rel: NonNullable<AdminResource["related"]>[number]; rowId: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["admin-related", rel.title, rowId], queryFn: () => rel.load(rowId) });
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-h3">{rel.title}</h3>
      {q.isError ? (
        <p role="alert" className="text-small text-status-danger">
          {errorMessage(q.error)}
        </p>
      ) : !q.data ? (
        <Skeleton className="h-16 w-full" />
      ) : q.data.length === 0 ? (
        <p className="text-small text-fg-muted">{t("admin.nothingYet")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {q.data.map((r) => (
            <li key={String(r.id)} className="rounded-input bg-fg/[0.04] p-2 text-caption">
              <dl className="grid grid-cols-[auto_1fr] gap-x-2">
                {Object.entries(r)
                  .filter(([k]) => k !== "id")
                  .map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt className="text-fg-muted">{humanise(k)}</dt>
                      <dd className="break-words">
                        <Cell k={k} v={v} />
                      </dd>
                    </React.Fragment>
                  ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AuditTrail({ target }: { target: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["audit-trail", target], queryFn: () => api.adminAudit(target) });
  const rows = q.data ?? [];
  return (
    <section aria-labelledby="trail-h" className="flex flex-col gap-2">
      <h3 id="trail-h" className="text-h3">
        {t("admin.auditTrail")}
      </h3>
      {rows.length === 0 ? (
        <p className="text-small text-fg-muted">{t("admin.noAudit")}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={String(r.id)} className="rounded-input bg-fg/[0.04] p-2 text-small">
              <p className="font-medium">{String(r.action)}</p>
              <p className="text-caption text-fg-muted">
                {String(r.actor)} · {String(r.at)}
              </p>
              {r.reason && <p className="text-caption">“{String(r.reason)}”</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function AdminAreaPage({ area }: { area: AdminArea }) {
  const t = useT();
  const q = useQuery({ queryKey: ["admin", area], queryFn: () => api.adminResource(area) });
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [detail, setDetail] = React.useState<AdminRow | null>(null);
  const [inlineDetails, setInlineDetails] = React.useState(false);
  const detailOpener = React.useRef<HTMLButtonElement>(null);
  const detailHeading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    const wide = window.matchMedia("(min-width: 1280px)");
    const update = () => setInlineDetails(wide.matches);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);
  const detailId = detail?.id;
  React.useEffect(() => {
    if (inlineDetails && detailId != null) detailHeading.current?.focus();
  }, [inlineDetails, detailId]);
  const closeDetails = () => {
    setDetail(null);
    detailOpener.current?.focus();
  };
  const [pending, setPending] = React.useState<{ action: AdminAction; rowIds: Array<string | null> } | null>(null);
  const [bulkAction, setBulkAction] = React.useState("");

  React.useEffect(() => {
    // keep the open detail panel in sync after an action
    if (detail && q.data) setDetail(q.data.rows.find((r) => r.id === detail.id) ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);

  const rows = q.data?.rows;
  const keys = rows?.[0] ? Object.keys(rows[0]).filter((k) => k !== "id") : [];
  const columns: Column<AdminRow>[] = keys.map((k, i) => ({
    key: k,
    header: humanise(k),
    value: (r) => (typeof r[k] === "boolean" ? (r[k] ? 1 : 0) : (r[k] as string | number | null)),
    render: (r) => (
      <>
        <Cell k={k} v={r[k] ?? null} />
        {i === 0 && (
          <button
            type="button"
            aria-label={t("admin.viewDetails", { record: String(r.name ?? r.title ?? r.learner ?? r[k] ?? r.id) })}
            aria-haspopup={inlineDetails ? undefined : "dialog"}
            className="block min-h-touch text-left font-semibold text-brand-primary underline-offset-2 hover:underline"
            onClick={(event) => {
              detailOpener.current = event.currentTarget;
              event.currentTarget.focus();
              setDetail(r);
            }}
          >
            {t("admin.viewDetailsAction")}
          </button>
        )}
      </>
    ),
    hideBelow: i > 3 ? "lg" : i > 1 ? "md" : undefined,
  }));
  const bulkable = (q.data?.actions ?? []).filter((a) => !a.fields?.length);
  const details = detail && (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-small">
        {Object.entries(detail).map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-fg-muted">{humanise(k)}</dt>
            <dd className="break-words">
              <Cell k={k} v={v} />
            </dd>
          </React.Fragment>
        ))}
      </dl>
      {(q.data?.actions.length ?? 0) > 0 && (
        <section aria-labelledby="actions-h" className="flex flex-col gap-2">
          <h3 id="actions-h" className="text-h3">
            {t("admin.actions")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {q.data!.actions.map((a) => (
              <Button key={a.id} size="sm" variant={a.danger ? "danger" : "secondary"} onClick={() => setPending({ action: a, rowIds: [String(detail.id)] })}>
                {a.label}
              </Button>
            ))}
          </div>
        </section>
      )}
      {q.data?.related?.map((rel) => <RelatedList key={rel.title} rel={rel} rowId={String(detail.id)} />)}
      {area !== "audit" && <AuditTrail target={String(detail.id)} />}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.admin")}</p>
          <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{t(`shell.nav.${area}`)}</h1>
          <p className="text-small text-fg-muted">{t(`admin.areaIntro.${area}`)}</p>
        </div>
        {q.data?.create && (
          <Button icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setPending({ action: q.data!.create!, rowIds: [null] })}>
            {q.data.create.label}
          </Button>
        )}
      </div>

      {q.data?.notice && (
        <Callout kind="tip" title={t("admin.noticeTitle")}>
          {q.data.notice}
        </Callout>
      )}
      {(q.data?.tools?.length ?? 0) > 0 && (
        <section aria-label={t("admin.tools")} className="flex flex-wrap gap-2">
          {q.data!.tools!.map((a) => (
            <Button key={a.id} variant={a.danger ? "danger" : "secondary"} onClick={() => setPending({ action: a, rowIds: [null] })}>
              {a.label}
            </Button>
          ))}
        </section>
      )}

      {q.isError && errorCode(q.error) === "NOT_AVAILABLE_YET" ? (
        <EmptyState title={errorMessage(q.error)} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : q.data && q.data.rows.length === 0 && (q.data.tools?.length ?? 0) > 0 ? null : (
        <div className="flex gap-4">
          <div className="min-w-0 flex-1">
            <DataTable
              caption={t(`shell.nav.${area}`)}
              rows={rows}
              loading={q.isLoading}
              columns={columns}
              rowKey={(r) => String(r.id)}
              onRowClick={(r) => {
                detailOpener.current = null;
                setDetail(r);
              }}
              filterPlaceholder={t("common.search")}
              selectable={bulkable.length > 0}
              selected={selected}
              onSelectedChange={setSelected}
              toolbar={
                selected.size > 0 && bulkable.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <span className="text-small text-fg-muted">{t("admin.bulk", { n: selected.size })}</span>
                    <Select aria-label={t("admin.bulkPick")} value={bulkAction} onChange={(e) => setBulkAction(e.target.value)} className="!w-auto">
                      <option value="">{t("admin.bulkPick")}</option>
                      {bulkable.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="secondary"
                      disabled={!bulkAction}
                      onClick={() => {
                        const a = bulkable.find((x) => x.id === bulkAction);
                        if (a) setPending({ action: a, rowIds: [...selected] });
                      }}
                    >
                      {t("admin.bulkApply")}
                    </Button>
                  </div>
                ) : null
              }
            />
          </div>

          {inlineDetails ? (details && (
            <aside aria-labelledby="record-details" className="flex w-[340px] shrink-0 flex-col gap-4 rounded-card bg-surface-raised p-4 shadow-card">
              <div className="flex items-center justify-between">
                <h2 id="record-details" ref={detailHeading} tabIndex={-1} className="text-h2">{t("admin.details")}</h2>
                <IconButton label={t("common.close")} onClick={closeDetails}>
                  <X className="h-4 w-4" aria-hidden />
                </IconButton>
              </div>
              {details}
            </aside>
          )) : (
            // Keep the dialog mounted until its native close event has restored focus.
            <Dialog side="right" open={!!detail} onClose={closeDetails} title={t("admin.details")}>
              {details}
            </Dialog>
          )}
        </div>
      )}

      <ActionDialog
        area={area}
        action={pending?.action ?? null}
        rowIds={pending?.rowIds ?? []}
        onClose={() => {
          setPending(null);
          setSelected(new Set());
          setBulkAction("");
        }}
      />
    </div>
  );
}
