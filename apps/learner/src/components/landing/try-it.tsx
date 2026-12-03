"use client";
/*
 * The landing hero's live question: visitors answer a real lesson check before signing up.
 * Picking an answer runs `cohort check` in the console, awards +10 XP on a right answer and Kobi
 * reacts. Works with the keyboard (radio group) and announces the result.
 */
import * as React from "react";
import { Flame, Zap } from "lucide-react";
import { cn, Kobi } from "@cohort/ui";

type Copy = {
  module: string;
  question: string;
  options: [string, string, string];
  right: string;
  wrong: string;
  pass: string;
  fail: string;
  again: string;
  label: string;
};

const ANSWER = 1;

export function TryIt({ copy }: { copy: Copy }) {
  const [pick, setPick] = React.useState<number | null>(null);
  const [run, setRun] = React.useState(0);
  const ok = pick === ANSWER;
  const choose = (i: number) => {
    setPick(i);
    setRun((r) => r + 1);
  };
  return (
    <div className="relative mx-auto w-full max-w-[400px]">
      <div className="rounded-[32px] bg-surface-raised p-5 shadow-overlay">
        <div className="flex items-center gap-2" aria-hidden>
          <span className="h-1.5 flex-1 overflow-hidden rounded-pill bg-fg/[0.08]">
            <span className={cn("block h-full rounded-pill bg-brand-primary transition-[width] duration-700", pick === null ? "w-2/3" : "w-full")} />
          </span>
          <span className="flex items-center gap-0.5 font-mono text-small font-semibold text-flame-ink">
            <Flame className="h-4 w-4 fill-flame text-flame" /> {ok ? 13 : 12}
          </span>
        </div>
        <p className="mt-5 font-mono text-caption font-semibold uppercase tracking-[0.08em] text-brand-primary">{copy.module}</p>
        <p id="try-q" className="mt-1 font-display text-[1.2rem] font-bold leading-snug text-fg">{copy.question}</p>
        <div className="mt-3 rounded-tile bg-console px-3 py-2.5 font-mono text-[13px] leading-5 text-console-fg">
          <span className="text-console-accent">print</span>(&quot;Hi&quot; * 3)
        </div>
        <div role="radiogroup" aria-labelledby="try-q" className="mt-3 flex flex-col gap-1.5">
          {copy.options.map((o, i) => {
            const chosen = pick === i;
            return (
              <label
                key={o}
                className={cn(
                  "flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-tile px-3 py-2 text-small transition-[background-color,transform] duration-150 active:scale-[0.98]",
                  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-primary",
                  chosen ? (ok ? "bg-status-success text-white" : "bg-status-danger text-white") : "bg-fg/[0.06] hover:bg-brand-primary/10",
                )}
              >
                <input type="radio" name="try" className="sr-only" checked={chosen} onChange={() => choose(i)} />
                <span className={cn("flex h-6 w-6 items-center justify-center rounded-md font-mono text-caption font-semibold", chosen ? "bg-white/20" : "bg-surface-raised text-fg-muted")}>
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="font-mono text-[13px] font-semibold">{o}</span>
              </label>
            );
          })}
        </div>
        <div className="mt-3 min-h-[86px] rounded-tile bg-console px-3 py-2.5 font-mono text-[12px] leading-5" aria-live="polite">
          <p className="text-console-muted">
            <span className="text-console-accent">$</span> cohort check
            {pick === null && <span className="caret-blink ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-console-fg" aria-hidden />}
          </p>
          {pick === null ? (
            <p className="text-console-muted">{copy.label}</p>
          ) : (
            <React.Fragment key={run}>
              <p className={cn("print-line", ok ? "text-console-pass" : "text-console-fail")} style={{ "--i": 0 } as React.CSSProperties}>
                {ok ? "✓" : "✗"} Q1 {ok ? copy.pass : copy.fail}
              </p>
              <p className={cn("print-line font-semibold", ok ? "text-console-pass" : "text-console-fg")} style={{ "--i": 1 } as React.CSSProperties}>
                {ok ? copy.right : copy.wrong}
              </p>
              {!ok && (
                <p className="print-line text-console-muted" style={{ "--i": 2 } as React.CSSProperties}>
                  # {copy.again}
                </p>
              )}
            </React.Fragment>
          )}
        </div>
      </div>
      {ok && (
        <span key={run} className="pop-scale absolute -right-3 top-14 flex items-center gap-1 rounded-input bg-brand-secondary px-3 py-1.5 font-mono text-small font-semibold text-brand-on-secondary shadow-overlay" aria-hidden>
          <Zap className="h-4 w-4" /> +10 XP
        </span>
      )}
      <span aria-hidden className="pointer-events-none absolute -bottom-12 -left-28 hidden sm:block">
        <Kobi key={pick === null ? "w" : ok ? "y" : "n"} pose={pick === null ? "thinking" : ok ? "well-done" : "concerned"} size={140} decorative className="pop-scale" />
      </span>
    </div>
  );
}
