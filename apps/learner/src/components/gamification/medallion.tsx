"use client";
/*
 * Badge medallion (Build Mode): a rounded hexagon in the badge family's colours with a white icon.
 * Earned: full colour, a pop on arrival and a shine that sweeps across on hover.
 * Locked: a muted hexagon inside a progress ring in the family colour.
 * Decorative: the badge name and status are always given as text next to it.
 */
import * as React from "react";
import { Award, BookOpenCheck, Flame, Gauge, Lock, Users } from "lucide-react";
import type { Badge } from "@cohort/api-client";
import { cn } from "@cohort/ui";

export const FAMILY = {
  domain: { icon: Gauge, from: "#5B7CFA", to: "#3B4FD0", ring: "stroke-brand-primary" },
  milestone: { icon: BookOpenCheck, from: "#FFC233", to: "#F27A3D", ring: "stroke-[#F5A524]" },
  streak: { icon: Flame, from: "#FF8A5B", to: "#E0443A", ring: "stroke-[#FF6B3D]" },
  readiness: { icon: Award, from: "#34D399", to: "#0F7B55", ring: "stroke-[#12A06E]" },
  community: { icon: Users, from: "#7DD3FC", to: "#3B82F6", ring: "stroke-[#3B82F6]" },
} as const;

/* Rounded hexagon, pointy top, in a 100x100 box. */
const HEX = "M50 4 C53 4 55 5 57 6 L87 23 C91 25 93 29 93 33 L93 67 C93 71 91 75 87 77 L57 94 C55 95 53 96 50 96 C47 96 45 95 43 94 L13 77 C9 75 7 71 7 67 L7 33 C7 29 9 25 13 23 L43 6 C45 5 47 4 50 4 Z";

export function Medallion({ family, earned, progress, size = 72, className }: { family: Badge["family"]; earned: boolean; progress?: number; size?: number; className?: string }) {
  const f = FAMILY[family] ?? FAMILY.milestone;
  const Icon = f.icon;
  const id = React.useId().replace(/:/g, "");
  const pct = Math.max(0, Math.min(1, progress ?? 0));
  const r = 47;
  const c = 2 * Math.PI * r;
  return (
    <span aria-hidden className={cn("medallion relative inline-flex shrink-0 items-center justify-center", earned && "pop-scale", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={f.from} />
            <stop offset="1" stopColor={f.to} />
          </linearGradient>
          <clipPath id={`c${id}`}>
            <path d={HEX} />
          </clipPath>
        </defs>
        {!earned && progress !== undefined && (
          <>
            <circle cx="50" cy="50" r={r} fill="none" strokeWidth="4" className="stroke-fg/10" />
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct)}
              transform="rotate(-90 50 50)"
              className={cn(f.ring, "ring-draw")}
              style={{ "--ring-from": c } as React.CSSProperties}
            />
          </>
        )}
        <g transform={earned ? undefined : "translate(50 50) scale(0.74) translate(-50 -50)"}>
          <path d={HEX} fill={earned ? `url(#g${id})` : "currentColor"} className={earned ? undefined : "text-fg/[0.08]"} />
          {earned && (
            <g clipPath={`url(#c${id})`}>
              {/* Inner facet and a shine band that sweeps on hover. */}
              <path d="M50 4 L93 33 L50 50 Z" fill="white" opacity="0.14" />
              <rect className="medallion-shine" x="-60" y="-10" width="30" height="120" fill="white" opacity="0.35" transform="rotate(20 50 50)" />
            </g>
          )}
        </g>
      </svg>
      {earned ? <Icon className="relative text-white" style={{ width: size * 0.4, height: size * 0.4 }} strokeWidth={2.25} /> : <Lock className="relative text-fg-muted" style={{ width: size * 0.26, height: size * 0.26 }} />}
    </span>
  );
}
