"use client";
/* Small helpers shared by the landing page's animated scenes. */
import * as React from "react";

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True once the element has scrolled into view (and stays true). */
export function useInView<T extends Element>(threshold = 0.35) {
  const ref = React.useRef<T>(null);
  const [inView, setInView] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return setInView(true);
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        setInView(true);
        io.disconnect();
      }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/** True while the element is on screen and the tab is visible: loops pause otherwise. */
export function useOnScreen<T extends Element>() {
  const ref = React.useRef<T>(null);
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    let seen = false;
    const sync = () => setOn(seen && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return { ref, on };
}

const COLORS = ["#3B5BDB", "#FFC233", "#FF7A1A", "#22C55E", "#38BDF8", "#E64980"];

/** A one-shot confetti burst from the centre of its parent. Change `id` to fire it again. */
export function Burst({ id, count = 18, spread = 150 }: { id: number; count?: number; spread?: number }) {
  if (!id) return null;
  return (
    <span key={id} aria-hidden className="pointer-events-none absolute inset-0 z-30">
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (id % 7) * 0.3;
        const d = spread * (0.55 + ((i * 37) % 10) / 20);
        return (
          <span
            key={i}
            className="burst-bit"
            style={
              {
                background: COLORS[i % COLORS.length],
                "--x": `${Math.cos(a) * d}px`,
                "--y": `${Math.sin(a) * d - 30}px`,
                "--rot": `${(i * 67) % 360}deg`,
                animationDelay: `${(i % 3) * 30}ms`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </span>
  );
}
