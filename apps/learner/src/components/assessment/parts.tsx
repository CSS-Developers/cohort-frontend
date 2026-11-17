"use client";
/* Assessment building blocks (§18.4): question navigator, exam timer, domain score bars. */
import * as React from "react";
import { AlertTriangle, Check, Clock, Flag } from "lucide-react";
import type { DomainScore } from "@cohort/api-client";
import { cn, useT } from "@cohort/ui";

/** Answered, flagged and unanswered: shown with icons as well as colour (§18.1). */
export function QuestionNavigator({ total, current, answered, flagged, onGo }: { total: number; current: number; answered: number[]; flagged: number[]; onGo: (n: number) => void }) {
  const t = useT();
  return (
    <nav aria-label={t("exam.navigator")} className="flex flex-col gap-3">
      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
          const a = answered.includes(n);
          const f = flagged.includes(n);
          const state = [a ? t("exam.answered") : t("exam.unanswered"), f ? t("exam.flagged") : null].filter(Boolean).join(", ");
          return (
            <li key={n}>
              <button
                type="button"
                onClick={() => onGo(n)}
                aria-current={n === current ? "step" : undefined}
                aria-label={t("exam.goTo", { n, state })}
                className={cn(
                  "relative flex h-11 w-full items-center justify-center rounded-input border-2 text-small font-semibold",
                  n === current ? "border-ink bg-brand-primary text-brand-on" : a ? "border-ink bg-surface-sunken" : "border-dashed border-ink/60 bg-surface-raised",
                )}
              >
                {n}
                {a && n !== current && <Check className="absolute bottom-0.5 right-0.5 h-3 w-3 text-status-success" aria-hidden />}
                {f && <Flag className="absolute left-0.5 top-0.5 h-3 w-3 text-status-warning" aria-hidden />}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-fg-muted">
        <span className="inline-flex items-center gap-1">
          <Check className="h-3 w-3 text-status-success" aria-hidden /> {t("exam.answered")} {answered.length}
        </span>
        <span className="inline-flex items-center gap-1">
          <Flag className="h-3 w-3 text-status-warning" aria-hidden /> {t("exam.flagged")} {flagged.length}
        </span>
        <span>
          {t("exam.unanswered")} {total - answered.length}
        </span>
      </p>
    </nav>
  );
}

/**
 * Countdown from the server's deadline (§4.4: the server is the source of truth).
 * The offset between server and device clocks is applied, so a wrong phone clock doesn't matter.
 */
export function ExamTimer({ deadline, serverNow, onExpire }: { deadline: string; serverNow: string; onExpire: () => void }) {
  const t = useT();
  const offset = React.useMemo(() => Date.parse(serverNow) - Date.now(), [serverNow]);
  const [left, setLeft] = React.useState(() => Math.max(0, Date.parse(deadline) - (Date.now() + offset)));
  const [warning, setWarning] = React.useState<string | null>(null);
  const fired = React.useRef({ ten: false, two: false, end: false });
  const expire = React.useRef(onExpire);
  expire.current = onExpire;

  React.useEffect(() => {
    const id = setInterval(() => {
      const ms = Math.max(0, Date.parse(deadline) - (Date.now() + offset));
      setLeft(ms);
      if (ms <= 10 * 60_000 && ms > 2 * 60_000 && !fired.current.ten) {
        fired.current.ten = true;
        setWarning(t("exam.warn10"));
      }
      if (ms <= 2 * 60_000 && ms > 0 && !fired.current.two) {
        fired.current.two = true;
        setWarning(t("exam.warn2"));
      }
      if (ms === 0 && !fired.current.end) {
        fired.current.end = true;
        expire.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [deadline, offset, t]);

  const s = Math.ceil(left / 1000);
  const label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const low = left <= 10 * 60_000;
  return (
    <div className="flex flex-col items-end gap-1">
      <span
        className={cn("inline-flex items-center gap-1 rounded-input border-2 border-ink px-2 py-0.5 font-mono text-body font-semibold", low ? "bg-status-warning/20" : "bg-surface-raised")}
        role="timer"
        aria-label={t("exam.timeLeft", { time: label })}
      >
        <Clock className="h-4 w-4" aria-hidden /> {label}
      </span>
      {/* Announced once at 10 and 2 minutes, not every second. */}
      <span role="alert" className={warning ? "flex items-center gap-1 text-caption font-semibold" : "sr-only"}>
        {warning && <AlertTriangle className="h-3 w-3 text-status-warning" aria-hidden />}
        {warning}
      </span>
    </div>
  );
}

/** Domain scores as labelled bars, with the threshold marked. The numbers are text, so the chart needs no separate table. */
export function DomainScoreBars({ scores, threshold }: { scores: Array<DomainScore & { seen?: number }>; threshold?: number }) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-3">
      {scores.map((d) => {
        const below = threshold !== undefined && d.score < threshold;
        return (
          <li key={d.code} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-small">
              <span className="font-semibold">
                {d.code}.0 {d.name}
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold">
                {/* Status colour always comes with an icon and words (§18.1). */}
                {below && <AlertTriangle className="h-3.5 w-3.5 text-status-warning" aria-hidden />}
                {d.score}%{below && <span className="sr-only"> {t("readiness.belowThreshold", { n: threshold! })}</span>}
                {d.seen !== undefined && <span className="ml-1 font-normal text-fg-muted">{t("readiness.seen", { n: d.seen })}</span>}
              </span>
            </div>
            <div className="relative h-4 overflow-hidden rounded-pill border-2 border-ink bg-surface-sunken">
              <div className={cn("h-full", below ? "bg-status-warning" : "bg-brand-primary")} style={{ width: `${Math.max(0, Math.min(100, d.score))}%` }} />
              {threshold !== undefined && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${threshold}%` }} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
