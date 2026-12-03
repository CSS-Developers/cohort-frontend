"use client";
/*
 * Mounts Kobi's 3D world (engine.ts) into a canvas. three.js is loaded only after the page is up,
 * so it never blocks the first paint. Until it is ready (or without WebGL) the fallback shows: a
 * still of the same view, rendered ahead of time, so the page looks finished from the first paint.
 *   progressRef  a ref the parent writes scroll progress (0..1) into; the canvas reads it on scroll
 *   station      pins the world at one stop instead (the sign-in pages)
 */
import * as React from "react";
import { cn } from "@cohort/ui";
import type { World } from "./engine";

type Props = {
  className?: string;
  station?: number;
  /** Called with a function the parent uses to push scroll progress. */
  bind?: (push: (p: number) => void) => void;
  fallback?: React.ReactNode;
  signs?: { label: string; note?: string; open: boolean }[];
};

// start downloading the 3D code as soon as this module loads, not after the page has hydrated
const engine = typeof window === "undefined" ? null : import("./engine");

export function WorldCanvas({ className, station, bind, fallback, signs }: Props) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading");

  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let world: World | null = null;
    let dead = false;
    let ro: ResizeObserver | null = null;
    let io: IntersectionObserver | null = null;
    const offs: (() => void)[] = [];

    // Only run the live world on a real GPU. With software WebGL (no GPU acceleration, blocklisted
    // drivers, headless browsers) each frame takes about half a second and freezes the page, so
    // those visitors keep the still instead.
    const ok = (() => {
      try {
        const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
        if (!gl) return false;
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
      } catch {
        return false;
      }
    })();
    if (!ok) {
      setState("failed");
      return;
    }

    (engine ?? import("./engine"))
      .then(async ({ World }) => {
        if (dead) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const lowPower = window.matchMedia("(max-width: 640px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
        const w = new World({ canvas: el, base: "/kobi", reduced, lowPower, fixedStation: station, signs });
        world = w;
        const size = () => {
          const r = el.getBoundingClientRect();
          w.resize(Math.max(1, r.width), Math.max(1, r.height));
        };
        size();
        ro = new ResizeObserver(size);
        ro.observe(el);

        await w.prepare();
        if (dead) return;
        // run the loop only while the canvas is on screen
        io = new IntersectionObserver(([e]) => (e?.isIntersecting ? w.start() : w.stop()));
        io.observe(el);

        bind?.((p) => {
          w.poke();
          w.setProgress(p);
        });

        if (window.matchMedia("(pointer: fine)").matches && !reduced) {
          const move = (ev: PointerEvent) => {
            w.poke();
            w.setPointer((ev.clientX / window.innerWidth) * 2 - 1, (ev.clientY / window.innerHeight) * 2 - 1);
          };
          window.addEventListener("pointermove", move, { passive: true });
          offs.push(() => window.removeEventListener("pointermove", move));
        }
        setState("ready");
      })
      .catch(() => !dead && setState("failed"));

    return () => {
      dead = true;
      ro?.disconnect();
      io?.disconnect();
      offs.forEach((f) => f());
      world?.dispose();
    };
    // the world is built once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={className}>
      {/* the still stays underneath, so the live world fades in over it without a flash */}
      {fallback && <div className="absolute inset-0">{fallback}</div>}
      <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 h-full w-full transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0")} />
    </div>
  );
}
