"use client";
/*
 * Plays a section's entrance once, when it scrolls into view (the way Duolingo's illustrations come
 * alive as you reach them). Children opt in with the .rv / .rv-pop classes in globals.css; until the
 * observer fires they sit slightly lowered and transparent. Reduced motion and no-JS show them as is.
 */
import * as React from "react";
import { cn } from "@cohort/ui";

export function Reveal({ as: Tag = "div", className, children, ...rest }: { as?: "div" | "section"; className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const ref = React.useRef<HTMLElement>(null);
  const [state, setState] = React.useState<"idle" | "armed" | "in">("idle");
  React.useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight * 0.85) return; // already on screen: don't hide it after paint
    setState("armed");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setState("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -18% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as React.Ref<HTMLDivElement>} data-reveal={state} className={cn(className)} {...rest}>
      {children}
    </Tag>
  );
}
