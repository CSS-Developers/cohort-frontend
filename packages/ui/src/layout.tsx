/*
 * Page building blocks in branch A's look (docs/DESIGN_MERGE_PLAN.md): the wordmark, page hero,
 * hero stat, panels, side-rail cards, preview notice and the dark band.
 * No hooks, so server components can use them too.
 */
import * as React from "react";
import { cn } from "./styles";

/**
 * The official Cohort logo (a "C" with a swoosh, wearing a graduation cap), from the brand file
 * at /brand/cohort-mark.png. The file's own shape is used as a mask, so the mark takes the text
 * colour: white on dark, cobalt on light. Size it with a height class; the width follows.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <span
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn("inline-block aspect-[603/640] shrink-0 bg-current", className)}
      style={{ WebkitMask: "url(/brand/cohort-mark.png) center / contain no-repeat", mask: "url(/brand/cohort-mark.png) center / contain no-repeat" }}
    />
  );
}

/** "cohort" wordmark: the mark in brand blue, then the name in the display face. */
export function Wordmark({ className, suffix }: { className?: string; suffix?: string }) {
  return (
    <span className={cn("inline-flex items-center font-display text-[23px] font-bold leading-none tracking-[-0.035em] text-fg", className)}>
      <LogoMark className="mr-[0.28em] h-[1.35em] -translate-y-[0.08em] text-brand-primary" />
      cohort
      {suffix && <span className="ml-1 rounded-pill bg-surface-sunken px-2 py-0.5 text-caption font-bold uppercase tracking-[0.06em] text-fg-muted">{suffix}</span>}
    </span>
  );
}

/** Monospace label, e.g. "CERTIFICATION // READINESS". Caption size (§18.2), not A's 10px. */
const monoTone = { muted: "text-fg-muted", inverse: "text-inverse-label", amber: "text-amber", brand: "text-brand-primary" } as const;

export function MonoLabel({
  children,
  className,
  as: Tag = "p",
  tone = "muted",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "p" | "span" | "h2" | "h3";
  /** Colour goes through this prop, not className, so it never fights the default. */
  tone?: keyof typeof monoTone;
}) {
  return <Tag className={cn("font-mono text-caption font-semibold uppercase tracking-[0.06em]", monoTone[tone], className)}>{children}</Tag>;
}

/**
 * Page hero: label, a two-line headline whose second line is teal, a short intro, and an optional
 * aside (Kobi, a stat card). Smaller than A's 48–86px so the work still starts on the first screen
 * (§17.3 #1); "md" is for dense screens such as settings and staff pages.
 */
export function PageHero({
  eyebrow,
  lead,
  accent,
  lede,
  actions,
  aside,
  size = "lg",
  className,
}: {
  eyebrow?: React.ReactNode;
  lead: React.ReactNode;
  accent?: React.ReactNode;
  lede?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  size?: "lg" | "md";
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-6 pb-6 pt-2 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <MonoLabel>{eyebrow}</MonoLabel>}
        <h1
          className={cn(
            "mt-2 font-display font-bold text-fg [text-wrap:balance]",
            size === "lg"
              ? "text-[clamp(1.875rem,4vw,3rem)] leading-[1.05] tracking-[-0.025em]"
              : "text-[clamp(1.625rem,3vw,2.25rem)] leading-[1.1] tracking-[-0.02em]",
          )}
        >
          {lead}
          {accent && (
            <>
              <br />
              <span className="text-brand-primary">{accent}</span>
            </>
          )}
        </h1>
        {lede && <p className="mt-3 max-w-[36rem] text-body text-fg-muted">{lede}</p>}
        {actions && <div className="mt-5 flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {aside && <div className="flex shrink-0 items-end gap-4">{aside}</div>}
    </header>
  );
}

/** Stat card beside a hero, e.g. "GATE LOCKED · 0% · 0 of 3 conditions met". */
export function HeroStat({
  label,
  value,
  unit,
  note,
  tone = "wash",
  children,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  unit?: React.ReactNode;
  note?: React.ReactNode;
  tone?: "wash" | "amber" | "plain";
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-[190px] flex-col gap-1 rounded-card p-5",
        tone === "wash" && "bg-wash",
        tone === "amber" && "bg-brand-secondary/15",
        tone === "plain" && "bg-surface-sunken",
      )}
    >
      <MonoLabel as="span">{label}</MonoLabel>
      <span className="mt-2 font-display text-[44px] font-bold leading-none tracking-[-0.03em] text-fg">
        {value}
        {unit && <span className="ml-0.5 text-h3 font-semibold tracking-normal text-fg-muted">{unit}</span>}
      </span>
      {note && <span className="text-small text-fg-muted">{note}</span>}
      {children}
    </div>
  );
}

/** White panel with a hairline (A's dashboard-panel). Flat, per §18.3. */
export function Panel({ className, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("rounded-card bg-surface-raised p-5 sm:p-6 shadow-card", className)} {...rest} />;
}

/** Panel top row: mono label on the left, an action (usually a link) on the right. */
export function PanelHeading({ label, action, className }: { label: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <MonoLabel as="h2">{label}</MonoLabel>
      {action}
    </div>
  );
}

/** Teal text link with an arrow slot, for panel and rail actions. */
export const linkAction = "inline-flex min-h-touch items-center gap-1 text-small font-semibold text-brand-primary hover:underline";

/** Side-rail card: label, optional amber status or big number, short text and an action. */
export function RailCard({
  label,
  status,
  number,
  numberSuffix,
  children,
  action,
}: {
  label: React.ReactNode;
  status?: React.ReactNode;
  number?: React.ReactNode;
  numberSuffix?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-card bg-surface-raised p-4 shadow-card">
      <MonoLabel as="h2">{label}</MonoLabel>
      {status && <p className="mt-3 text-small font-semibold uppercase text-amber">{status}</p>}
      {number !== undefined && (
        <p className="mt-3 font-display text-[40px] font-bold leading-none tracking-[-0.03em] text-fg">
          {number}
          {numberSuffix && <span className="ml-0.5 text-h3 font-semibold tracking-normal text-fg-muted">{numberSuffix}</span>}
        </p>
      )}
      {children && <div className="mt-2 text-small text-fg-muted">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
    </section>
  );
}

/** "PREVIEW MODE" notice for screens whose actions are simulated (plan: no mock shown as real). */
export function PreviewNotice({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div role="note" className={cn("flex flex-col gap-2 rounded-tile bg-amber/10 p-4 sm:flex-row sm:items-start sm:gap-4", className)}>
      <MonoLabel as="span" tone="amber" className="shrink-0 pt-0.5">
        {label}
      </MonoLabel>
      <p className="text-small text-fg">{children}</p>
    </div>
  );
}

/**
 * Hero band ("continue learning"): deep teal with a faint graph-paper grid on the right.
 * Pair with buttonClasses("inverse").
 */
export function InverseBand({ className, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("band-grid relative overflow-hidden rounded-card bg-inverse p-5 text-inverse-fg sm:p-7", className)} {...rest} />;
}
