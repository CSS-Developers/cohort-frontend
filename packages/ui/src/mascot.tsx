"use client";
import * as React from "react";
import { cn } from "./styles";
import { KOBI_RIG_SVG } from "./kobi-rig-svg";

/**
 * Kobi, the Cohort panther (December 2026): a black panther cub in a cobalt hoodie with a light
 * outline so it reads on light and dark backgrounds. Recreated from the owner's sticker sheet
 * (design/mascot/) as a consistent pose set (design/mascot-panther/), built into transparent WebP
 * files in apps/learner/public/kobi (1x/2x/4x) by tools/kobi/kobi_from_poses.py.
 *
 * Kobi can also be drawn by a layered vector rig (design/mascot-panther/rig, built into
 * kobi-rig-svg.ts by tools/kobi/build_rig.py) in the flat style of a classic product mascot: each
 * limb, the tail, ears, eyelids, pupils and mouths are separate parts that CSS animates about their
 * joints (tokens.css, .kobi-rig), keyed on the pose. The pupils follow the pointer in poses that
 * look at you. Reduced motion and Data Saver stop all of it. The sticker artwork (WebP) is still
 * the default (the owner prefers it, Dec 2026); the rig is opt-in with art="rig".
 *
 * Poses and where they go:
 *   hello          waving, book and backpack      -> welcome, onboarding, comeback
 *   hint           pointing up, lightbulb         -> hints, exam tips
 *   well-done      both fists up, cheering        -> success, celebrations
 *   nest-complete  holding a star trophy          -> certificates, achievements
 *   concerned      worried, laptop warning        -> errors (kind, never shaming)
 *   resting        curled up asleep               -> paused, offline, private
 *   focused        writing in a book              -> studying, readiness, locked units
 *   streak         holding a flame                -> streak kept today
 *   coding         typing on a laptop             -> workspace, loading
 *   thinking       paw on chin, "?"               -> empty lists, not found
 *   ready          thumbs up, wink                -> all good, "you are here" on the path
 */
export type KobiPose = "hello" | "hint" | "well-done" | "nest-complete" | "concerned" | "resting" | "focused" | "streak" | "coding" | "thinking" | "ready";

const poseAlt: Record<KobiPose, string> = {
  hello: "Kobi waving hello",
  hint: "Kobi with a hint",
  "well-done": "Kobi celebrating",
  "nest-complete": "Kobi in a finished nest",
  concerned: "Kobi looking concerned but kind",
  resting: "Kobi resting",
  focused: "Kobi focused",
  streak: "Kobi holding a streak flame",
  coding: "Kobi typing on a laptop",
  thinking: "Kobi thinking",
  ready: "Kobi giving a thumbs up",
};

/** Standing poses get a ground shadow; the nest pose hangs, so it doesn't. */
const GROUNDED: ReadonlySet<KobiPose> = new Set(["hello", "hint", "well-done", "concerned", "resting", "focused", "streak", "coding", "thinking", "ready"]);

/** Path the apps serve the artwork from (apps/learner/public/kobi). */
export const KOBI_BASE = "/kobi";

/** Poses where Kobi looks at you, so the pupils follow the pointer. */
const LOOKS_AT_YOU: ReadonlySet<KobiPose> = new Set(["hello", "hint", "well-done", "nest-complete", "concerned", "streak", "ready"]);

function motionAllowed() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return !document.documentElement.classList.contains("data-saver");
}

/** Moves the rig's pupils toward the pointer (at most 7 units), one listener per Kobi, rAF-throttled. */
function useGaze(ref: React.RefObject<HTMLSpanElement | null>, on: boolean) {
  React.useEffect(() => {
    const host = ref.current;
    if (!on || !host || !motionAllowed()) return;
    const pupils = Array.from(host.querySelectorAll<SVGElement>('[data-part="pupil-l"], [data-part="pupil-r"]'));
    if (!pupils.length) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const apply = () => {
      frame = 0;
      const r = host.getBoundingClientRect();
      // The eyes sit about 29% down the box.
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height * 0.29);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 260) * 7;
      const t = `translate(${((dx / d) * k).toFixed(2)}px, ${((dy / d) * k).toFixed(2)}px)`;
      for (const p of pupils) p.style.transform = t;
    };
    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
      for (const p of pupils) p.style.transform = "";
    };
  }, [ref, on]);
}

export function Kobi({
  pose = "hello",
  size = 48,
  decorative = false,
  idle,
  essential,
  art = "sticker",
  className,
}: {
  pose?: KobiPose;
  size?: number;
  /** Mark decorative when the image carries no meaning (§20.5). */
  decorative?: boolean;
  /** Idle animation. Defaults to on at 40px and above; always off for reduced motion and data saver. */
  idle?: boolean;
  /** Keep visible in data saver mode (use for the logo only). */
  essential?: boolean;
  /** "sticker" (default, the owner's choice): the detailed sticker artwork. "rig": the flat vector Kobi with moving limbs. */
  art?: "rig" | "sticker";
  className?: string;
}) {
  const hostRef = React.useRef<HTMLSpanElement>(null);
  // At 32px and below the full body is unreadable, so use the head avatar (§20.1 "readable at 24px").
  const small = size <= 32;
  const animate = idle ?? size >= 40;
  const name = small ? "avatar" : pose;
  const widths = small ? [32, 64, 96] : [128, 256, 512];
  const srcSet = widths.map((w) => `${KOBI_BASE}/${name}-${w}.webp ${w}w`).join(", ");
  const outline = size >= 56 ? "2px" : size > 32 ? "1.5px" : "1px";
  const rig = art === "rig" && !small;
  useGaze(hostRef, rig && animate && LOOKS_AT_YOU.has(pose));

  if (rig)
    return (
      <span
        ref={hostRef}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : poseAlt[pose]}
        aria-hidden={decorative || undefined}
        className={cn("kobi kobi-rig relative inline-block shrink-0 align-middle", animate && "is-live", className)}
        data-pose={pose}
        data-essential={essential ? "" : undefined}
        style={{ width: size, height: size }}
      >
        {GROUNDED.has(pose) && <span aria-hidden className="kobi-ground" />}
        <span className="kobi-rig-art block h-full w-full" dangerouslySetInnerHTML={{ __html: KOBI_RIG_SVG }} />
      </span>
    );

  return (
    <span
      className={cn("kobi relative inline-block shrink-0 align-middle", animate && "kobi-idle", className)}
      data-pose={pose}
      data-essential={essential ? "" : undefined}
      style={{ width: size, height: size, "--kobi-o": outline } as React.CSSProperties}
    >
      {!small && GROUNDED.has(pose) && <span aria-hidden className="kobi-ground" />}
      <span className="kobi-tilt block h-full w-full">
        <span className="kobi-body block h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${KOBI_BASE}/${name}-${widths[1]}.webp`}
            srcSet={srcSet}
            sizes={`${size}px`}
            width={size}
            height={size}
            alt={decorative ? "" : poseAlt[pose]}
            aria-hidden={decorative || undefined}
            data-essential={essential ? "" : undefined}
            draggable={false}
            decoding="async"
            className="kobi-img"
          />
        </span>
      </span>
    </span>
  );
}

/** At most one speech bubble on screen at a time (§20.3); the parent decides when to show it. */
export function SpeechBubble({
  pose = "hint",
  children,
  className,
  idle = true,
  size = 48,
}: {
  pose?: KobiPose;
  children: React.ReactNode;
  className?: string;
  /** Turn off inside the code workspace, where the work is the hero (§17.3 #1). */
  idle?: boolean;
  size?: number;
}) {
  return (
    <div className={cn("flex items-end gap-3", className)}>
      <Kobi pose={pose} size={size} decorative idle={idle} />
      <div className="relative mb-3 min-w-0 rounded-card bg-surface-raised px-3 py-2 text-small font-bold text-fg shadow-card">
        <span aria-hidden className="absolute -left-[9px] bottom-3 h-4 w-4 rotate-45 bg-surface-raised" />
        <span className="relative block">{children}</span>
      </div>
    </div>
  );
}
