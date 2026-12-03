/*
 * Page building blocks in branch A's look (docs/DESIGN_MERGE_PLAN.md): the wordmark, page hero,
 * hero stat, panels, side-rail cards, preview notice and the dark band.
 * No hooks, so server components can use them too.
 */
import * as React from "react";
import { cn } from "./styles";

/** The Cohort mark: a "C" wearing a graduation cap. One colour (currentColor), no background. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="92 40 586 570" fill="currentColor" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} className={className}>
      {title && <title>{title}</title>}
      <path d="M617.3 518.8 L612.0 525.4 L606.3 531.8 L600.4 537.9 L594.3 543.8 L587.9 549.4 L581.3 554.8 L574.4 559.8 L567.4 564.6 L560.2 569.1 L552.8 573.3 L545.2 577.2 L537.5 580.8 L529.6 584.0 L521.6 586.9 L513.5 589.5 L505.3 591.8 L497.0 593.7 L488.6 595.2 L480.2 596.4 L471.8 597.3 L463.3 597.8 L454.8 598.0 L446.3 597.8 L437.8 597.3 L429.3 596.4 L420.9 595.2 L412.5 593.6 L404.2 591.6 L396.0 589.4 L387.9 586.8 L379.9 583.8 L372.1 580.6 L364.4 577.0 L356.8 573.1 L349.4 568.9 L342.2 564.4 L335.2 559.6 L328.4 554.5 L321.8 549.1 L315.4 543.5 L309.3 537.6 L303.4 531.4 L297.7 525.1 L292.4 518.4 L287.3 511.6 L282.5 504.6 L278.0 497.4 L273.8 490.0 L269.9 482.4 L266.3 474.7 L263.1 466.8 L260.1 458.8 L257.6 450.7 L255.3 442.5 L253.4 434.2 L251.8 425.9 L250.6 417.5 L249.7 409.0 L249.2 400.5 L249.0 392.0 L249.2 383.5 L249.7 375.0 L250.6 366.5 L251.8 358.1 L253.4 349.8 L255.3 341.5 L257.6 333.3 L260.1 325.2 L263.1 317.2 L266.3 309.3 L269.9 301.6 L273.8 294.0 L277.9 286.8 L466.2 186.3 L471.8 186.7 L480.2 187.6 L488.6 188.8 L497.0 190.3 L505.3 192.2 L513.5 194.5 L521.6 197.1 L529.6 200.0 L537.5 203.2 L545.2 206.8 L552.8 210.7 L560.2 214.9 L567.4 219.4 L574.4 224.2 L581.3 229.2 L587.9 234.6 L594.3 240.2 L600.4 246.1 L606.3 252.2 L612.0 258.6 L617.3 265.2 L541.7 324.3 L538.8 320.8 L535.8 317.4 L532.6 314.1 L529.4 310.9 L526.0 307.9 L522.4 305.1 L518.8 302.4 L515.0 299.8 L511.2 297.4 L507.2 295.2 L503.2 293.1 L499.0 291.2 L494.8 289.5 L490.6 287.9 L486.2 286.5 L481.9 285.3 L477.4 284.3 L473.0 283.5 L468.5 282.8 L463.9 282.4 L459.4 282.1 L454.9 282.0 L450.3 282.1 L445.8 282.4 L441.3 282.9 L436.8 283.5 L432.3 284.4 L427.9 285.4 L423.5 286.6 L419.2 288.0 L414.9 289.6 L410.7 291.3 L406.6 293.2 L402.6 295.3 L398.6 297.5 L394.8 300.0 L391.0 302.5 L387.4 305.2 L383.9 308.1 L380.4 311.1 L377.2 314.3 L374.0 317.5 L371.0 321.0 L368.2 324.5 L365.4 328.1 L362.9 331.9 L360.5 335.7 L358.2 339.7 L356.2 343.7 L354.3 347.8 L352.5 352.0 L351.0 356.3 L349.6 360.6 L348.4 365.0 L347.3 369.4 L346.5 373.9 L345.8 378.4 L345.4 382.9 L345.1 387.5 L345.0 392.0 L345.1 396.5 L345.4 401.1 L345.8 405.6 L346.5 410.1 L347.3 414.6 L348.4 419.0 L349.6 423.4 L351.0 427.7 L352.5 432.0 L354.3 436.2 L356.2 440.3 L358.2 444.3 L360.5 448.3 L362.9 452.1 L365.4 455.9 L368.2 459.5 L371.0 463.0 L374.0 466.5 L377.2 469.7 L380.4 472.9 L383.9 475.9 L387.4 478.8 L391.0 481.5 L394.8 484.0 L398.6 486.5 L402.6 488.7 L406.6 490.8 L410.7 492.7 L414.9 494.4 L419.2 496.0 L423.5 497.4 L427.9 498.6 L432.3 499.6 L436.8 500.5 L441.3 501.1 L445.8 501.6 L450.3 501.9 L454.9 502.0 L459.4 501.9 L463.9 501.6 L468.5 501.2 L473.0 500.5 L477.4 499.7 L481.9 498.7 L486.2 497.5 L490.6 496.1 L494.8 494.5 L499.0 492.8 L503.2 490.9 L507.2 488.8 L511.2 486.6 L515.0 484.2 L518.8 481.6 L522.4 478.9 L526.0 476.1 L529.4 473.1 L532.6 469.9 L535.8 466.6 L538.8 463.2 L541.7 459.7Z"/><path d="M104 244 L366 52 L614 86 L254 278 Z" stroke="currentColor" strokeWidth="10" strokeLinejoin="round"/><path d="M151 262h10v72h-10z"/><circle cx="156" cy="340" r="14"/><path d="M156 346 L196 424 Q198 436 186 436 H126 Q114 436 116 424 Z"/>
    </svg>
  );
}

/** "cohort" wordmark: the mark in brand blue, then the name in the display face. */
export function Wordmark({ className, suffix }: { className?: string; suffix?: string }) {
  return (
    <span className={cn("inline-flex items-center font-display text-[23px] font-bold leading-none tracking-[-0.035em] text-fg", className)}>
      <LogoMark className="mr-[0.3em] h-[1.3em] w-auto shrink-0 -translate-y-[0.06em] text-brand-primary" />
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
