"use client";
/*
 * Track path (Build Mode): a level's weeks as stops on a winding road.
 * - The road is one smooth S-curve that widens with the screen, so wide displays are used.
 * - Every stop is labelled beside it (week number + title), so the path reads at a glance.
 * - Stops show a progress ring; the current stop is the largest thing on screen, its label is a
 *   raised card with the one primary action, and Kobi stands on the other side.
 * - The finished stretch draws itself in the level's colour; the road ahead is dotted.
 * - The level certificate (and the exam gate) are medallions at the end of the road.
 * Screen readers get a plain ordered list in week order; the road and rings are decoration.
 */
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import type { LevelSummary, ModuleSummary } from "@cohort/api-client";
import { buttonClasses, cn, Kobi, ProgressBar, useT } from "@cohort/ui";
import { Medallion } from "@/components/gamification/medallion";
import { DoneMark } from "./status";

/* Road colour per level, as raw CSS so the SVG stroke can use it. */
const ROAD = ["rgb(var(--brand-primary))", "rgb(var(--hue-coral))", "rgb(var(--hue-green))", "rgb(var(--hue-gold))"];
const FILL = [
  "bg-brand-primary text-brand-on",
  "bg-hue-coral text-surface-raised dark:text-surface-base",
  "bg-hue-green text-surface-raised dark:text-surface-base",
  "bg-hue-gold text-brand-on-secondary",
];
/* Sideways offset of each stop, as a share of the swing: a gentle sine. */
const SWAY = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];

function useWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [w, setW] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

type Stop =
  | { kind: "week"; m: ModuleSummary; state: "done" | "current" | "open" | "locked" }
  | { kind: "cert"; earned: boolean; progress: number }
  | { kind: "exam"; code: string };

export function TrackPath({ level, modules, trackSlug, flagship }: { level: LevelSummary; modules: ModuleSummary[]; trackSlug: string; flagship: string }) {
  const t = useT();
  const [ref, W] = useWidth<HTMLDivElement>();
  const colour = (level.order - 1) % ROAD.length;

  const currentIdx = modules.findIndex((m) => m.status !== "completed" && m.status !== "locked");
  const stops: Stop[] = [
    ...modules.map((m, i): Stop => ({
      kind: "week",
      m,
      state: m.status === "completed" ? "done" : m.status === "locked" ? "locked" : i === currentIdx ? "current" : "open",
    })),
    { kind: "cert", earned: level.percent >= 100, progress: level.percent / 100 },
    ...(level.order === 2 ? [{ kind: "exam", code: flagship } as Stop] : []),
  ];

  const narrow = W < 560;
  const STEP = narrow ? 128 : 148;
  const TOP = 56;
  const swing = Math.max(48, Math.min(W * 0.3, 440));
  const cx = W / 2;
  const pts = stops.map((_, i) => ({ x: cx + SWAY[i % SWAY.length]! * swing, y: TOP + i * STEP }));
  const height = TOP + (stops.length - 1) * STEP + 72;

  const curve = (from: number, to: number) => {
    if (to <= from || !pts[from]) return "";
    let d = `M ${pts[from]!.x} ${pts[from]!.y}`;
    for (let i = from + 1; i <= to; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      d += ` C ${a.x} ${a.y + STEP * 0.55}, ${b.x} ${b.y - STEP * 0.55}, ${b.x} ${b.y}`;
    }
    return d;
  };
  // The road is coloured up to the current stop (or through every finished one).
  const doneCount = modules.filter((m) => m.status === "completed").length;
  const reach = currentIdx >= 0 ? currentIdx : doneCount >= modules.length ? stops.length - 1 : doneCount - 1;

  return (
    <div ref={ref} className="relative w-full" style={{ height: W ? height : stops.length * 140 }}>
      {W > 0 && (
        <>
          <svg aria-hidden width={W} height={height} className="absolute inset-0 overflow-visible">
            <path d={curve(0, stops.length - 1)} fill="none" stroke="rgb(var(--text-primary) / 0.12)" strokeWidth="6" strokeLinecap="round" strokeDasharray="0.1 14" />
            {reach > 0 && (
              <path d={curve(0, reach)} pathLength={1} className="path-draw" fill="none" stroke={ROAD[colour]} strokeWidth="10" strokeLinecap="round" />
            )}
          </svg>

          <ol className="absolute inset-0">
            {stops.map((s, i) => (
              <StopItem key={s.kind === "week" ? s.m.id : s.kind} stop={s} i={i} p={pts[i]!} W={W} cx={cx} narrow={narrow} fill={FILL[colour]!} road={ROAD[colour]!} href={s.kind === "week" ? `/learn/${trackSlug}/${level.id}/${s.m.id}` : undefined} t={t} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function StopItem({
  stop,
  i,
  p,
  W,
  cx,
  narrow,
  fill,
  road,
  href,
  t,
}: {
  stop: Stop;
  i: number;
  p: { x: number; y: number };
  W: number;
  cx: number;
  narrow: boolean;
  fill: string;
  road: string;
  href?: string;
  t: ReturnType<typeof useT>;
}) {
  const current = stop.kind === "week" && stop.state === "current";
  const R = current ? (narrow ? 36 : 42) : stop.kind === "week" ? (narrow ? 27 : 31) : narrow ? 32 : 36;
  // Labels go on the roomier side of the stop; Kobi takes the other side of the current one.
  const right = p.x <= cx;
  const gap = 18;
  const labelW = Math.max(120, Math.min(current ? 320 : 260, right ? W - (p.x + R + gap) - 4 : p.x - R - gap - 4));
  const labelStyle: React.CSSProperties = right ? { left: p.x + R + gap, width: labelW } : { left: p.x - R - gap - labelW, width: labelW };
  const kobiX = right ? p.x - R - 16 - 96 : p.x + R + 16;
  const showKobi = current && (right ? kobiX >= 0 : kobiX + 96 <= W);

  let node: React.ReactNode;
  let label: React.ReactNode;
  if (stop.kind === "week") {
    const m = stop.m;
    const week = String(m.week_number).padStart(2, "0");
    const ringR = R + 7;
    const C = 2 * Math.PI * ringR;
    node = (
      <span aria-hidden className="absolute" style={{ left: p.x - R, top: p.y - R, width: R * 2, height: R * 2 }}>
        {(current || stop.state === "open") && m.percent > 0 && (
          <svg className="absolute -inset-[9px] overflow-visible" width={R * 2 + 18} height={R * 2 + 18} viewBox={`0 0 ${R * 2 + 18} ${R * 2 + 18}`}>
            <circle cx={R + 9} cy={R + 9} r={ringR} fill="none" strokeWidth="4" stroke="rgb(var(--text-primary) / 0.1)" />
            <circle cx={R + 9} cy={R + 9} r={ringR} fill="none" strokeWidth="4" strokeLinecap="round" stroke={road} strokeDasharray={C} strokeDashoffset={C * (1 - m.percent / 100)} transform={`rotate(-90 ${R + 9} ${R + 9})`} className="ring-draw" style={{ "--ring-from": C } as React.CSSProperties} />
          </svg>
        )}
        <span
          className={cn(
            "flex h-full w-full items-center justify-center rounded-full font-mono font-semibold transition-transform duration-200",
            stop.state === "done" && fill,
            current && "halo bg-brand-primary text-brand-on",
            stop.state === "open" && "bg-brand-primary/15 text-brand-primary",
            stop.state === "locked" && "bg-fg/[0.07] text-fg-muted",
            stop.state !== "locked" && "group-hover:scale-105",
            current ? "text-[22px]" : "text-[17px]",
          )}
        >
          {stop.state === "done" ? (
            <svg viewBox="0 0 16 16" className="tick-draw h-[42%] w-[42%]" style={{ "--i": i } as React.CSSProperties}>
              <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : stop.state === "locked" ? (
            <Lock className="h-[34%] w-[34%]" />
          ) : (
            week
          )}
        </span>
      </span>
    );
    label = current ? (
      <span className="lift block rounded-card bg-surface-raised p-4 shadow-card">
        <span className="block font-mono text-caption text-brand-primary">
          {t("track.weekMono", { n: week })} · {t("track.youAreHere")}
        </span>
        <span className="mt-1 block text-h3 font-semibold leading-snug text-fg">{m.title}</span>
        {m.percent > 0 && <ProgressBar framed={false} className="mt-2" value={m.percent} label={t("common.percentComplete", { n: m.percent })} />}
        <span className={buttonClasses("primary", "md", "pointer-events-none mt-3 w-full")}>
          {m.percent > 0 ? t("track.resume") : t("track.start")} <ArrowRight className="h-4 w-4" aria-hidden />
        </span>
      </span>
    ) : (
      <span className="block rounded-tile px-2 py-1.5 transition-colors group-hover:bg-fg/[0.05]">
        <span className="flex items-center gap-2 font-mono text-caption text-fg-muted">
          {t("track.weekMono", { n: week })}
          {stop.state === "done" && <DoneMark i={i} className="text-[11px]" />}
        </span>
        <span className={cn("mt-0.5 block leading-snug", stop.state === "locked" ? "text-body text-fg-muted" : "text-body font-semibold text-fg")}>{m.title}</span>
        {stop.state === "locked" && <span className="sr-only">{t("common.locked")}</span>}
      </span>
    );
  } else if (stop.kind === "cert") {
    node = (
      <span className="absolute flex items-center justify-center" style={{ left: p.x - R - 6, top: p.y - R - 6, width: R * 2 + 12, height: R * 2 + 12 }}>
        <Medallion family="milestone" earned={stop.earned} progress={stop.earned ? undefined : stop.progress} size={R * 2 + 12} />
      </span>
    );
    label = (
      <span className="block px-2">
        <span className="block font-mono text-caption text-fg-muted">{t("common.percentComplete", { n: Math.round(stop.progress * 100) })}</span>
        <span className="block text-body font-semibold text-fg">{t("track.certificateMilestone")}</span>
      </span>
    );
  } else {
    node = (
      <span className="absolute flex items-center justify-center" style={{ left: p.x - R - 6, top: p.y - R - 6, width: R * 2 + 12, height: R * 2 + 12 }}>
        <Medallion family="readiness" earned={false} progress={0} size={R * 2 + 12} />
      </span>
    );
    label = (
      <span className="block px-2">
        <span className="block text-body font-semibold text-fg">{t("track.examMilestone", { code: stop.code })}</span>
      </span>
    );
  }

  const labelBox = (
    <span className="absolute flex -translate-y-1/2 flex-col" style={{ ...labelStyle, top: p.y, alignItems: right ? "flex-start" : "flex-end", textAlign: right ? "left" : "right" }}>
      {label}
    </span>
  );

  const locked = stop.kind === "week" && stop.state === "locked";
  return (
    <li className="rise-in" style={{ "--i": i } as React.CSSProperties}>
      {href && !locked ? (
        <Link
          href={href}
          aria-current={current ? "step" : undefined}
          className="group absolute inset-x-0 rounded-card outline-none [&:focus-visible_.rounded-full]:outline [&:focus-visible_.rounded-full]:outline-2 [&:focus-visible_.rounded-full]:outline-offset-4 [&:focus-visible_.rounded-full]:outline-brand-primary"
          style={{ top: 0, height: 0 }}
        >
          {node}
          {labelBox}
        </Link>
      ) : (
        <div aria-disabled={locked || undefined} className="absolute inset-x-0" style={{ top: 0, height: 0 }}>
          {node}
          {labelBox}
        </div>
      )}
      {showKobi && (
        <span aria-hidden className="absolute" style={{ left: kobiX, top: p.y - 56 }}>
          <Kobi pose="ready" size={96} decorative />
        </span>
      )}
    </li>
  );
}
