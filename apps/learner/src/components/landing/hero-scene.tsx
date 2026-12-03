"use client";
/*
 * Landing hero: a phone runs a lesson at speed. The question card is dealt in, a cursor flicks to
 * the answer and clicks, the answer snaps green, the result bar slams up, XP and the streak roll
 * on odometers and Kobi jumps. Under three seconds a question; loops only while on screen.
 * Reduced motion: one answered question, still.
 */
import * as React from "react";
import { Check, Flame, Zap } from "lucide-react";
import { cn, Kobi } from "@cohort/ui";
import { Burst, reducedMotion, useOnScreen } from "./scene-kit";
import { Odometer } from "./motion";

export type HeroQ = { topic: string; q: string; code?: string; options: string[]; answer: number };

type Phase = "deal" | "aim" | "click" | "right";

export function HeroScene({ questions, label }: { questions: HeroQ[]; label: string }) {
  const { ref, on } = useOnScreen<HTMLDivElement>();
  const [i, setI] = React.useState(0);
  const [phase, setPhase] = React.useState<Phase>("deal");
  const [xp, setXp] = React.useState(240);
  const [streak, setStreak] = React.useState(11);
  const [burst, setBurst] = React.useState(0);
  const [still, setStill] = React.useState(false);
  const screen = React.useRef<HTMLDivElement>(null);
  const target = React.useRef<HTMLSpanElement>(null);
  const [aim, setAim] = React.useState<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    if (reducedMotion()) {
      setStill(true);
      setPhase("right");
    }
  }, []);

  React.useEffect(() => {
    if (still || !on) return;
    const ts: number[] = [];
    const at = (ms: number, f: () => void) => ts.push(window.setTimeout(f, ms));
    setPhase("deal");
    at(550, () => setPhase("aim"));
    at(950, () => setPhase("click"));
    at(1120, () => {
      setPhase("right");
      setBurst((b) => b + 1);
      setXp((x) => x + 10);
    });
    at(1400, () => setStreak((s) => (s >= 19 ? 12 : s + 1)));
    at(2750, () => setI((n) => (n + 1) % questions.length));
    return () => ts.forEach(clearTimeout);
  }, [i, on, still, questions.length]);

  const q = questions[i]!;
  const done = phase === "right";
  const aimed = phase !== "deal";

  React.useLayoutEffect(() => {
    if (phase !== "aim" || !screen.current || !target.current) return;
    const a = screen.current.getBoundingClientRect();
    const b = target.current.getBoundingClientRect();
    // the phone is rotated; offsets inside it are close enough for a pointer
    setAim({ x: b.left - a.left + b.width * 0.7, y: b.top - a.top + b.height * 0.35 });
  }, [phase]);

  return (
    <div ref={ref} aria-hidden className="relative mx-auto h-[440px] w-full max-w-[460px] select-none sm:h-[480px]">
      {/* phone */}
      <div className={cn("absolute right-2 top-2 w-[250px] rotate-[5deg] rounded-[38px] bg-[#0B0E14] p-2.5 shadow-[0_30px_60px_-20px_rgb(11_14_20/0.45)] sm:right-4 sm:w-[270px]", done && !still && "jolt")}>
        <div ref={screen} className="relative h-[420px] overflow-hidden rounded-[30px] bg-surface-raised px-4 pb-4 pt-7 sm:h-[450px]">
          <span className="absolute left-1/2 top-2 h-1.5 w-16 -translate-x-1/2 rounded-pill bg-fg/10" />
          <div className="flex items-center gap-2">
            <span className="h-2 flex-1 overflow-hidden rounded-pill bg-fg/[0.08]">
              <span className="block h-full rounded-pill bg-brand-primary transition-[width] duration-500 [transition-timing-function:var(--expo)]" style={{ width: `${30 + ((i * 3 + (done ? 1 : 0)) % 7) * 10}%` }} />
            </span>
            <span className="flex items-center gap-0.5 font-mono text-[13px] font-bold text-flame-ink">
              <Flame className={cn("h-4 w-4 fill-flame text-flame transition-transform duration-300", done && "scale-125")} />
              <Odometer value={streak} />
            </span>
            <span className="relative flex items-center gap-0.5 font-mono text-[13px] font-bold text-fg">
              <Zap className="h-4 w-4 fill-brand-secondary text-brand-secondary-lip" />
              <Odometer value={xp} />
              {done && !still && (
                <span key={`f${i}`} className="xp-fly absolute -top-2 right-0 rounded-pill bg-brand-secondary px-1.5 font-mono text-[11px] text-brand-on-secondary">
                  +10
                </span>
              )}
            </span>
          </div>

          <div key={i} className={cn("mt-6", !still && "deal")}>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-brand-primary">{q.topic}</p>
            <p className="mt-1 font-brand text-[1.15rem] font-extrabold leading-snug text-fg">{q.q}</p>
            {q.code && <p className="mt-3 rounded-tile bg-console px-3 py-2 font-mono text-[12px] text-console-fg">{q.code}</p>}
            <div className="mt-3 flex flex-col gap-2">
              {q.options.map((o, n) => {
                const hit = n === q.answer;
                return (
                  <span
                    key={o}
                    ref={hit ? target : undefined}
                    className={cn(
                      "relative flex min-h-[42px] items-center gap-2 rounded-tile px-3 font-mono text-[13px] font-semibold transition-[background-color,color,opacity] duration-150",
                      hit && phase === "click" && "press bg-brand-primary/15 text-brand-primary",
                      hit && done && "bg-status-success text-white",
                      !hit && done && "opacity-35",
                      !(hit && (phase === "click" || done)) && "bg-fg/[0.06] text-fg",
                    )}
                  >
                    <span className={cn("flex h-5 w-5 items-center justify-center rounded-md text-[10px]", hit && done ? "bg-white/30" : "bg-surface-raised text-fg-muted")}>
                      {hit && done ? <Check className="pop-scale h-3.5 w-3.5" strokeWidth={3.5} /> : String.fromCharCode(65 + n)}
                    </span>
                    {o}
                    {hit && phase === "click" && <span className="tap-ring absolute right-8 top-1/2 h-9 w-9 rounded-pill bg-brand-primary/35" />}
                  </span>
                );
              })}
            </div>
          </div>

          {done && (
            <div key={`r${i}`} className={cn("absolute inset-x-0 bottom-0 flex items-center gap-2 bg-status-success px-4 py-3.5 text-white", !still && "slam")}>
              <Check className="h-5 w-5" strokeWidth={3} />
              <p className="font-brand text-[1rem] font-extrabold">{label}</p>
            </div>
          )}

          {/* the cursor */}
          {!still && (
            <svg
              viewBox="0 0 24 24"
              className={cn("absolute z-20 h-7 w-7 drop-shadow-[0_3px_4px_rgb(0_0_0/0.35)] transition-[left,top,transform,opacity] [transition-timing-function:var(--expo)]", phase === "click" && "scale-[0.82]", done && "opacity-0")}
              style={{
                left: aimed && aim ? aim.x : "88%",
                top: aimed && aim ? aim.y : "92%",
                transitionDuration: aimed ? "380ms" : "0ms",
              }}
            >
              <path d="M5 3 L5 19 L9.5 14.8 L12.6 21 L15.4 19.7 L12.4 13.6 L18.5 13.4 Z" fill="#0B0E14" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </div>

      {/* Kobi, in front of the phone: still until something happens */}
      <div className="absolute -left-2 bottom-0 z-20 sm:left-0">
        <span key={done ? "y" : "t"} className={cn("block", !still && "kobi-swap")}>
          <Kobi pose={done ? "well-done" : "thinking"} size={210} decorative idle={false} />
        </span>
        <Burst id={still ? 0 : burst} spread={170} count={20} />
      </div>
    </div>
  );
}
