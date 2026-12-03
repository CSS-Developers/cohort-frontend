"use client";
/*
 * Minimal §18.4 components so the app shells and screens can be built today.
 * Owner of the full library is Johnson (M00). Keep the same names and props
 * when replacing these with the shadcn/ui-based versions.
 */
import * as React from "react";
import { Check, Copy, Loader2, RefreshCw, WifiOff, X, XCircle } from "lucide-react";
import { buttonClasses, cn, type ButtonSize, type ButtonVariant } from "./styles";
import { Kobi, type KobiPose } from "./mascot";

/* ---------- Basics ---------- */

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={buttonClasses(variant, size, cn("disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:active:translate-y-0", className))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function IconButton({
  label,
  className,
  children,
  ...rest
}: React.ComponentPropsWithRef<"button"> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex min-h-touch min-w-touch items-center justify-center rounded-input text-fg transition-colors hover:bg-surface-sunken active:scale-95",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-card bg-surface-raised p-4 shadow-card", className)} {...rest} />;
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "brand";
/*
 * Status tags (Build Mode): small 6px corners, a tinted fill and coloured text, no outline.
 * Colour always comes with an icon or words (§18.1). Gold is kept for XP, so "brand" is cobalt.
 */
const toneBg: Record<Tone, string> = {
  neutral: "bg-fg/[0.06] text-fg-muted",
  success: "bg-status-success/10 text-status-success",
  warning: "bg-caution/15 text-status-warning",
  danger: "bg-status-danger/10 text-status-danger",
  info: "bg-brand-primary/10 text-brand-primary",
  brand: "bg-brand-primary/10 text-brand-primary",
};

export function Chip({ tone = "neutral", icon, children, className }: { tone?: Tone; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-1 text-caption font-semibold leading-none", toneBg[tone], className)}>
      {icon && <span className="inline-flex">{icon}</span>}
      {children}
    </span>
  );
}

/* ---------- Forms ---------- */

export function Field({
  label,
  hint,
  error,
  children,
  id,
}: {
  label: string;
  hint?: string;
  error?: string;
  id: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode;
}) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-small font-bold text-fg">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint && (
        <p id={`${id}-hint`} className="text-caption text-fg-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1 text-caption text-status-danger">
          <XCircle className="h-3.5 w-3.5" aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}

// Filled inputs (Build Mode): a flat tonal fill with no outline, underline or lip. Fields are always
// labelled, and focus gets a 2px cobalt ring; errors get a 2px danger ring.
const inputBase =
  "w-full appearance-none rounded-input border-0 bg-fg/[0.07] px-3.5 text-body text-fg placeholder:text-fg-muted transition-[box-shadow,background-color] duration-150 " +
  "hover:bg-fg/[0.1] focus:bg-fg/[0.04] focus:outline-none focus:shadow-[0_0_0_2px_rgb(var(--brand-primary))] aria-[invalid=true]:shadow-[0_0_0_2px_rgb(var(--status-danger))] disabled:opacity-60";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(inputBase, "min-h-[48px]", className)} {...rest} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cn(inputBase, "py-2", className)} {...rest} />;
  },
);

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, ...rest },
  ref,
) {
  return <select ref={ref} className={cn(inputBase, "select-chevron min-h-[48px] pr-10", className)} {...rest} />;
});

export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  id: string;
}) {
  return (
    <label htmlFor={id} className="flex min-h-touch cursor-pointer items-center justify-between gap-3 text-small text-fg">
      <span>{label}</span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-8 w-14 shrink-0 rounded-pill transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary",
          checked ? "bg-brand-primary" : "bg-control/45",
        )}
      >
        <span
          className={cn(
            "absolute left-0 top-1 h-6 w-6 rounded-pill bg-white transition-transform",
            checked ? "translate-x-[28px]" : "translate-x-1",
          )}
        />
      </button>
    </label>
  );
}

/* ---------- Layout ---------- */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: {
  tabs: Array<{ value: T; label: string; icon?: React.ReactNode }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const refs = React.useRef<Array<HTMLButtonElement | null>>([]);
  function onKey(e: React.KeyboardEvent, i: number) {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + tabs.length) % tabs.length;
    const t = tabs[next];
    if (t) {
      onChange(t.value);
      refs.current[next]?.focus();
    }
  }
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-1 rounded-tile bg-surface-sunken p-1", className)}>
      {tabs.map((t, i) => (
        <button
          key={t.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          role="tab"
          id={`tab-${t.value}`}
          aria-selected={value === t.value}
          aria-controls={`panel-${t.value}`}
          tabIndex={value === t.value ? 0 : -1}
          onKeyDown={(e) => onKey(e, i)}
          onClick={() => onChange(t.value)}
          className={cn(
            "inline-flex min-h-touch flex-1 items-center justify-center gap-2 rounded-input px-3 text-small font-bold transition-colors",
            value === t.value ? "bg-surface-raised text-brand-primary" : "text-fg-muted hover:text-fg",
          )}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  side,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  side?: "left" | "right";
}) {
  const titleId = React.useId();
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      onClick={(event) => {
        if (!side || event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX >= bounds.right) event.currentTarget.close();
      }}
      className={cn(
        "border-0 bg-surface-raised p-0 text-fg shadow-overlay backdrop:bg-black/50",
        side ? "fixed inset-y-0 m-0 h-dvh max-h-none max-w-full overflow-y-auto" : "w-[min(92vw,480px)] rounded-card",
        side === "left" && "left-0 right-auto w-72",
        side === "right" && "left-auto right-0 w-full sm:w-[380px]",
      )}
    >
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <h2 id={titleId} className="text-h3">
          {title}
        </h2>
        <IconButton label="Close" onClick={() => ref.current?.close()}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
      <div className="p-5">{children}</div>
      {footer && <div className="flex justify-end gap-3 px-5 pb-5 pt-2">{footer}</div>}
    </dialog>
  );
}

/* ---------- Learning ---------- */

/** `framed` is the taller bar for cards; learning-screen headers use the thin bar (§17.3 #3). */
export function ProgressBar({ value, label, className, framed = true }: { value: number; label: string; className?: string; framed?: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("w-full overflow-hidden rounded-[3px] bg-surface-sunken", framed ? "h-2.5" : "h-1.5", className)}
    >
      {/* Build Mode bar: slim and square-ended. */}
      <div className="h-full rounded-[3px] bg-brand-primary transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }}>
        <div className="grow-x h-full w-full rounded-[3px] bg-brand-primary" />
      </div>
    </div>
  );
}

/**
 * Lesson callout, Build Mode: a quiet block with a solid tag in the style of compiler output
 * (TIP / WARN / KEY). No tinted panel, no side stripe; the tag alone carries the kind.
 */
export function Callout({ kind = "tip", title, children }: { kind?: "tip" | "warning" | "key"; title?: string; children: React.ReactNode }) {
  const map = {
    tip: { tag: "tip", tone: "bg-brand-primary text-brand-on", label: "Tip" },
    warning: { tag: "warn", tone: "bg-caution text-[#1F1500]", label: "Warning" },
    key: { tag: "key", tone: "bg-status-success text-surface-base", label: "Key point" },
  }[kind];
  return (
    <aside aria-label={title ?? map.label} className="my-6 flex gap-3 rounded-tile bg-fg/[0.04] px-4 py-3.5">
      <span aria-hidden className={cn("mt-[3px] h-fit shrink-0 rounded-[5px] px-1.5 py-px font-mono text-caption font-semibold uppercase tracking-[0.04em]", map.tone)}>
        {map.tag}
      </span>
      <div className="min-w-0 text-body text-fg">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </aside>
  );
}

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="group relative my-4 overflow-hidden rounded-tile bg-surface-sunken">
      <div className="flex items-center justify-between bg-fg/[0.04] px-3">
        <span className="font-mono text-caption text-fg-muted">{language ?? "code"}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex min-h-touch items-center gap-1 rounded-input px-2 text-caption font-bold text-fg-muted hover:text-fg"
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre tabIndex={0} className="overflow-x-auto p-3 font-mono text-code text-fg focus-visible:-outline-offset-2">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* ---------- Data and states (§19.4) ---------- */

/** A placeholder block with a soft light sweep (static with reduced motion or Data Saver). */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden className={cn("skeleton rounded-input", className)} style={style} />;
}

/** Lines of text; the last one is shorter, like a real paragraph. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-3.5" style={{ width: i === lines - 1 && lines > 1 ? "62%" : `${96 - i * 4}%` }} />
      ))}
    </div>
  );
}

/** A card shaped like the panels it stands in for: label, heading, lines and an optional action. */
export function SkeletonCard({ lines = 3, action = false, media = false, className }: { lines?: number; action?: boolean; media?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn("flex flex-col gap-4 rounded-card bg-surface-raised p-5 shadow-card", className)}>
      <div className="flex items-center gap-3">
        {media && <Skeleton className="h-11 w-11 shrink-0 rounded-tile" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      </div>
      <SkeletonText lines={lines} />
      {action && <Skeleton className="mt-1 h-11 w-36 rounded-input" />}
    </div>
  );
}

/** Rows of a list or table: avatar, two lines and a trailing value. */
export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("flex flex-col gap-1 rounded-card bg-surface-raised p-2 shadow-card", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-tile px-3 py-3" style={{ opacity: 1 - i * 0.12 }}>
          <Skeleton className="h-9 w-9 shrink-0 rounded-pill" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3.5" style={{ width: `${70 - (i % 3) * 12}%` }} />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}

/** A whole page while its data loads: eyebrow, title, lede, then a grid of cards. */
export function SkeletonPage({ cards = 3, className }: { cards?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("flex w-full flex-col gap-6", className)}>
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-9 w-[min(420px,80%)]" />
        <Skeleton className="h-4 w-[min(560px,90%)]" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <SkeletonCard key={i} lines={i % 2 ? 2 : 3} action={i === 0} media />
        ))}
      </div>
    </div>
  );
}

/** Kobi on a soft stage: the mascot carries the mood of empty, locked and error screens. */
function MascotStage({ pose }: { pose: KobiPose; tone?: "brand" | "danger" }) {
  return (
    <span aria-hidden className="rise-in relative flex h-36 w-36 items-center justify-center">
      <Kobi pose={pose} size={136} decorative className="relative" />
    </span>
  );
}

export function EmptyState({
  title,
  body,
  action,
  illustration,
  mascot,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  illustration?: React.ReactNode;
  /** Show Kobi in this pose (learner app). Takes the place of `illustration`. */
  mascot?: KobiPose;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      {mascot ? <MascotStage pose={mascot} /> : illustration}
      <h3 className="rise-in max-w-md font-display text-h2 text-fg" style={{ "--i": 1 } as React.CSSProperties}>
        {title}
      </h3>
      {body && (
        <p className="rise-in max-w-sm text-body text-fg-muted" style={{ "--i": 2 } as React.CSSProperties}>
          {body}
        </p>
      )}
      {action && (
        <div className="rise-in mt-2" style={{ "--i": 3 } as React.CSSProperties}>
          {action}
        </div>
      )}
    </div>
  );
}

export function ErrorState({ message, onRetry, mascot }: { message: string; onRetry?: () => void; mascot?: KobiPose }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      {mascot ? <MascotStage pose={mascot} tone="danger" /> : <XCircle className="h-8 w-8 text-status-danger" aria-hidden />}
      <p className={cn("max-w-sm text-fg", mascot ? "text-body font-semibold" : "text-small")}>{message}</p>
      {onRetry && (
        <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function OfflineBanner({ message }: { message: string }) {
  return (
    <div role="status" className="flex items-center gap-2 bg-status-warning/15 px-4 py-2 text-small text-fg">
      <WifiOff className="h-4 w-4 shrink-0 text-status-warning" aria-hidden />
      {message}
    </div>
  );
}

export function StatTile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-1">
      <span className="text-caption font-bold uppercase tracking-[0.06em] text-fg-muted">{label}</span>
      <span className="text-h1 text-fg">{value}</span>
      {sub && <span className="text-caption text-fg-muted">{sub}</span>}
    </Card>
  );
}

/* ---------- Page structure (branch A's pattern, see docs/DESIGN_MERGE_PLAN.md) ---------- */

/** Monospace section label above a title, e.g. "LEARNER HOME · TUE 17 NOV". Caption size (§18.2). */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("font-mono text-caption font-semibold uppercase tracking-[0.06em] text-fg-muted", className)}>{children}</p>;
}

/** Highlights a word in a title with the brand colour (both themes pass AA). */
export function Accent({ children }: { children: React.ReactNode }) {
  return <span className="text-brand-primary">{children}</span>;
}

/**
 * Screen header: label, title, optional one-line intro and a slot on the right (actions or Kobi).
 * Title stays at the §18.2 H1 size so the work starts on the first screen (§17.3 #1).
 */
export function PageHeader({
  eyebrow,
  title,
  intro,
  aside,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  intro?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="text-h1 text-fg">{title}</h1>
        {intro && <p className="text-small text-fg-muted">{intro}</p>}
      </div>
      {aside}
    </header>
  );
}
