"use client";
/*
 * Two ways to draw Kobi from his sticker art, both on a 2D canvas and both driven by scrolling and
 * the pointer, never by an idle loop:
 *   DustKobi   a few thousand specks of dust, scattered while the section is below the fold, that
 *              gather into Kobi as it scrolls up. Move the pointer through him and the specks scatter
 *              and spring back.
 *   PixelKobi  Kobi as a mosaic of small square pixels: they stack up from the bottom as the section
 *              scrolls in; the pixels under the pointer pop up.
 * Reduced motion: both draw the finished picture once and ignore the pointer.
 */
import * as React from "react";
import { reducedMotion } from "./scene-kit";

type Cell = { x: number; y: number; c: string };

/** Samples the sticker on a grid: one entry per opaque cell, with its colour. */
function sample(src: string, cols: number): Promise<{ cells: Cell[]; rows: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const rows = Math.round((cols * img.height) / img.width);
      const cv = document.createElement("canvas");
      cv.width = cols;
      cv.height = rows;
      const g = cv.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(img, 0, 0, cols, rows);
      const d = g.getImageData(0, 0, cols, rows).data;
      const cells: Cell[] = [];
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          if (d[i + 3]! < 140) continue;
          let rr = d[i]!, gg = d[i + 1]!, bb = d[i + 2]!;
          // his black fur would vanish on the night sky: lift the darkest tones to slate
          const lum = (rr * 0.3 + gg * 0.59 + bb * 0.11) / 255;
          if (lum < 0.2) {
            const k = (0.2 - lum) / 0.2;
            rr = Math.round(rr + (52 - rr) * k);
            gg = Math.round(gg + (62 - gg) * k);
            bb = Math.round(bb + (110 - bb) * k);
          }
          cells.push({ x, y, c: `rgb(${rr},${gg},${bb})` });
        }
      resolve({ cells, rows });
    };
    img.onerror = reject;
    img.src = src;
  });
}

/** 0 while the element's top is at the bottom of the screen, 1 once its centre reaches `at` of the screen
 * (or once it is fully on screen, if the page ends before that). */
function progressOf(el: Element, at = 0.55) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const end = Math.max(vh * at - r.height / 2, Math.min(vh - r.height - 8, vh * 0.5));
  const atBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 4;
  if (atBottom && r.top < vh) return 1;
  return Math.min(1, Math.max(0, (vh - r.top) / (vh - end)));
}

function useCanvasSize(ref: React.RefObject<HTMLCanvasElement | null>, onSize: (w: number, h: number, dpr: number) => void) {
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(r.width * dpr);
      el.height = Math.round(r.height * dpr);
      onSize(r.width, r.height, dpr);
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/* ---------------- dust ---------------- */

type Speck = { hx: number; hy: number; sx: number; sy: number; c: string; d: number; ox: number; oy: number; vx: number; vy: number; s: number };

export function DustKobi({ pose = "thinking", className }: { pose?: string; className?: string }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const st = React.useRef({ specks: [] as Speck[], w: 0, h: 0, dpr: 1, p: 0, px: -9999, py: -9999, raf: 0, cell: 4, still: false });

  const draw = React.useCallback(() => {
    const s = st.current;
    const el = canvas.current;
    if (!el) return;
    const g = el.getContext("2d")!;
    g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    g.clearRect(0, 0, s.w, s.h);
    let moving = false;
    for (const k of s.specks) {
      // where scrolling puts it: from its scattered start to its place in Kobi
      const t = Math.min(1, Math.max(0, (s.p - k.d) / 0.55));
      const e = 1 - Math.pow(1 - t, 3);
      const swirl = Math.sin(e * Math.PI) * 26;
      const bx = k.sx + (k.hx - k.sx) * e + swirl * Math.cos(k.d * 40);
      const by = k.sy + (k.hy - k.sy) * e + swirl * Math.sin(k.d * 40);
      // the pointer pushes specks away; they spring back
      if (!s.still) {
        const dx = bx + k.ox - s.px, dy = by + k.oy - s.py;
        const d2 = dx * dx + dy * dy;
        if (d2 < 70 * 70) {
          const f = (1 - Math.sqrt(d2) / 70) * 2.2;
          const l = Math.sqrt(d2) || 1;
          k.vx += (dx / l) * f;
          k.vy += (dy / l) * f;
        }
        k.vx = (k.vx - k.ox * 0.08) * 0.84;
        k.vy = (k.vy - k.oy * 0.08) * 0.84;
        k.ox += k.vx;
        k.oy += k.vy;
        if (Math.abs(k.ox) + Math.abs(k.oy) + Math.abs(k.vx) + Math.abs(k.vy) > 0.05) moving = true;
      }
      g.globalAlpha = 0.25 + e * 0.75;
      g.fillStyle = k.c;
      const sz = k.s * (0.6 + e * 0.4);
      g.fillRect(bx + k.ox, by + k.oy, sz, sz);
    }
    g.globalAlpha = 1;
    return moving;
  }, []);

  const loop = React.useCallback(() => {
    const s = st.current;
    s.raf = 0;
    const moving = draw();
    if (moving) s.raf = requestAnimationFrame(loop);
  }, [draw]);
  const kick = React.useCallback(() => {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(loop);
  }, [loop]);

  const build = React.useCallback(async () => {
    const s = st.current;
    if (!s.w) return;
    const cols = 88;
    const { cells, rows } = await sample(`/kobi/${pose}-512.webp`, cols);
    const size = Math.min(s.w, s.h * (cols / rows));
    const cell = size / cols;
    const ox = (s.w - size) / 2;
    const oy = (s.h - cell * rows) / 2;
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    s.cell = cell;
    s.specks = cells.map((c) => {
      const a = r() * Math.PI * 2;
      const rad = (0.55 + r() * 0.7) * Math.max(s.w, s.h);
      return {
        hx: ox + c.x * cell,
        hy: oy + c.y * cell,
        sx: s.w / 2 + Math.cos(a) * rad,
        sy: s.h / 2 + Math.sin(a) * rad * 0.7,
        c: c.c,
        d: r() * 0.45,
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
        s: cell * 0.82,
      };
    });
    kick();
  }, [pose, kick]);

  useCanvasSize(canvas, (w, h, dpr) => {
    Object.assign(st.current, { w, h, dpr });
    void build();
  });

  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const s = st.current;
    s.still = reducedMotion();
    const onScroll = () => {
      s.p = s.still ? 1 : progressOf(el);
      kick();
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      s.px = e.clientX - r.left;
      s.py = e.clientY - r.top;
      kick();
    };
    const onLeave = () => {
      s.px = s.py = -9999;
      kick();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (s.raf) cancelAnimationFrame(s.raf);
    };
  }, [kick]);

  return <canvas ref={canvas} aria-hidden className={className} />;
}

/* ---------------- pixels ---------------- */

type Block = { x: number; y: number; c: string; o: number };

export function PixelKobi({ pose = "hello", cols = 84, className }: { pose?: string; cols?: number; className?: string }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const st = React.useRef({ blocks: [] as Block[], rows: 1, w: 0, h: 0, dpr: 1, p: 0, px: -9999, py: -9999, raf: 0, hover: new Map<number, number>(), still: false });

  const draw = React.useCallback(() => {
    const s = st.current;
    const el = canvas.current;
    if (!el || !s.blocks.length) return false;
    const g = el.getContext("2d")!;
    g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    g.clearRect(0, 0, s.w, s.h);
    const cell = Math.min(s.w / cols, s.h / s.rows);
    const ox = (s.w - cell * cols) / 2;
    const oy = s.h - cell * s.rows;
    let busy = false;
    s.blocks.forEach((b, i) => {
      const t = Math.min(1, Math.max(0, (s.p - b.o) / 0.08));
      if (t <= 0) return;
      // a block drops into place with a small overshoot
      const e = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * 4) : 1;
      const cx = ox + b.x * cell + cell / 2;
      const cy = oy + b.y * cell + cell / 2 - (1 - Math.min(1, t * 1.4)) * cell * 3;
      // blocks near the pointer pop up
      const want = s.still ? 0 : Math.max(0, 1 - Math.hypot(cx - s.px, cy - s.py) / (cell * 4));
      const cur = s.hover.get(i) ?? 0;
      const h = cur + (want - cur) * 0.3;
      if (Math.abs(want - h) > 0.01) busy = true;
      if (h > 0.001) s.hover.set(i, h);
      else s.hover.delete(i);
      const sz = cell * 0.8 * e * (1 + h * 0.6);
      g.fillStyle = b.c;
      g.fillRect(cx - sz / 2, cy - sz / 2 - h * cell * 1.6, sz, sz);
    });
    return busy;
  }, [cols]);

  const loop = React.useCallback(() => {
    const s = st.current;
    s.raf = 0;
    if (draw()) s.raf = requestAnimationFrame(loop);
  }, [draw]);
  const kick = React.useCallback(() => {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(loop);
  }, [loop]);

  useCanvasSize(canvas, (w, h, dpr) => {
    Object.assign(st.current, { w, h, dpr });
    kick();
  });

  React.useEffect(() => {
    let alive = true;
    sample(`/kobi/${pose}-512.webp`, cols).then(({ cells, rows }) => {
      if (!alive) return;
      let seed = 3;
      const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      // build from the bottom up, a little ragged
      st.current.blocks = cells.map((c) => ({ ...c, o: (1 - c.y / rows) * 0.8 + r() * 0.12 }));
      st.current.rows = rows;
      kick();
    });
    return () => {
      alive = false;
    };
  }, [pose, cols, kick]);

  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const s = st.current;
    s.still = reducedMotion();
    const onScroll = () => {
      s.p = s.still ? 1 : Math.min(1.05, progressOf(el, 0.6) * 1.05);
      kick();
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      s.px = e.clientX - r.left;
      s.py = e.clientY - r.top;
      kick();
    };
    const onLeave = () => {
      s.px = s.py = -9999;
      kick();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (s.raf) cancelAnimationFrame(s.raf);
    };
  }, [kick]);

  return <canvas ref={canvas} aria-hidden className={className} />;
}
