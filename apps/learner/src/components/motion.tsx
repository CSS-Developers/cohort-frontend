"use client";
/*
 * Build Mode motion helpers. Numbers count up once when they first appear. Under reduced motion
 * or data saver the final value shows at once. Screen readers always get the final value.
 */
import * as React from "react";

function motionOff() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("data-saver");
}

export function useCountUp(value: number, ms = 900): number {
  const [shown, setShown] = React.useState(value);
  const from = React.useRef(0);
  React.useEffect(() => {
    if (motionOff()) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

export function CountUp({ value, suffix = "", className }: { value: number; suffix?: string; className?: string }) {
  const shown = useCountUp(value);
  return (
    <span className={className}>
      <span aria-hidden>
        {shown}
        {suffix}
      </span>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
    </span>
  );
}

/** Stagger index for .rise-in / .grow-x / .print-line. */
export const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;
