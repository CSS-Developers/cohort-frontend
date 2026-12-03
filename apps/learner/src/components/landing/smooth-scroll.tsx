"use client";
/*
 * Smooth scrolling for the landing page (Lenis): wheel and trackpad input glides instead of
 * jumping, so the scroll-driven 3D world moves evenly. Native scroll position is kept, so sticky
 * sections, anchors and the keyboard work as usual. Off with reduced motion and on touch screens,
 * which already scroll smoothly.
 */
import * as React from "react";
import Lenis from "lenis";

export function SmoothScroll() {
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(pointer: coarse)").matches) return;
    const lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, anchors: { offset: 0 } });
    let raf = 0;
    const tick = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
  return null;
}
