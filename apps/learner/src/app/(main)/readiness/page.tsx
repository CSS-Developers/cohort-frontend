"use client";
/*
 * Readiness dashboard (§5.1, §19.1): domain mastery bars, the three gate conditions as a
 * checklist, what to practise next, mock exam history, and the booking guide when ready.
 * The gate is computed on the server, never ticked by hand.
 */
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpen, CheckCircle2, Circle, GraduationCap, Upload } from "lucide-react";
import type { Readiness } from "@cohort/api-client";
import { Button, Card, Chip, EmptyState, ErrorState, Field, HeroStat, Input, Kobi, linkAction, PageHero, RailCard, Skeleton, Tabs, buttonClasses, cn, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { PageRail } from "@/components/shell/app-shell";
import { formatDate } from "@/lib/format";
import { useCurrentTrack } from "@/lib/use-track";
import { DomainScoreBars } from "@/components/assessment/parts";

/** One series, a few points: bars with direct labels and the target line. Table view below. */
function MockHistoryChart({ history, target }: { history: Readiness["mock_history"]; target: number }) {
  const t = useT();
  const data = history.slice(-8);
  const W = 320;
  const H = 150;
  const top = 18;
  const base = H - 22;
  const slot = W / Math.max(data.length, 1);
  const bw = Math.min(40, slot - 12);
  const y = (v: number) => base - ((base - top) * v) / 100;
  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" role="img" aria-label={t("readiness.chartLabel", { n: data.length, target })}>
        <line x1={0} x2={W} y1={base} y2={base} className="stroke-border" strokeWidth={1} />
        <line x1={0} x2={W} y1={y(target)} y2={y(target)} className="stroke-ink" strokeWidth={1.5} strokeDasharray="4 3" />
        <text x={W - 2} y={y(target) - 4} textAnchor="end" className="fill-fg-muted stroke-surface-raised text-[10px]" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
          {t("readiness.target", { n: target })}
        </text>
        {data.map((h, i) => {
          const x = slot * i + (slot - bw) / 2;
          const yy = y(h.score);
          const r = Math.min(4, base - yy);
          return (
            <g key={h.date}>
              <title>{t("readiness.barTitle", { date: formatDate(h.date), n: h.score })}</title>
              {/* 4px rounded top (less for very short bars), square at the baseline. A 0% score draws no bar. */}
              {r > 0 && <path d={`M${x},${base} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${base} Z`} className="fill-brand-primary" />}
              {/* Surface-coloured halo keeps the label readable where it crosses the target line. */}
              <text x={x + bw / 2} y={yy - 4} textAnchor="middle" className="fill-fg stroke-surface-raised text-[11px] font-semibold" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
                {h.score}%
              </text>
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="fill-fg-muted text-[10px]">
                {formatDate(h.date, { day: "numeric", month: "short" })}
              </text>
            </g>
          );
        })}
      </svg>
      <details className="text-small">
        <summary className="min-h-touch cursor-pointer py-2 font-semibold">{t("readiness.showTable")}</summary>
        <table className="w-full max-w-sm text-left">
          <thead>
            <tr className="border-b border-ink">
              <th scope="col" className="py-1">{t("readiness.date")}</th>
              <th scope="col" className="py-1">{t("readiness.score")}</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.date} className="border-b border-border">
                <td className="py-1">{formatDate(h.date)}</td>
                <td className="py-1">{h.score}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Gate({ met, title, detail }: { met: boolean; title: string; detail: string }) {
  const t = useT();
  return (
    <li className={cn("flex gap-3 rounded-card border border-ink px-3 py-2", met ? "bg-status-success/10" : "bg-surface-base")}>
      {met ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-success" aria-hidden /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-fg-muted" aria-hidden />}
      <div>
        <p className="text-small font-semibold">
          {title} <span className="sr-only">{met ? t("readiness.met") : t("readiness.notMet")}</span>
        </p>
        <p className="text-small text-fg-muted">{detail}</p>
      </div>
    </li>
  );
}

function OfficialResult({ r }: { r: Readiness }) {
  const t = useT();
  const qc = useQueryClient();
  const [passed, setPassed] = React.useState<"yes" | "no" | "">("");
  const [score, setScore] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const report = useMutation({
    // The evidence file goes to private storage; an admin verifies it (§5.1).
    mutationFn: () =>
      api.reportOfficialResult({ exam_code: r.exam_code, passed: passed === "yes", score: score ? Number(score) : null, evidence_name: file?.name ?? "", evidence: file ?? undefined }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.readiness(r.exam_code) }),
  });
  if (r.official_result)
    return (
      <p role="status" className="text-small">
        {t(r.official_result.status === "verified" ? "readiness.officialVerified" : "readiness.officialPending", { result: r.official_result.passed ? t("readiness.passedWord") : t("readiness.notPassedWord") })}
      </p>
    );
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); report.mutate(); }} noValidate>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1 text-small font-semibold">{t("readiness.officialQ")}</legend>
        {(["yes", "no"] as const).map((v) => (
          <label key={v} className={cn("flex min-h-touch cursor-pointer items-center gap-2 rounded-input border border-ink px-3 text-small font-semibold", passed === v ? "bg-brand-primary/10" : "bg-surface-raised")}>
            <input type="radio" name="official" checked={passed === v} onChange={() => setPassed(v)} className="h-4 w-4" />
            {v === "yes" ? t("readiness.iPassed") : t("readiness.iDidNotPass")}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="off-score" label={t("readiness.officialScore")}>
          {(p) => <Input {...p} inputMode="numeric" placeholder={t("placeholders.score")} value={score} onChange={(e) => setScore(e.target.value.replace(/\D/g, ""))} />}
        </Field>
        <Field id="off-file" label={t("readiness.officialEvidence")}>
          {(p) => <Input {...p} type="file" accept="image/*,application/pdf" className="py-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
        </Field>
      </div>
      {report.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(report.error)}</p>}
      <Button type="submit" variant="secondary" className="self-start" icon={<Upload className="h-4 w-4" aria-hidden />} disabled={!passed || !file} loading={report.isPending}>
        {t("readiness.officialSend")}
      </Button>
    </form>
  );
}

export default function ReadinessPage() {
  const [chosen, setTab] = React.useState<"checks" | "practice" | "exams" | null>(null);
  const t = useT();
  const { track, isLoading } = useCurrentTrack();
  const code = track?.flagship_exam_code ?? "";
  const q = useQuery({ queryKey: qk.readiness(code), queryFn: () => api.readiness(code), enabled: !!code });

  if (!isLoading && !code) return <EmptyState illustration={<Kobi pose="focused" size={96} decorative />} title={t("readiness.noExam")} />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  const r = q.data;
  const g = r.gate;
  const tab = chosen ?? (r.ready ? "exams" : "checks");
  const latestLow = g.domains.latest?.filter((d) => d.score < g.domains.threshold) ?? [];
  const met = [g.projects.met, g.mocks.met, g.domains.met].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-4">
      <PageRail>
        <RailCard
          label={t("pages.readiness.railHowLabel")}
          status={t("pages.readiness.railHowStatus")}
          action={
            <Link href="/projects" className={linkAction}>
              {t("pages.readiness.railHowLink")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        >
          {t("pages.readiness.railHowBody")}
        </RailCard>
        <RailCard
          label={t("pages.readiness.railAfterLabel")}
          action={
            <Link href="/achievements/certificates" className={linkAction}>
              {t("pages.readiness.railAfterLink")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        >
          <ul className="flex flex-col gap-1.5">
            {(["s1", "s2", "s3"] as const).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <Circle className="h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden /> {t(`pages.readiness.railAfter.${k}`)}
              </li>
            ))}
          </ul>
        </RailCard>
      </PageRail>

      <PageHero
        eyebrow={`${t("pages.readiness.label")} · ${r.exam_name}`}
        lead={t("pages.readiness.lead")}
        accent={t("pages.readiness.accent")}
        lede={t("pages.readiness.lede")}
        actions={
          <>
            <Link href={`/exams/${r.mock_blueprint_id}`} className={buttonClasses("primary")}>
              {t("readiness.takeMock")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            {r.ready ? (
              <Chip tone="success" icon={<CheckCircle2 className="h-3 w-3" aria-hidden />}>
                {t("readiness.readyToBook")}
              </Chip>
            ) : (
              <Chip icon={<Circle className="h-3 w-3" aria-hidden />}>{t("readiness.notYet", { n: met })}</Chip>
            )}
          </>
        }
        aside={
          <>
            <Kobi pose="focused" size={88} decorative className="hidden sm:block" />
            <HeroStat
              label={r.ready ? t("pages.readiness.gateOpen") : t("pages.readiness.gateLocked")}
              value={Math.round((met / 3) * 100)}
              unit="%"
              note={t("pages.readiness.gateNote", { met, total: 3 })}
              tone={r.ready ? "wash" : "plain"}
            />
          </>
        }
      />

      <Tabs
        label={t("readiness.sections")}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "checks", label: t("readiness.tabChecks") },
          { value: "practice", label: t("readiness.tabPractice") },
          { value: "exams", label: t("readiness.tabExams") },
        ]}
      />

      {tab === "checks" && (
      <div role="tabpanel" id="panel-checks" aria-labelledby="tab-checks" className="grid items-start gap-4 lg:grid-cols-[2fr_3fr]">
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-h2">{t("readiness.gateTitle")}</h2>
          <ul className="flex flex-col gap-2">
            <Gate met={g.projects.met} title={t("readiness.gateProjects")} detail={t("readiness.gateProjectsDetail", { a: g.projects.approved, n: g.projects.total })} />
            <Gate
              met={g.mocks.met}
              title={t("readiness.gateMocks", { score: g.mocks.min_score, days: g.mocks.min_gap_days })}
              detail={
                g.mocks.qualifying.length
                  ? t("readiness.gateMocksDetail", { list: g.mocks.qualifying.map((m) => `${m.score}% (${formatDate(m.date, { day: "numeric", month: "short" })})`).join(", ") })
                  : t("readiness.gateMocksNone")
              }
            />
            <Gate
              met={g.domains.met}
              title={t("readiness.gateDomains", { n: g.domains.threshold })}
              detail={!g.domains.latest ? t("readiness.gateDomainsNone") : latestLow.length ? t("readiness.gateDomainsLow", { list: latestLow.map((d) => `${d.name} ${d.score}%`).join(", ") }) : t("readiness.gateDomainsOk")}
            />
          </ul>
        </Card>

        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-h2">{t("readiness.masteryTitle")}</h2>
          <p className="text-caption text-fg-muted">{t("readiness.masteryHint")}</p>
          <DomainScoreBars scores={r.mastery} threshold={75} />
        </Card>
      </div>
      )}

      {tab === "practice" && (
      <div role="tabpanel" id="panel-practice" aria-labelledby="tab-practice" className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-h2">{t("readiness.practiseTitle")}</h2>
          {r.practise_next.length === 0 ? (
            <p className="text-small text-fg-muted">{t("readiness.practiseNone")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {r.practise_next.map((p) => (
                <li key={p.unit_id + p.objective}>
                  <Link href={`/units/${p.unit_id}`} className="flex min-h-touch items-center gap-3 rounded-input border border-ink bg-surface-base px-3 py-2 hover:bg-surface-sunken">
                    <BookOpen className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-small font-semibold">{p.unit_title}</span>
                      <span className="block text-caption text-fg-muted">
                        {p.objective} · {p.description}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-h2">{t("readiness.historyTitle")}</h2>
          {r.mock_history.length ? <MockHistoryChart history={r.mock_history} target={g.mocks.min_score} /> : <p className="text-small text-fg-muted">{t("readiness.historyNone")}</p>}
        </Card>
      </div>
      )}

      {tab === "exams" && (
      <div role="tabpanel" id="panel-exams" aria-labelledby="tab-exams" className="flex flex-col gap-4">
      {r.ready && (
        <Card className="flex flex-col gap-3 border-l-4 border-l-status-success p-5">
          <h2 className="text-h2">{t("readiness.bookTitle")}</h2>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-small">
            {(["voucher", "schedule", "prepare", "report"] as const).map((k) => (
              <li key={k}>{t(`readiness.book.${k}`)}</li>
            ))}
          </ol>
          <p className="text-small">{t("readiness.vouchers")}</p>
        </Card>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-h2">
            <GraduationCap className="h-5 w-5 text-brand-primary" aria-hidden /> {t("readiness.certTitle")}
          </h2>
          <p className="text-small">{t("readiness.certBody")}</p>
          <Link href={`/exams/${r.certification_blueprint_id}`} className={buttonClasses("secondary", "md", "self-start")}>
            {t("readiness.certOpen")}
          </Link>
        </Card>
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-h2">{t("readiness.officialTitle")}</h2>
          <p className="text-small text-fg-muted">{t("readiness.officialBody")}</p>
          <OfficialResult r={r} />
        </Card>
      </div>
      </div>
      )}
    </div>
  );
}
