/*
 * §18.4 display components with no hooks and no "use client", so server components
 * (the no-JavaScript landing page, §19.1) can use them too: Avatar and Accordion.
 * Build Mode look: no outlines, tonal fills, 10px corners on small tiles, soft card shadow.
 */
import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "./styles";

/* ---------- Avatar ---------- */

/** "Ama Owusu" → "AO", "kwame_a" → "KA". At most two letters; "?" when there is nothing to use. */
export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}

export type AvatarSize = "sm" | "md" | "lg" | "xl";
const avatarSizes: Record<AvatarSize, string> = {
  sm: "h-8 w-8 text-caption",
  md: "h-9 w-9 text-small",
  lg: "h-10 w-10 text-small",
  xl: "h-12 w-12 text-small",
};

/**
 * Initials tile, or the photo when there is one.
 * `tone="brand"` marks the learner's own row (white on teal, 5.1:1); "muted" is everyone else.
 * Decorative by default, because the name is almost always written beside it;
 * pass `labelled` when the avatar stands alone.
 */
export function Avatar({
  name,
  src,
  size = "md",
  tone = "brand",
  shape = "tile",
  labelled = false,
  className,
}: {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  tone?: "brand" | "muted";
  shape?: "tile" | "round";
  labelled?: boolean;
  className?: string;
}) {
  const a11y = labelled ? { role: "img", "aria-label": name } : { "aria-hidden": true as const };
  return (
    <span
      {...a11y}
      className={cn(
        "relative flex shrink-0 select-none items-center justify-center overflow-hidden font-mono font-semibold",
        shape === "tile" ? "rounded-input" : "rounded-pill",
        tone === "brand" ? "bg-brand-primary text-brand-on" : "bg-fg/[0.08] text-fg-muted",
        avatarSizes[size],
        className,
      )}
    >
      {initials(name)}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- tiny image; data saver hides it (§21.3) and the initials underneath show instead
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" />
      )}
    </span>
  );
}

/* ---------- Accordion ---------- */

/**
 * Accordion (§18.4) on native <details>, so it opens with the keyboard, works with screen readers
 * and needs no JavaScript (§21.3). Items open independently.
 */
export function Accordion({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex flex-col overflow-hidden rounded-card bg-surface-raised p-1.5 shadow-card", className)}>{children}</div>;
}

export function AccordionItem({
  title,
  meta,
  defaultOpen,
  children,
  className,
}: {
  title: React.ReactNode;
  /** Short text on the right of the title, e.g. "3 units" or a status chip. */
  meta?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details open={defaultOpen} className={cn("group rounded-tile open:bg-fg/[0.03]", className)}>
      <summary
        className={cn(
          "flex min-h-touch cursor-pointer list-none items-center gap-3 rounded-tile px-3.5 py-2.5 text-body font-semibold text-fg transition-colors [&::-webkit-details-marker]:hidden",
          "hover:bg-fg/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-primary",
        )}
      >
        <span className="min-w-0 flex-1">{title}</span>
        {meta && <span className="shrink-0 text-small font-normal text-fg-muted">{meta}</span>}
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="px-3.5 pb-4 pt-1 text-body text-fg">{children}</div>
    </details>
  );
}
