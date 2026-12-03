"use client";
/*
 * "learn by doing": Kobi stands in the middle and asks the question in a speech bubble; the answers
 * sit around him. Right answer: the card pops green, confetti, Kobi cheers, +10 XP. Wrong answer:
 * the card shakes, Kobi looks worried and the bubble gives a hint. Then "Next question".
 * A real radio group, so it works with the keyboard and screen readers.
 */
import * as React from "react";
import { ArrowRight, Zap } from "lucide-react";
import { cn, Kobi } from "@cohort/ui";
import { Burst } from "./scene-kit";
import { ScrollRig } from "./motion";

export type QuizQ = { q: string; code?: string; options: string[]; answer: number; hint: string };

const SPOTS = [
  "md:absolute md:left-0 md:top-[44%]",
  "md:absolute md:right-0 md:top-[44%]",
  "md:absolute md:bottom-0 md:left-[calc(50%-92px)]",
];
const RIG = ["md:rig-left", "md:rig-right", "md:rig-rise"];

export function QuizScene({ questions, copy, dark }: { questions: QuizQ[]; copy: { right: string; next: string; pick: string }; dark?: boolean }) {
  const [i, setI] = React.useState(0);
  const [pick, setPick] = React.useState<number | null>(null);
  const [wrong, setWrong] = React.useState<number[]>([]);
  const [burst, setBurst] = React.useState(0);
  const q = questions[i]!;
  const right = pick === q.answer;
  const id = React.useId();

  const choose = (n: number) => {
    if (right) return;
    setPick(n);
    if (n === q.answer) setBurst((b) => b + 1);
    else setWrong((w) => (w.includes(n) ? w : [...w, n]));
  };
  const next = () => {
    setI((n) => (n + 1) % questions.length);
    setPick(null);
    setWrong([]);
  };

  const mood = right ? "well-done" : pick !== null ? "concerned" : "thinking";
  const say = right ? copy.right : pick !== null ? q.hint : q.q;

  return (
    <ScrollRig className="relative mx-auto w-full max-w-[640px] md:h-[480px]" end={0.4}>
      {/* speech bubble */}
      <div className="relative z-10 mx-auto max-w-[360px] rounded-[24px] bg-surface-base px-5 py-4 text-center">
        <p id={id} key={`${i}-${say}`} className="rise-in font-brand text-[1.15rem] font-extrabold leading-snug text-fg" aria-live="polite">
          {say}
        </p>
        {q.code && !right && <p className="mt-2 inline-block rounded-tile bg-console px-3 py-1.5 font-mono text-[13px] text-console-fg">{q.code}</p>}
        {right && (
          <p className="pop-scale mt-2 inline-flex items-center gap-1 rounded-pill bg-brand-secondary px-3 py-1 font-mono text-small font-bold text-brand-on-secondary">
            <Zap className="h-4 w-4" aria-hidden /> +10 XP
          </p>
        )}
        <span aria-hidden className="absolute -bottom-2 left-1/2 h-5 w-5 -translate-x-1/2 rotate-45 rounded-[4px] bg-surface-base" />
      </div>

      {/* Kobi */}
      <div aria-hidden className="relative z-20 mx-auto mt-4 flex w-[170px] justify-center">
        <span key={mood} className={cn("block", pick !== null && "kobi-swap")}>
          <Kobi pose={mood} size={170} decorative idle={false} />
        </span>
        <Burst id={burst} spread={190} count={22} />
      </div>

      {/* answers around him */}
      <div role="radiogroup" aria-labelledby={id} className="mt-4 flex flex-col gap-2.5 md:mt-0">
        {q.options.map((o, n) => {
          const isRight = right && n === q.answer;
          const isWrong = wrong.includes(n);
          return (
            <div key={`${i}-${o}`} className={cn("z-10", SPOTS[n], RIG[n])}>
            <label
              className={cn(
                "group z-10 flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[18px] px-4 py-3 shadow-[0_12px_24px_-14px_rgb(11_14_20/0.4)] transition-[background-color,transform,opacity] duration-200 md:w-[184px]",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-primary",
                isRight ? "pop-scale bg-status-success text-white" : isWrong ? "bg-status-danger/10 text-status-danger" : "bg-surface-raised text-fg hover:-translate-y-1 hover:bg-brand-primary/[0.06]",
                right && !isRight && "opacity-30",
                pick === n && isWrong && "shake",
              )}
            >
              <input type="radio" name={`quiz-${i}`} className="sr-only" checked={pick === n} disabled={right && !isRight} onChange={() => choose(n)} />
              <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] font-mono text-caption font-bold", isRight ? "bg-white/25" : "bg-fg/[0.07] text-fg-muted")}>
                {String.fromCharCode(65 + n)}
              </span>
              <span className="font-mono text-[14px] font-semibold">{o}</span>
            </label>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex min-h-[48px] justify-center md:absolute md:-bottom-20 md:left-0 md:right-0 md:mt-0">
        {right ? (
          <button type="button" onClick={next} className="rise-in inline-flex min-h-touch items-center gap-1.5 rounded-input bg-brand-primary px-5 font-semibold text-white">
            {copy.next} <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <p className={cn("self-center text-small", dark ? "text-white/60" : "text-fg-muted")}>{copy.pick}</p>
        )}
      </div>
    </ScrollRig>
  );
}
