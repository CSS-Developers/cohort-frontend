"use client";
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Clock, Download, FileText, Play, RotateCcw, Square, TerminalSquare } from "lucide-react";
import { Button, buttonClasses, Dialog, Kobi, MonoLabel, Tabs, cn, useT } from "@cohort/ui";
import type { LabCheck, UnitDetail } from "@cohort/api-client";
import { api, errorMessage, qk } from "@/lib/api";
import { Blocks } from "@/components/learning/blocks";
import { LabTerminal } from "./terminal";
import { stagger } from "@/components/motion";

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
        // Check output in the console style, the same as code runs and lesson checks.
        <div className="console-in flex flex-col gap-2 rounded-card bg-console p-4 font-mono text-small text-console-fg" role="status">
          <p className="text-console-muted">
            <span className="text-console-accent">$</span> cohort lab check
          </p>
          <ul className="flex flex-col gap-1.5">
            {check.checks.map((c, i) => (
              <li key={c.name} className="print-line flex items-start gap-3" style={stagger(i)}>
                <span className={cn("w-10 shrink-0 font-semibold", c.passed ? "text-console-pass" : "text-console-fail")}>{c.passed ? "PASS" : "FAIL"}</span>
                <span className="min-w-0">
                  <span className="sr-only">{c.passed ? "Passed: " : "Not yet: "}</span>
                  <span className="text-console-fg">{c.name}</span>
                  <span className="block font-sans text-caption text-console-muted">{c.message}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className={cn("print-line mt-1 font-semibold", check.passed ? "text-console-pass" : "text-console-fg")} style={stagger(check.checks.length)}>
            {check.passed ? t("lab.passed") : t("lab.failed")}
          </p>
          {check.passed && unit.next_unit_id && (
            <Link href={`/units/${unit.next_unit_id}`} className={buttonClasses("primary", "md", "mt-1 self-start font-sans")}>
              {t("common.next")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      )}
    </div>
  );

  /* ---------- before start ---------- */
  if (!sessionId) {
    return (
      // Wide screens: the instructions at reading width, and a sticky launch card styled like the lab terminal.
      <div className="mx-auto grid w-full max-w-[1480px] gap-8 overflow-y-auto px-4 py-6 sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12 xl:grid-cols-[minmax(0,880px)_minmax(420px,520px)] xl:justify-center xl:gap-16 lg:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <div>
            <MonoLabel tone="brand">{t(`lab.${lab.kind === "notebook" ? "notebook" : "terminal"}`)}</MonoLabel>
            <h1 className="mt-2 text-[clamp(1.75rem,4vw,2.75rem)] font-bold leading-[1.1]">{unit.title}</h1>
          </div>
          {ended && (
            <p role="status" className="rounded-input bg-surface-sunken p-3 text-small">
              {ended === "expired" ? t("lab.expired") : t("lab.ended")}
            </p>
          )}
          <Blocks blocks={lab.instructions} />
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="relative overflow-hidden rounded-card bg-console text-console-fg shadow-card">
            <div className="flex items-center gap-2 bg-white/[0.04] px-4 py-2.5 font-mono text-caption text-console-muted">
              <span aria-hidden className="flex gap-1.5">
                <span className="h-2 w-2 rounded-full bg-console-fail/70" />
                <span className="h-2 w-2 rounded-full bg-console-accent/70" />
                <span className="h-2 w-2 rounded-full bg-console-pass/70" />
              </span>
              <span className="truncate">cohort-lab / {unit.id}</span>
            </div>
            <div className="flex flex-col gap-1.5 px-4 pb-6 pr-28 pt-4 font-mono text-small">
              <p className="print-line text-console-muted" style={{ "--i": 0 } as React.CSSProperties}>
                <span className="text-console-accent">$</span> cohort lab start
              </p>
              <p className="print-line flex items-center gap-2" style={{ "--i": 1 } as React.CSSProperties}>
                <Clock className="h-3.5 w-3.5 text-console-accent" aria-hidden /> {t("lab.timeLimit", { n: lab.time_limit_minutes })}
              </p>
              <p className="print-line flex items-center gap-2" style={{ "--i": 2 } as React.CSSProperties}>
                <Download className="h-3.5 w-3.5 text-console-accent" aria-hidden /> {t("lab.dataEstimate", { mb: lab.estimated_data_mb })}
              </p>
              {lab.scheduled && (
                <p className="print-line flex items-center gap-2 text-console-muted" style={{ "--i": 3 } as React.CSSProperties}>
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden /> {t("lab.scheduled", { at: new Date(lab.scheduled.next_session_at).toLocaleString() })}
                </p>
              )}
              <p className="print-line text-console-pass" style={{ "--i": 4 } as React.CSSProperties}>
                ✓ ready<span aria-hidden className="caret-blink ml-1 inline-block h-4 w-2 translate-y-0.5 bg-console-pass" />
              </p>
            </div>
            <span aria-hidden className="pointer-events-none absolute -bottom-1 right-3">
              <Kobi pose={ended === "expired" ? "resting" : "coding"} size={96} decorative />
            </span>
          </div>
          {start.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(start.error)}</p>}
          <Button size="lg" className="w-full" icon={<Play className="h-5 w-5" aria-hidden />} loading={start.isPending} onClick={() => start.mutate()} disabled={!!lab.scheduled}>
            {t("lab.start")}
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- environment ---------- */
  const env = !session.data || session.data.status !== "running" ? (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 bg-console p-6 text-center font-mono text-console-fg">
      <span aria-hidden className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-2 w-2 animate-pulse rounded-pill bg-console-accent" style={{ animationDelay: `${i * 180}ms` }} />
        ))}
      </span>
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
    <div className="flex flex-wrap items-center gap-2 bg-surface-raised px-3 py-2">
      <span className={cn("inline-flex items-center gap-1.5 rounded-input bg-surface-sunken px-2.5 py-1 font-mono text-small font-semibold", left !== null && left <= 600 ? "text-status-warning" : "text-fg")} aria-live="off">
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
        <section className="min-h-0 overflow-y-auto" aria-label={t("workspace.task")}>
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
