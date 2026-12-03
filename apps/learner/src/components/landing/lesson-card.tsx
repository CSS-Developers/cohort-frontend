"use client";
/*
 * "go on, answer it": one lesson card from the app, on the night sky. Kobi peeks over the top of the
 * card and reacts; the question, its code and the answers sit in one frosted panel. Right answer:
 * the row turns green, confetti, XP rolls up and "Next" appears. Wrong answer: the row shakes and
 * Kobi gives a hint. A real radio group, so it works with the keyboard and screen readers.
 */
import * as React from "react";
import { ArrowRight, Check, X, Zap } from "lucide-react";
import { cn, Kobi } from "@cohort/ui";
import { Burst } from "./scene-kit";
import { Odometer } from "./motion";

export type LessonQ = { topic: string; q: string; code?: string; options: string[]; answer: number; hint: string };

export function LessonCard({ questions, copy }: { questions: LessonQ[]; copy: { right: string; next: string; pick: string } }) {
  const [i, setI] = React.useState(0);
  const [pick, setPick] = React.useState<number | null>(null);
  const [wrong, setWrong] = React.useState<number[]>([]);
  const [xp, setXp] = React.useState(0);
  const [burst, setBurst] = React.useState(0);
  const [done, setDone] = React.useState<number[]>([]);
  const q = questions[i]!;
  const right = pick === q.answer;
  const id = React.useId();

  // warm the reaction poses so Kobi never blanks while a new pose loads
  React.useEffect(() => {
    for (const p of ["concerned", "well-done"]) for (const w of [256, 512]) new Image().src = `/kobi/${p}-${w}.webp`;
  }, []);

  const choose = (n: number) => {
    if (right) return;
    setPick(n);
    if (n === q.answer) {
      setBurst((b) => b + 1);
      setXp((x) => x + 10);
      setDone((d) => (d.includes(i) ? d : [...d, i]));
    } else setWrong((w) => (w.includes(n) ? w : [...w, n]));
  };
  const next = () => {
    setI((n) => (n + 1) % questions.length);
    setPick(null);
    setWrong([]);
  };

  const mood = right ? "well-done" : pick !== null ? "concerned" : "thinking";
  const say = right ? copy.right : pick !== null ? q.hint : copy.pick;

  return (
    <div className="relative mx-auto w-full max-w-[520px] pt-[128px]">
      {/* Kobi, peeking over the card */}
      <div aria-hidden className="absolute right-6 top-0 z-0">
        <span key={mood} className={cn("block", pick !== null && "kobi-swap")}>
          <Kobi pose={mood} size={180} decorative idle={false} />
        </span>
        <Burst id={burst} spread={180} count={22} />
      </div>

      <div className="relative z-10 rounded-[30px] bg-[#1A2250]/90 p-5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)] backdrop-blur-md sm:p-7">
        {/* progress and XP */}
        <div className="flex items-center gap-3">
          <div className="flex flex-1 gap-1.5">
            {questions.map((_, n) => (
              <span key={n} className={cn("h-2 flex-1 rounded-pill transition-colors duration-300", done.includes(n) ? "bg-status-success" : n === i ? "bg-white/35" : "bg-white/10")} />
            ))}
          </div>
          <span className="flex items-center gap-1 rounded-pill bg-brand-secondary/15 px-2.5 py-1 font-mono text-small font-bold text-brand-secondary">
            <Zap className="h-4 w-4 fill-current" aria-hidden />
            <Odometer value={xp} />
            <span className="sr-only">XP</span>
          </span>
        </div>

        <p className="mt-6 font-mono text-caption font-bold uppercase tracking-[0.12em] text-[#9DB4FF]">{q.topic}</p>
        <p id={id} key={`q${i}`} className="rise-in mt-1.5 font-brand text-[1.45rem] font-bold leading-snug text-white">
          {q.q}
        </p>
        {q.code && <p className="mt-3 rounded-[14px] bg-black/35 px-4 py-3 font-mono text-[14px] text-[#E2E8EE]">{q.code}</p>}

        <div role="radiogroup" aria-labelledby={id} className="mt-5 flex flex-col gap-2.5">
          {q.options.map((o, n) => {
            const isRight = right && n === q.answer;
            const isWrong = wrong.includes(n);
            return (
              <label
                key={`${i}-${o}`}
                className={cn(
                  "flex min-h-[56px] cursor-pointer items-center gap-3 rounded-[16px] px-4 py-3 text-white transition-[background-color,opacity,transform] duration-200",
                  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white",
                  isRight ? "row-pop bg-status-success" : isWrong ? "bg-status-danger/20 text-[#FFB4B4]" : "bg-white/[0.07] hover:bg-brand-primary/40 active:scale-[0.99]",
                  right && !isRight && "opacity-35",
                  pick === n && isWrong && "shake",
                )}
              >
                <input type="radio" name={`lesson-${i}`} className="sr-only" checked={pick === n} disabled={right && !isRight} onChange={() => choose(n)} />
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] font-mono text-caption font-bold", isRight ? "bg-white/25" : isWrong ? "bg-status-danger/30" : "bg-white/10 text-white/70")}>
                  {isRight ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : isWrong ? <X className="h-4 w-4" strokeWidth={3} aria-hidden /> : String.fromCharCode(65 + n)}
                </span>
                <span className="font-mono text-[15px] font-semibold">{o}</span>
              </label>
            );
          })}
        </div>

        {/* what Kobi says, and Next */}
        <div className="mt-5 flex min-h-[48px] items-center justify-between gap-4">
          <p key={say} className={cn("rise-in text-small", right ? "font-semibold text-[#7CE7A6]" : pick !== null ? "text-white/85" : "text-white/55")} aria-live="polite">
            {say}
          </p>
          {right && (
            <button type="button" onClick={next} className="rise-in inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-input bg-brand-primary px-5 font-semibold text-white transition-colors hover:bg-brand-primary-hover">
              {copy.next} <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
