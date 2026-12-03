"use client";
/*
 * Landing story scenes that play once when they scroll into view:
 *   OutlineScene  a unit's lessons tick off one by one, the bar fills, the next lesson lights up
 *   TerminalScene commands type themselves out, then the output prints
 *   CertScene     the certificate slides in and a VERIFIED stamp lands on it
 * With reduced motion each shows its end state straight away.
 */
import * as React from "react";
import { BadgeCheck, Check, Lock, Play, ShieldCheck, Zap } from "lucide-react";
import { cn, Kobi } from "@cohort/ui";
import { Burst, reducedMotion, useInView } from "./scene-kit";
import { Odometer } from "./motion";

/* ---------------- unit outline ---------------- */

export function OutlineScene({ track, unit, meta, lessons }: { track: string; unit: string; meta: string; lessons: string[] }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const [done, setDone] = React.useState(0);
  React.useEffect(() => {
    if (!inView) return;
    if (reducedMotion()) return setDone(2);
    const ts = [250, 520].map((ms, k) => window.setTimeout(() => setDone(k + 1), ms));
    return () => ts.forEach(clearTimeout);
  }, [inView]);
  const xp = done * 20;
  return (
    <div ref={ref} aria-hidden className="relative mx-auto max-w-[420px]">
      <div className="rounded-[26px] bg-surface-base p-4">
        <div className="flex items-start justify-between px-2 pb-3 pt-1">
          <div>
            <p className="font-mono text-caption font-semibold uppercase tracking-[0.08em] text-brand-primary">{track}</p>
            <p className="mt-0.5 font-brand text-[1.25rem] font-extrabold text-fg">{unit}</p>
            <p className="font-mono text-caption text-fg-muted">{meta}</p>
          </div>
          <span className="mt-1 flex items-center gap-1 rounded-pill bg-brand-secondary/25 px-2.5 py-1 font-mono text-small font-bold text-fg">
            <Zap className="h-4 w-4 fill-brand-secondary text-brand-secondary-lip" />
            <Odometer value={xp} />
          </span>
        </div>
        <span className="mx-2 mb-3 block h-2 overflow-hidden rounded-pill bg-fg/[0.08]">
          <span className="block h-full rounded-pill bg-status-success transition-[width] duration-500 ease-out" style={{ width: `${(done / lessons.length) * 100}%` }} />
        </span>
        <ol className="flex flex-col gap-1.5">
          {lessons.map((l, i) => {
            const state = i < done ? "done" : i === done ? "next" : "locked";
            return (
              <li key={l} className={cn("flex items-center gap-3 rounded-tile px-3 py-3 transition-colors duration-300", state === "next" && inView ? "bg-brand-primary text-white" : "bg-surface-raised")}>
                <span
                  className={cn(
                    "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-pill transition-colors duration-300",
                    state === "done" && "bg-status-success text-white",
                    state === "next" && (inView ? "bg-white text-brand-primary" : "bg-fg/[0.07] text-fg-muted"),
                    state === "locked" && "bg-fg/[0.07] text-fg-muted",
                  )}
                >
                  {state === "done" ? <Check key="c" className="pop-scale h-4 w-4" strokeWidth={3} /> : state === "next" ? <Play className="h-3.5 w-3.5 fill-current" /> : <Lock className="h-3.5 w-3.5" />}
                </span>
                <span className={cn("flex-1 text-small font-semibold", state === "locked" && "text-fg-muted")}>{l}</span>
                <span className={cn("font-mono text-caption font-semibold", state === "next" && inView ? "text-white" : "text-brand-primary", state === "locked" && "opacity-50")}>+20 XP</span>
              </li>
            );
          })}
        </ol>
      </div>
      <span className="absolute -bottom-10 -right-12 hidden sm:block">
        <Kobi pose="ready" size={150} decorative idle={false} />
      </span>
    </div>
  );
}

/* ---------------- terminal ---------------- */

type Line = { c?: string; o?: string; pass?: boolean };

export function TerminalScene({ lines }: { lines: Line[] }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.45);
  const [row, setRow] = React.useState(0); // lines fully shown
  const [chars, setChars] = React.useState(0); // chars typed of the current command
  const [burst, setBurst] = React.useState(0);

  React.useEffect(() => {
    if (!inView) return;
    if (reducedMotion()) return setRow(lines.length);
    if (row >= lines.length) return;
    const cur = lines[row]!;
    if (cur.c !== undefined && chars < cur.c.length) {
      const id = window.setTimeout(() => setChars((c) => c + 1), chars === 0 ? 220 : 9 + ((chars * 7) % 14));
      return () => clearTimeout(id);
    }
    const id = window.setTimeout(
      () => {
        setRow((r) => r + 1);
        setChars(0);
        if (cur.pass) setBurst((b) => b + 1);
      },
      cur.c !== undefined ? 140 : 200,
    );
    return () => clearTimeout(id);
  }, [inView, row, chars, lines]);

  const shown = lines.slice(0, row);
  const typing = row < lines.length && lines[row]!.c !== undefined ? lines[row]!.c!.slice(0, chars) : null;
  const finished = row >= lines.length;

  return (
    <div ref={ref} aria-hidden className="relative pt-20">
      <span className="absolute right-4 top-0 z-10">
        <span key={finished ? "y" : "n"} className={cn("block", finished && "kobi-swap")}>
          <Kobi pose={finished ? "well-done" : "coding"} size={130} decorative idle={false} />
        </span>
        <Burst id={burst} count={16} spread={120} />
      </span>
      <div className="min-h-[250px] rotate-[1.5deg] rounded-[22px] bg-console p-5 font-mono text-[12.5px] leading-6 text-console-fg">
        <div className="mb-3 flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-pill bg-status-danger" />
          <span className="h-2.5 w-2.5 rounded-pill bg-brand-secondary" />
          <span className="h-2.5 w-2.5 rounded-pill bg-console-pass" />
        </div>
        {shown.map((l, i) => (
          <p key={i} className={cn("break-all", l.pass ? "pop-scale origin-left font-semibold text-console-pass" : l.c !== undefined ? "" : "text-console-muted")}>
            {l.c !== undefined ? (
              <>
                <span className="text-console-accent">$</span> {l.c}
              </>
            ) : (
              l.o
            )}
          </p>
        ))}
        {(typing !== null || finished) && (
          <p className="break-all">
            <span className="text-console-accent">$</span> {typing}
            <span className="caret-blink ml-0.5 inline-block h-3.5 w-2 translate-y-0.5 bg-console-fg" />
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------- certificate ---------------- */

function FakeQr() {
  const bits = "1111111010110111111110000010011010000011011101011101011101101110100100101110110111010110101011101100000101101010000011111111010101011111110000000011100000000".split("");
  return (
    <span className="grid h-[76px] w-[76px] shrink-0 grid-cols-[repeat(13,1fr)] rounded-md bg-white p-1.5">
      {bits.slice(0, 169).map((b, i) => (
        <span key={i} className={b === "1" ? "bg-[#0B0E14]" : ""} />
      ))}
    </span>
  );
}

export function CertScene({ copy }: { copy: { forLabel: string; name: string; title: string; verified: string } }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.45);
  const [stage, setStage] = React.useState(0); // 0 hidden, 1 card in, 2 stamped
  React.useEffect(() => {
    if (!inView) return;
    if (reducedMotion()) return setStage(2);
    setStage(1);
    const id = window.setTimeout(() => setStage(2), 650);
    return () => clearTimeout(id);
  }, [inView]);
  return (
    <div ref={ref} aria-hidden className="relative mx-auto max-w-[440px]">
      <div className={cn("relative rounded-[22px] bg-surface-base p-7", stage === 0 ? "opacity-0" : "flip-in -rotate-3", stage === 2 && "jolt")}>
        <div className="flex items-start justify-between">
          <p className="font-brand text-h3 font-black">
            cohort<span className="ml-0.5 inline-block h-[0.85em] w-[0.4em] translate-y-[0.1em] bg-brand-primary" />
          </p>
          <ShieldCheck className="h-7 w-7 text-brand-primary" />
        </div>
        <p className="mt-7 font-mono text-caption uppercase tracking-[0.1em] text-fg-muted">{copy.forLabel}</p>
        <p className="mt-1 font-brand text-[1.7rem] font-extrabold text-fg/75">{copy.name}</p>
        <p className="mt-2 text-body font-semibold text-fg">{copy.title}</p>
        <div className="mt-7 flex items-end justify-between gap-4">
          <div className="font-mono text-caption text-fg-muted">
            <p>CHT-SEC-2027-04821</p>
            <p>SY0-701 aligned</p>
          </div>
          <FakeQr />
        </div>
        {stage === 2 && (
          <span className="stamp absolute bottom-8 left-[34%] flex items-center gap-1.5 rounded-[12px] px-3 py-2 font-brand text-[1.2rem] font-black uppercase tracking-[0.06em] text-status-success shadow-[inset_0_0_0_3px_rgb(var(--status-success))]">
            <BadgeCheck className="h-6 w-6" /> {copy.verified}
          </span>
        )}
      </div>
      <span className="absolute -bottom-14 -left-14 hidden sm:block">
        {stage === 2 && (
          <span className="kobi-swap block">
            <Kobi pose="well-done" size={140} decorative idle={false} />
          </span>
        )}
        <Burst id={stage === 2 ? 1 : 0} count={16} spread={130} />
      </span>
    </div>
  );
}
