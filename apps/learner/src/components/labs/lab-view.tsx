"use client";
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Clock, Download, FileText, Play, RotateCcw, Square, TerminalSquare, XCircle } from "lucide-react";
import { Button, Card, Dialog, Kobi, SpeechBubble, Tabs, cn, useT } from "@cohort/ui";
import type { LabCheck, UnitDetail } from "@cohort/api-client";
import { api, errorMessage, qk } from "@/lib/api";
import { Blocks } from "@/components/learning/blocks";
import { LabTerminal } from "./terminal";

function useCountdown(expiresAt?: string) {
  const [left, setLeft] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!expiresAt) return;
    const end = new Date(expiresAt).getTime();
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return left;
}

export function LabView({ unit }: { unit: UnitDetail }) {
  const t = useT();
  const qc = useQueryClient();
  const lab = unit.lab!;
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [check, setCheck] = React.useState<LabCheck | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [ended, setEnded] = React.useState<null | "ended" | "expired">(null);
  const [tab, setTab] = React.useState<"task" | "env">("task");
  const [warned, setWarned] = React.useState(false);

  const start = useMutation({
    mutationFn: () => api.startLab(unit.id),
    onSuccess: (s) => {
      setEnded(null);
      setCheck(null);
      setSessionId(s.id);
      setTab("env");
    },
  });

  const session = useQuery({
    queryKey: ["lab-session", sessionId],
    queryFn: () => api.getLabSession(sessionId!),
    enabled: !!sessionId && !ended,
    refetchInterval: (q) => (q.state.data?.status === "running" ? 30_000 : 1500),
    retry: false,
  });
  React.useEffect(() => {
    if (session.isError) {
      setEnded("ended");
      setSessionId(null);
    }
  }, [session.isError]);

  const left = useCountdown(session.data?.status === "running" ? session.data.expires_at : undefined);
  React.useEffect(() => {
    if (left === null) return;
    if (left <= 600 && !warned) setWarned(true);
    if (left === 0 && sessionId) {
      void api.endLab(sessionId).catch(() => {});
      setSessionId(null);
      setEnded("expired");
    }
  }, [left, warned, sessionId]);

  const doCheck = useMutation({
    mutationFn: () => api.checkLab(sessionId!),
    onSuccess: (r) => {
      setCheck(r);
      if (r.passed) {
        void qc.invalidateQueries({ queryKey: qk.me });
        void qc.invalidateQueries({ queryKey: ["outline"] });
      }
    },
  });

  async function endLab(reason: "ended" | null) {
    if (sessionId) await api.endLab(sessionId).catch(() => {});
    setSessionId(null);
    setEnded(reason);
  }

  const running = session.data?.status === "running";
  const mm = left !== null ? String(Math.floor(left / 60)).padStart(2, "0") : "--";
  const ss = left !== null ? String(left % 60).padStart(2, "0") : "--";

  const instructions = (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-h2">{unit.title}</h1>
      <Blocks blocks={lab.instructions} />
      {lab.kind === "cloud" && <p className="text-small text-fg-muted">{t("lab.cloud")}</p>}
      {check && (
        <Card className={cn("flex flex-col gap-2", check.passed ? "border-status-success" : "border-status-warning")}>
          {check.passed ? (
            <SpeechBubble pose="well-done">{t("lab.passed")}</SpeechBubble>
          ) : (
            <p className="text-small font-medium">{t("lab.failed")}</p>
          )}
          <ul className="flex flex-col gap-1">
            {check.checks.map((c) => (
              <li key={c.name} className="flex items-start gap-2 text-small">
                {c.passed ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" aria-hidden /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden />}
                <span>
                  <span className="sr-only">{c.passed ? "Passed: " : "Not yet: "}</span>
                  <strong>{c.name}.</strong> {c.message}
                </span>
              </li>
            ))}
          </ul>
          {check.passed && unit.next_unit_id && (
            <Link href={`/units/${unit.next_unit_id}`} className="inline-flex min-h-touch items-center gap-1 self-start text-small font-medium text-brand-primary">
              {t("common.next")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </Card>
      )}
    </div>
  );

  /* ---------- before start ---------- */
  if (!sessionId) {
    return (
      <div className="mx-auto flex w-full max-w-reading flex-col gap-4 overflow-y-auto px-4 py-6">
        <div className="flex items-center gap-3">
          <Kobi pose={ended === "expired" ? "resting" : "hello"} size={56} decorative />
          <div>
            <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t(`lab.${lab.kind === "notebook" ? "notebook" : "terminal"}`)}</p>
            <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{unit.title}</h1>
          </div>
        </div>
        {ended && (
          <p role="status" className="rounded-input bg-surface-sunken p-3 text-small">
            {ended === "expired" ? t("lab.expired") : t("lab.ended")}
          </p>
        )}
        <Blocks blocks={lab.instructions} />
        <Card className="flex flex-col gap-2 text-small">
          <p className="flex items-center gap-2">
            <Download className="h-4 w-4 text-fg-muted" aria-hidden /> {t("lab.dataEstimate", { mb: lab.estimated_data_mb })}
          </p>
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-fg-muted" aria-hidden /> {t("lab.timeLimit", { n: lab.time_limit_minutes })}
          </p>
          {lab.scheduled && (
            <p className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-fg-muted" aria-hidden /> {t("lab.scheduled", { at: new Date(lab.scheduled.next_session_at).toLocaleString() })}
            </p>
          )}
        </Card>
        {start.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(start.error)}</p>}
        <Button size="lg" className="self-start" icon={<Play className="h-5 w-5" aria-hidden />} loading={start.isPending} onClick={() => start.mutate()} disabled={!!lab.scheduled}>
          {t("lab.start")}
        </Button>
      </div>
    );
  }

  /* ---------- environment ---------- */
  const env = !session.data || session.data.status !== "running" ? (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <Kobi pose="focused" size={56} decorative />
      <p className="text-small">
        {session.data?.status === "queued" ? t("lab.queued", { n: session.data.queue_position ?? 1 }) : t("lab.starting")}
      </p>
    </div>
  ) : lab.kind === "notebook" ? (
    <iframe
      title={t("lab.notebook")}
      src={lab.notebook_url ?? process.env.NEXT_PUBLIC_JUPYTERLITE_URL}
      className="h-full min-h-[320px] w-full flex-1 border-0 bg-white"
      sandbox="allow-scripts allow-same-origin allow-downloads"
    />
  ) : (
    <LabTerminal
      key={session.data.id}
      sessionId={session.data.id}
      url={session.data.terminal_url ?? ""}
      token={session.data.one_time_token}
      prompt={lab.kind === "sql" ? "lab=> " : "learner@lab:~$ "}
    />
  );

  const bar = (
    <div className="flex flex-wrap items-center gap-2 border-t border-ink bg-surface-raised px-3 py-2">
      <span className={cn("inline-flex items-center gap-1 font-mono text-small", left !== null && left <= 600 ? "text-status-warning" : "text-fg")} aria-live="off">
        <Clock className="h-4 w-4" aria-hidden />
        {t("lab.timeLeft", { m: mm, s: ss })}
      </span>
      <div className="ml-auto flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={() => setResetOpen(true)} disabled={!running}>
          <span className="hidden sm:inline">{t("lab.reset")}</span>
        </Button>
        <Button variant="ghost" size="sm" icon={<Square className="h-4 w-4" aria-hidden />} onClick={() => endLab("ended")}>
          <span className="hidden sm:inline">{t("lab.end")}</span>
        </Button>
        {api.capabilities.labCheck && (
          <Button icon={<CheckCircle2 className="h-4 w-4" aria-hidden />} onClick={() => doCheck.mutate()} loading={doCheck.isPending} disabled={!running}>
          {doCheck.isPending ? t("lab.checking") : t("lab.check")}
        </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="dark flex min-h-0 flex-1 flex-col bg-surface-base text-fg">
      {warned && (
        <p role="alert" className="flex items-center gap-2 bg-status-warning/15 px-4 py-2 text-small text-fg">
          <AlertTriangle className="h-4 w-4 text-status-warning" aria-hidden /> {t("lab.warn10")}
        </p>
      )}
      <div className="hidden min-h-0 flex-1 lg:grid lg:grid-cols-[2fr_3fr]">
        <section className="min-h-0 overflow-y-auto border-r border-ink" aria-label={t("workspace.task")}>
          {instructions}
        </section>
        <section className="flex min-h-0 flex-col" aria-label={t(`lab.${lab.kind === "notebook" ? "notebook" : "terminal"}`)}>
          <div className="flex min-h-0 flex-1 flex-col">{env}</div>
        </section>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:hidden">
        <Tabs
          label={unit.title}
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "task", label: t("workspace.task"), icon: <FileText className="h-4 w-4" aria-hidden /> },
            { value: "env", label: t(`lab.${lab.kind === "notebook" ? "notebook" : "terminal"}`), icon: <TerminalSquare className="h-4 w-4" aria-hidden /> },
          ]}
        />
        {tab === "task" && <div className="min-h-0 flex-1 overflow-y-auto">{instructions}</div>}
        <div className={cn("min-h-0 flex-1 flex-col", tab === "env" ? "flex" : "hidden")}>{env}</div>
      </div>
      {bar}
      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t("lab.reset")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setResetOpen(false);
                await endLab(null);
                start.mutate();
              }}
            >
              {t("lab.reset")}
            </Button>
          </>
        }
      >
        <p className="text-small">{t("lab.resetConfirm")}</p>
      </Dialog>
    </div>
  );
}
