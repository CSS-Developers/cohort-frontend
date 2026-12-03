"use client";
/*
 * The landing page's motion language: fast-then-smooth (expo-out), driven by events or by the
 * scroll position, never by idle loops.
 *   KineticTitle  words punch up out of a mask one after another; the last word gets a selection
 *                 box wiped behind it, like text picked in an editor
 *   ScrollRig     sets --p (0 → 1) on itself as it travels up the screen; children map it to
 *                 transforms, so the scene moves exactly as much as you scroll
 *   Odometer      a rolling-digit counter
 */
import * as React from "react";
import { cn } from "@cohort/ui";
import { reducedMotion, useInView } from "./scene-kit";

export function KineticTitle({ text, id, className, as: Tag = "h2", mark = true }: { text: string; id?: string; className?: string; as?: "h1" | "h2"; mark?: boolean }) {
  const { ref, inView } = useInView<HTMLHeadingElement>(0.6);
  const [armed, setArmed] = React.useState(false);
  React.useEffect(() => {
    if (!reducedMotion()) setArmed(true);
  }, []);
  const words = text.split(" ");
  return (
    <Tag ref={ref} id={id} aria-label={text} data-armed={armed || undefined} data-in={(armed && inView) || undefined} className={cn("kt", className)}>
      {words.map((w, i) => {
        const last = mark && i === words.length - 1;
        return (
          <React.Fragment key={i}>
            <span aria-hidden className={cn("kt-mask", last && "kt-mark")} style={{ "--i": i, "--n": words.length } as React.CSSProperties}>
              <span className="kt-word">{w}</span>
            </span>
            {i < words.length - 1 && " "}
          </React.Fragment>
        );
      })}
    </Tag>
  );
}

/** Writes scroll progress to --p on the element: 0 as it enters the bottom, 1 at `end` of the viewport. */
export function ScrollRig({ className, children, end = 0.45, style }: { className?: string; children: React.ReactNode; end?: number; style?: React.CSSProperties }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) {
      el.style.setProperty("--p", "1");
      return;
    }
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const t = (vh - r.top) / (vh * (1 - end));
      const p = Math.min(1, Math.max(0, t));
      el.style.setProperty("--p", (1 - Math.pow(1 - p, 3)).toFixed(4)); // ease-out cubic
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [end]);
  return (
    <div ref={ref} className={className} style={{ "--p": 0, ...style } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** Rolling digits: each column slides to its digit. */
export function Odometer({ value, className }: { value: number; className?: string }) {
  const digits = String(value).split("");
  return (
    <span className={cn("inline-flex overflow-hidden leading-none tabular-nums", className)}>
      <span className="sr-only">{value}</span>
      {digits.map((d, i) => (
        <span key={digits.length - i} aria-hidden className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
          <span className="odo-col absolute left-0 top-0 flex flex-col" style={{ transform: `translateY(-${Number(d)}em)` }}>
            {"0123456789".split("").map((n) => (
              <span key={n} className="block h-[1em] text-center">
                {n}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
