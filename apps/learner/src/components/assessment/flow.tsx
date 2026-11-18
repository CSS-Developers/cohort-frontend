"use client";
/*
 * Quiz, mock exam and certification exam flows on the one exam engine (§4).
 * - Quiz: intro, then questions in the page (all on one page on desktop, one per screen on phones).
 * - Mock and certification: lobby, then a full-screen exam room, then results (§19.1).
 * - Certification: the lobby's checks must pass before starting, proctoring runs in the room,
 *   and Kobi never appears (§4.5, §20.3).
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, Circle, Clock, Expand, FileCheck2, ListChecks, Play, ShieldAlert, Target } from "lucide-react";
import type { AttemptResult, ExamInfo } from "@cohort/api-client";
import { Button, Card, Chip, ErrorState, Field, Input, Kobi, Skeleton, cn, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { AttemptRunner } from "./runner";
import { ResultView } from "./results";
import { hasProctorStream, setProctorStream, stopProctorStream, useProctoring } from "./proctor";

function useIsDesktop() {
  const [desktop, setDesktop] = React.useState(true);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return desktop;
}

function Facts({ exam }: { exam: ExamInfo }) {
  const t = useT();
  const facts = [
    { icon: ListChecks, text: t("exam.facts.questions", { n: exam.question_count }) },
    { icon: Clock, text: exam.time_limit_minutes ? t("exam.facts.time", { n: exam.time_limit_minutes }) : t("exam.facts.untimed") },
    { icon: Target, text: t("exam.facts.passMark", { n: exam.pass_mark }) },
    {
      icon: FileCheck2,
      text: exam.attempts_allowed ? t("exam.facts.attempts", { used: exam.attempts_used, max: exam.attempts_allowed }) : t("exam.facts.unlimited"),
    },
  ];
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {facts.map((f) => (
        <li key={f.text} className="flex items-center gap-2 rounded-input border border-ink bg-surface-base px-3 py-2 text-small font-semibold">
          <f.icon className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden /> {f.text}
        </li>
      ))}
    </ul>
  );
}

/* ---------- quiz (§3.1 unit type) ---------- */

export function QuizFlow({ blueprintId, next }: { blueprintId: string; next?: { href: string; label: string } }) {
  const t = useT();
  const qc = useQueryClient();
  const desktop = useIsDesktop();
  const exam = useQuery({ queryKey: qk.exam(blueprintId), queryFn: () => api.exam(blueprintId) });
  const [attemptId, setAttemptId] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<AttemptResult | null>(null);
  const start = useMutation({ mutationFn: () => api.startAttempt(blueprintId), onSuccess: (s) => setAttemptId(s.attempt_id) });
  const onDone = React.useCallback(
    (r: AttemptResult) => {
      setResult(r);
      setAttemptId(null);
      void qc.invalidateQueries();
    },
    [qc],
  );

  if (exam.isError) return <ErrorState message={errorMessage(exam.error)} onRetry={() => exam.refetch()} />;
  if (!exam.data) return <Skeleton className="h-64 w-full" />;
  const e = exam.data;

  return (
    <div className="mx-auto flex w-full max-w-reading flex-col gap-4 px-4 py-6">
      {result ? (
        <ResultView result={result} onRetake={() => setResult(null)} next={result.passed ? next : undefined} />
      ) : attemptId ? (
        <AttemptRunner exam={e} attemptId={attemptId} layout={desktop ? "all" : "one"} onDone={onDone} />
      ) : (
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-3">
            <Kobi pose="hint" size={64} decorative />
            <div>
              <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("unitType.quiz")}</p>
              <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{e.title}</h1>
            </div>
          </div>
          <Facts exam={e} />
          <p className="text-small">{t("exam.quizIntro")}</p>
          {start.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(start.error)}</p>}
          <Button size="lg" className="self-start" icon={<Play className="h-5 w-5" aria-hidden />} loading={start.isPending} onClick={() => start.mutate()}>
            {e.in_progress_attempt_id ? t("exam.resume") : t("exam.startQuiz")}
          </Button>
        </Card>
      )}
    </div>
  );
}

/* ---------- mock and certification exams ---------- */

type Check = "id" | "camera" | "fullscreen" | "rules";

function CheckRow({ done, title, children }: { done: boolean; title: string; children?: React.ReactNode }) {
  const t = useT();
  return (
    <li className={cn("flex flex-col gap-2 rounded-card border border-ink p-3", done ? "bg-status-success/10" : "bg-surface-base")}>
      <p className="flex items-center gap-2 text-small font-semibold">
        {done ? <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden /> : <Circle className="h-4 w-4 text-fg-muted" aria-hidden />}
        {title}
        <span className="sr-only">{done ? t("exam.checkDone") : t("exam.checkTodo")}</span>
      </p>
      {!done && children}
    </li>
  );
}

function ProctorChecks({ exam, done, setDone }: { exam: ExamInfo; done: Record<Check, boolean>; setDone: (c: Check, v: boolean) => void }) {
  const t = useT();
  const qc = useQueryClient();
  const idCheck = useQuery({
    queryKey: ["id-check", exam.id],
    queryFn: () => api.idCheck(exam.id),
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 2000 : false),
  });
  const [idPhoto, setIdPhoto] = React.useState<File | null>(null);
  const [selfie, setSelfie] = React.useState<File | null>(null);
  const upload = useMutation({
    // Real API: multipart upload to private storage, deleted after verification (§15.4).
    mutationFn: () => api.submitIdCheck(exam.id, { id_photo: idPhoto?.name ?? "", selfie: selfie?.name ?? "" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["id-check", exam.id] }),
  });
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [camError, setCamError] = React.useState<string | null>(null);
  const [fsError, setFsError] = React.useState<string | null>(null);

  const idStatus = idCheck.data?.status ?? "none";
  React.useEffect(() => setDone("id", idStatus === "approved"), [idStatus, setDone]);

  const testCamera = async () => {
    setCamError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
      setProctorStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => {});
      }
      setDone("camera", true);
    } catch {
      setCamError(t("exam.lobby.cameraError"));
    }
  };
  const testFullscreen = async () => {
    setFsError(null);
    if (!document.fullscreenEnabled) {
      setFsError(t("exam.lobby.fullscreenUnsupported"));
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
      await document.exitFullscreen();
      setDone("fullscreen", true);
    } catch {
      setFsError(t("exam.lobby.fullscreenError"));
    }
  };

  return (
    <ol className="flex flex-col gap-2">
      <CheckRow done={done.id} title={idStatus === "pending" ? t("exam.lobby.idPending") : t("exam.lobby.idTitle")}>
        {idStatus !== "pending" && (
          <div className="flex flex-col gap-2">
            <p className="text-small">{t("exam.lobby.idBody")}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field id="id-photo" label={t("exam.lobby.idPhoto")}>
                {(p) => <Input {...p} type="file" accept="image/*" capture="environment" className="py-2" onChange={(e) => setIdPhoto(e.target.files?.[0] ?? null)} />}
              </Field>
              <Field id="selfie" label={t("exam.lobby.selfie")}>
                {(p) => <Input {...p} type="file" accept="image/*" capture="user" className="py-2" onChange={(e) => setSelfie(e.target.files?.[0] ?? null)} />}
              </Field>
            </div>
            {upload.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(upload.error)}</p>}
            <Button variant="secondary" className="self-start" disabled={!idPhoto || !selfie} loading={upload.isPending} onClick={() => upload.mutate()}>
              {t("exam.lobby.sendId")}
            </Button>
          </div>
        )}
      </CheckRow>
      <CheckRow done={done.camera} title={t("exam.lobby.cameraTitle")}>
        <p className="text-small">{t("exam.lobby.cameraBody")}</p>
        {camError && <p role="alert" className="text-small text-status-danger">{camError}</p>}
        <Button variant="secondary" className="self-start" icon={<Camera className="h-4 w-4" aria-hidden />} onClick={() => void testCamera()}>
          {t("exam.lobby.testCamera")}
        </Button>
      </CheckRow>
      {done.camera && (
        <li className="self-start overflow-hidden rounded-card border border-ink">
          <video ref={videoRef} muted playsInline className="h-[120px] w-[160px] bg-surface-sunken object-cover" aria-label={t("exam.lobby.preview")} />
        </li>
      )}
      <CheckRow done={done.fullscreen} title={t("exam.lobby.fullscreenTitle")}>
        <p className="text-small">{t("exam.lobby.fullscreenBody")}</p>
        {fsError && <p role="alert" className="text-small text-status-danger">{fsError}</p>}
        <Button variant="secondary" className="self-start" icon={<Expand className="h-4 w-4" aria-hidden />} onClick={() => void testFullscreen()}>
          {t("exam.lobby.testFullscreen")}
        </Button>
      </CheckRow>
    </ol>
  );
}

function ExamRoom({ exam, attemptId, onDone }: { exam: ExamInfo; attemptId: string; onDone: (r: AttemptResult) => void }) {
  const t = useT();
  const { flags, fullscreen, enterFullscreen } = useProctoring(attemptId, exam.proctored);
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-surface-base" role="region" aria-label={exam.title}>
      <div className="sticky top-0 z-10 border-b border-ink bg-surface-raised">
        <div className="mx-auto flex max-w-content items-center gap-3 px-4 py-2">
          <p className="min-w-0 flex-1 truncate text-small font-semibold">{exam.title}</p>
          {exam.proctored && (
            <Chip tone={flags > 3 ? "warning" : "neutral"} icon={<ShieldAlert className="h-3 w-3" aria-hidden />}>
              {t("exam.proctored")}
            </Chip>
          )}
        </div>
      </div>
      <div className="mx-auto max-w-content px-4 py-4">
        <AttemptRunner exam={exam} attemptId={attemptId} layout="one" onDone={onDone} />
      </div>
      {exam.proctored && !fullscreen && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="fs-h" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <Card className="flex max-w-sm flex-col gap-3 p-5">
            <h2 id="fs-h" className="text-h2">
              {t("exam.fullscreenLeftTitle")}
            </h2>
            <p className="text-small">{t("exam.fullscreenLeftBody")}</p>
            <Button onClick={enterFullscreen} icon={<Expand className="h-4 w-4" aria-hidden />}>
              {t("exam.returnFullscreen")}
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}

export function ExamFlow({ blueprintId, next }: { blueprintId: string; next?: { href: string; label: string } }) {
  const t = useT();
  const qc = useQueryClient();
  const exam = useQuery({ queryKey: qk.exam(blueprintId), queryFn: () => api.exam(blueprintId) });
  const [attemptId, setAttemptId] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<AttemptResult | null>(null);
  const [agree, setAgree] = React.useState(false);
  const [checks, setChecks] = React.useState<Record<Check, boolean>>({ id: false, camera: false, fullscreen: false, rules: false });
  const setCheck = React.useCallback((c: Check, v: boolean) => setChecks((x) => (x[c] === v ? x : { ...x, [c]: v })), []);

  const start = useMutation({
    mutationFn: async () => {
      // Full screen needs the click's user gesture, so request it before the network call.
      await document.documentElement.requestFullscreen?.().catch(() => {});
      return api.startAttempt(blueprintId);
    },
    onSuccess: (s) => setAttemptId(s.attempt_id),
  });
  const onDone = React.useCallback(
    (r: AttemptResult) => {
      setResult(r);
      setAttemptId(null);
      stopProctorStream();
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      void qc.invalidateQueries();
    },
    [qc],
  );
  React.useEffect(() => () => stopProctorStream(), []);

  if (exam.isError) return <ErrorState message={errorMessage(exam.error)} onRetry={() => exam.refetch()} />;
  if (!exam.data) return <Skeleton className="m-4 h-64" />;
  const e = exam.data;
  const cert = e.proctored;

  if (attemptId) return <ExamRoom exam={e} attemptId={attemptId} onDone={onDone} />;
  if (result)
    return (
      <div className="mx-auto w-full max-w-reading px-4 py-6">
        <ResultView result={result} onRetake={!cert ? () => setResult(null) : undefined} next={next} />
      </div>
    );

  const blocked = (e.attempts_allowed !== null && e.attempts_used >= e.attempts_allowed && !e.in_progress_attempt_id) || !!e.next_attempt_at || !e.open_now;
  const ready = agree && !blocked && (!cert || (checks.id && checks.camera && checks.fullscreen && hasProctorStream()));

  return (
    <div className="mx-auto flex w-full max-w-reading flex-col gap-4 px-4 py-6">
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          {/* Kobi helps with mock exams, never with certification exams (§20.2, §20.3). */}
          {!cert && <Kobi pose="focused" size={64} decorative />}
          <div>
            <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{cert ? t("exam.certLabel") : e.kind === "quiz" ? t("unitType.quiz") : t("unitType.mock_exam")}</p>
            <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{e.title}</h1>
            <p className="text-small text-fg-muted">{t("exam.alignedTo", { code: e.exam_code })}</p>
          </div>
        </div>
        <Facts exam={e} />
        {cert && e.windows.length > 0 && (
          <p className="text-small">
            {t("exam.windows", { list: e.windows.map((w) => `${formatDate(w.starts_at, { weekday: "short", day: "numeric", month: "short" })} ${new Date(w.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}–${new Date(w.ends_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`).join(", ") })}
          </p>
        )}
        {e.next_attempt_at && <p role="status" className="text-small font-semibold">{t("exam.cooldown", { date: formatDate(e.next_attempt_at, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) })}</p>}
        {!e.open_now && <p role="status" className="text-small font-semibold">{t("exam.windowClosed")}</p>}
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-h2">{t("exam.rulesTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-small">
          {/* Untimed quizzes skip the timer rule, so the lobby never says "You have 0 minutes". */}
          {(cert ? ["save", "timer", "resume", "proctorId", "proctorCam", "proctorScreen", "proctorFlags", "noHelp"] : ["save", "timer", "resume", "review"])
            .filter((k) => k !== "timer" || !!e.time_limit_minutes)
            .map((k) => (
            <li key={k}>{t(`exam.rules.${k}`, { n: e.time_limit_minutes ?? 0 })}</li>
          ))}
        </ul>
      </Card>

      {cert && (
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="text-h2">{t("exam.lobby.checksTitle")}</h2>
          <ProctorChecks exam={e} done={checks} setDone={setCheck} />
        </Card>
      )}

      <Card className="flex flex-col gap-3 p-5">
        <label className="flex min-h-touch items-start gap-3 text-small font-semibold">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={agree} onChange={(ev) => setAgree(ev.target.checked)} />
          {cert ? t("exam.agreeCert") : t("exam.agree")}
        </label>
        {start.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(start.error)}</p>}
        <Button size="lg" className="self-start" icon={<Play className="h-5 w-5" aria-hidden />} disabled={!ready} loading={start.isPending} onClick={() => start.mutate()}>
          {e.in_progress_attempt_id ? t("exam.resume") : t("exam.start")}
        </Button>
        {cert && !ready && !blocked && <p className="text-caption text-fg-muted">{t("exam.lobby.notReady")}</p>}
      </Card>
    </div>
  );
}
