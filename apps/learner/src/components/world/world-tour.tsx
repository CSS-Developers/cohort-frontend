"use client";
/*
 * The landing page's tour of Kobi's world. The 3D canvas is pinned behind the page while one block
 * of copy per stop scrolls past; scroll position drives Kobi along the path, so he arrives at a
 * stop as its copy settles in the middle of the screen. Copy is ordinary page content (works without
 * JS, readable by screen readers) on a navy reading panel; the canvas is decoration.
 */
import * as React from "react";
import { cn } from "@cohort/ui";
import { WorldCanvas } from "./world-canvas";
import { KineticTitle } from "@/components/landing/motion";

export type Stop = { id: string; label: string; title: string; body: string; extra?: React.ReactNode; hero?: boolean; dark?: boolean };

export function WorldTour({ stops, signs }: { stops: Stop[]; signs?: { label: string; note?: string; open: boolean }[] }) {
  const section = React.useRef<HTMLElement>(null);
  const push = React.useRef<((p: number) => void) | null>(null);
  const [active, setActive] = React.useState(0);

  React.useEffect(() => {
    let raf = 0;
    let block = 0;
    const measure = () => {
      block = section.current?.querySelector<HTMLElement>("[data-stop]")?.offsetHeight ?? window.innerHeight;
    };
    measure();
    const read = () => {
      raf = 0;
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const k = Math.min(stops.length - 1, Math.max(0, -r.top / block));
      push.current?.(k / (stops.length - 1));
      setActive(Math.min(stops.length - 1, Math.floor(k + 0.3)));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    const onResize = () => {
      measure();
      on();
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [stops.length]);

  const bind = React.useCallback((f: (p: number) => void) => {
    push.current = f;
    // first frame: place Kobi for wherever the page was restored to
    window.dispatchEvent(new Event("scroll"));
  }, []);

  // navy base under the world: the pinned canvas covers it, and it is what the copy reads against further down
  return (
    <section ref={section} aria-label={stops[0]?.title} className="relative bg-[#0B1028]">
      {/* the world, pinned behind the copy */}
      <div className="sticky top-0 h-dvh overflow-hidden bg-[linear-gradient(180deg,#C9D6FF_0%,#E6ECFF_55%,#F3F6FF_100%)]">
        <WorldCanvas
          bind={bind}
          signs={signs}
          className="relative h-full w-full"
          fallback={
            <picture className="block h-full w-full">
              <source media="(max-width: 767px)" srcSet="/world/welcome-m.webp" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/world/welcome.webp" alt="" fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
            </picture>
          }
        />
        {/* a navy reading panel behind the copy: dark enough for white text, light enough to see the world through */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(11_16_40/0.86)_0%,rgb(11_16_40/0.72)_42%,transparent_62%)] md:bg-[linear-gradient(90deg,rgb(11_16_40/0.82)_0%,rgb(11_16_40/0.62)_30%,rgb(11_16_40/0.18)_48%,transparent_60%)]" />
        {/* where you are on the tour */}
        <ol aria-hidden className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1.5 md:bottom-auto md:left-auto md:right-6 md:top-1/2 md:-translate-y-1/2 md:translate-x-0 md:flex-col">
          {stops.map((s, i) => (
            <li key={s.id} className={cn("h-2 rounded-pill transition-all duration-300 [transition-timing-function:var(--expo)] md:w-2", i === active ? "w-7 bg-white md:h-7" : i < active ? "w-2 bg-white/60" : "w-2 bg-white/25")} />
          ))}
        </ol>
      </div>

      {/* one block of copy per stop, scrolling over the pinned world */}
      <div className="relative -mt-[100dvh]">
        {stops.map((s, i) => (
          <div key={s.id} id={s.id} data-stop className="h-[130dvh] scroll-mt-0">
            <div className="sticky top-0 flex h-dvh items-start px-5 pt-24 sm:px-8 md:items-center md:pt-0">
              <div className="mx-auto w-full max-w-[1240px]">
                <div className="max-w-[30rem]">
                  <p className={"font-mono text-caption font-bold uppercase tracking-[0.12em] text-[#9DB4FF]"}>
                    {String(i + 1).padStart(2, "0")} · {s.label}
                  </p>
                  {s.hero ? (
                    <KineticTitle as="h1" text={s.title} mark={false} className="mt-3 font-brand text-[clamp(2.3rem,4.8vw,4.1rem)] font-extrabold leading-[1] tracking-[-0.02em] text-white [text-wrap:balance]" />
                  ) : (
                    <KineticTitle text={s.title} mark={!s.dark} className={"mt-3 font-brand text-[clamp(2.3rem,4.8vw,3.8rem)] font-extrabold leading-[1] tracking-[-0.02em] text-white"} />
                  )}
                  <p className={"mt-4 max-w-[26rem] text-[1.06rem] leading-relaxed text-white/80 md:mt-5"}>{s.body}</p>
                  {s.extra}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
