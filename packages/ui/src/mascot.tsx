"use client";
import * as React from "react";
import { cn } from "./styles";

/**
 * Kobi the weaver bird (§20). Artwork: the committee pose sheet, cut into transparent WebP
 * files served from each app's public/kobi folder (1x/2x/4x, ~6 KB each at 128px).
 * The final vector master and Lottie files are still the designer's deliverable (§20.5).
 *
 * Pose mapping from the two sheets, all seven §20.2 poses:
 *   hello          wing up, wink           -> Hello (waving)
 *   hint           pointing up, lightbulb  -> Hint (lightbulb)
 *   well-done      jumping, wings up       -> Well done (both wings up)
 *   nest-complete  in the woven nest       -> Nest complete
 *   concerned      "?" puzzled             -> Concerned but kind
 *   resting        asleep                  -> Resting
 *   focused        reading glasses, book   -> Focused (reading glasses)
 * The grumpy pose in the first sheet is not used: the brief says Kobi "never shames" (§20.1).
 */
export type KobiPose = "hello" | "hint" | "well-done" | "nest-complete" | "concerned" | "resting" | "focused";

const poseAlt: Record<KobiPose, string> = {
  hello: "Kobi waving hello",
  hint: "Kobi with a hint",
  "well-done": "Kobi celebrating",
  "nest-complete": "Kobi in a finished nest",
  concerned: "Kobi looking concerned but kind",
  resting: "Kobi resting",
  focused: "Kobi focused",
};

/** Standing poses get a ground shadow; the nest pose hangs, so it doesn't. */
const GROUNDED: ReadonlySet<KobiPose> = new Set(["hello", "hint", "well-done", "concerned", "resting", "focused"]);

/** Path the apps serve the artwork from (apps/learner/public/kobi). */
export const KOBI_BASE = "/kobi";

export function Kobi({
  pose = "hello",
  size = 48,
  decorative = false,
  idle,
  essential,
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
  className?: string;
}) {
  // At 32px and below the full body is unreadable, so use the head avatar (§20.1 "readable at 24px").
  const small = size <= 32;
  const animate = idle ?? size >= 40;
  const name = small ? "avatar" : pose;
  const widths = small ? [32, 64, 96] : [128, 256, 512];
  const srcSet = widths.map((w) => `${KOBI_BASE}/${name}-${w}.webp ${w}w`).join(", ");
  const outline = size >= 56 ? "2px" : size > 32 ? "1.5px" : "1px";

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
      <div className="relative mb-3 min-w-0 rounded-card border-2 border-ink bg-surface-raised px-3 py-2 text-small text-fg">
        <span aria-hidden className="absolute -left-[9px] bottom-3 h-4 w-4 rotate-45 border-b-2 border-l-2 border-ink bg-surface-raised" />
        <span className="relative block">{children}</span>
      </div>
    </div>
  );
}
