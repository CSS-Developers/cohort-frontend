/*
 * Page building blocks in branch A's look (docs/DESIGN_MERGE_PLAN.md): the wordmark, page hero,
 * hero stat, panels, side-rail cards, preview notice and the dark band.
 * No hooks, so server components can use them too.
 */
import * as React from "react";
import { cn } from "./styles";

/** "COHORT //" wordmark. */
export function Wordmark({ className, suffix }: { className?: string; suffix?: string }) {
  return (
    <span className={cn("inline-flex items-baseline text-[20px] font-extrabold leading-none tracking-[-0.06em] text-fg", className)}>
      COHORT
      <span aria-hidden className="ml-1 font-mono text-[13px] font-normal tracking-normal text-brand-primary">//</span>
      {suffix && <span className="ml-2 font-mono text-caption font-normal uppercase tracking-[0.08em] text-fg-muted">{suffix}</span>}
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
  return <Tag className={cn("font-mono text-caption uppercase tracking-[0.08em]", monoTone[tone], className)}>{children}</Tag>;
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
            "mt-3 font-bold text-fg [text-wrap:balance]",
            size === "lg"
              ? "text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[0.98] tracking-[-0.055em]"
              : "text-[clamp(1.875rem,3.2vw,2.5rem)] leading-[1.02] tracking-[-0.045em]",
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
        {lede && <p className="mt-4 max-w-[36rem] text-body text-fg-muted">{lede}</p>}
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
        "flex min-w-[190px] flex-col gap-1 rounded-card border p-5",
        tone === "wash" && "border-brand-primary/25 bg-wash",
        tone === "amber" && "border-amber/30 bg-amber/10",
        tone === "plain" && "border-ink bg-surface-raised",
      )}
    >
      <MonoLabel as="span">{label}</MonoLabel>
      <span className="mt-2 text-[44px] font-bold leading-none tracking-[-0.06em] text-fg">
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
  return <section className={cn("rounded-card border border-ink bg-surface-raised p-5 sm:p-6", className)} {...rest} />;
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
    <section className="flex flex-col rounded-card border border-ink bg-surface-raised p-4">
      <MonoLabel as="h2">{label}</MonoLabel>
      {status && <p className="mt-3 font-mono text-small uppercase text-amber">{status}</p>}
      {number !== undefined && (
        <p className="mt-3 text-[40px] font-bold leading-none tracking-[-0.07em] text-fg">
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
    <div role="note" className={cn("flex flex-col gap-2 rounded-card border border-amber/40 bg-amber/10 p-4 sm:flex-row sm:items-start sm:gap-4", className)}>
      <MonoLabel as="span" tone="amber" className="shrink-0 pt-0.5">
        {label}
      </MonoLabel>
      <p className="text-small text-fg">{children}</p>
    </div>
  );
}

/** Dark band (A's "continue learning" card). Pair with buttonClasses("inverse"). */
export function InverseBand({ className, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("rounded-card bg-inverse p-5 text-inverse-fg sm:p-7", className)} {...rest} />;
}
