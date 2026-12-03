"use client";
/*
 * "stay motivated": a week of streak played by scrolling. The section pins while you scroll through
 * it; each step lights the next day, the flame grows and the counter ticks. Kobi wakes up and gets
 * more excited, and day 7 lands with confetti and a bonus. Reduced motion: the finished week, unpinned.
 */
import * as React from "react";
import { Flame, Zap } from "lucide-react";
import { cn, Kobi, type KobiPose } from "@cohort/ui";
import { Burst, reducedMotion } from "./scene-kit";
import { KineticTitle, Odometer } from "./motion";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const POSE: KobiPose[] = ["resting", "ready", "ready", "focused", "focused", "hello", "hello", "streak"];

export function StreakScene({ title, body, lines, bonus }: { title: string; body: string; lines: string[]; bonus: string }) {
  const outer = React.useRef<HTMLDivElement>(null);
  const [n, setN] = React.useState(0);
  const [pinned, setPinned] = React.useState(true);

  React.useEffect(() => {
    if (reducedMotion()) {
      setPinned(false);
      setN(7);
      return;
    }
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = outer.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, span)));
      setN(Math.min(7, Math.floor(p * 8.2)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const week = n === 7;

  return (
    <section ref={outer} aria-labelledby="streak-h" className={cn("relative", pinned && "h-[190vh]")}>
      <div className={cn("flex items-center", pinned ? "sticky top-0 h-dvh" : "py-24")}>
        <div className="mx-auto grid w-full max-w-[1040px] items-center gap-10 px-5 sm:px-8 md:grid-cols-2 md:gap-16">
          <div>
            <KineticTitle id="streak-h" text={title} className="font-brand text-[clamp(2.3rem,4.4vw,3.4rem)] font-black leading-[1.05] text-brand-primary" />
            <p className="mt-5 max-w-[27rem] text-[1.08rem] leading-relaxed text-fg-muted">{body}</p>
            <p key={n} className="rise-in mt-8 font-brand text-[1.35rem] font-extrabold text-fg" aria-live="polite">
              {lines[n]}
            </p>
          </div>

          <div aria-hidden className="relative flex flex-col items-center">
            {/* the flame and the count */}
            <div className="relative flex items-end gap-3">
              <span className="relative flex h-[120px] w-[110px] items-end justify-center">
                <Flame
                  className={cn("fill-flame text-flame transition-all duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)]", n === 0 && "fill-fg/10 text-fg/20")}
                  style={{ width: 54 + n * 9, height: 54 + n * 9 }}
                  strokeWidth={1.5}
                />
              </span>
              <Odometer value={n} className="font-brand text-[5.5rem] font-black text-fg" />
            </div>

            {/* the week */}
            <ol className="mt-6 flex gap-2 sm:gap-3">
              {DAYS.map((d, i) => {
                const lit = i < n;
                const today = i === n && n < 7;
                return (
                  <li key={i} className="flex flex-col items-center gap-1.5">
                    <span
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-pill transition-colors duration-300 sm:h-12 sm:w-12",
                        lit ? "bg-flame text-white" : "bg-fg/[0.07]",
                        today && "shadow-[inset_0_0_0_3px_rgb(var(--accent-flame))]",
                      )}
                    >
                      {lit && <Flame key={`f${i}`} className="day-light h-5 w-5 fill-current" />}
                    </span>
                    <span className={cn("font-mono text-caption font-semibold", today ? "text-flame-ink" : "text-fg-muted")}>{d}</span>
                  </li>
                );
              })}
            </ol>

            {/* Kobi, reacting */}
            <div className="relative mt-4">
              <span key={POSE[n]} className={cn("block", pinned && "kobi-swap")}>
                <Kobi pose={POSE[n]!} size={190} decorative idle={false} />
              </span>
              <Burst id={week && pinned ? 1 : 0} count={26} spread={200} />
              {week && (
                <span className="stamp absolute -right-40 top-0 inline-flex items-center gap-1 rounded-pill bg-brand-secondary px-3 py-1.5 font-mono text-small font-bold text-brand-on-secondary">
                  <Zap className="h-4 w-4" /> {bonus}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
