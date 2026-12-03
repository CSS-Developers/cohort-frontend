"use client";
/*
 * Minimal §18.4 components so the app shells and screens can be built today.
 * Owner of the full library is Johnson (M00). Keep the same names and props
 * when replacing these with the shadcn/ui-based versions.
 */
import * as React from "react";
import { AlertTriangle, Check, Copy, Info, Loader2, RefreshCw, WifiOff, X, XCircle } from "lucide-react";
import { buttonClasses, cn, type ButtonSize, type ButtonVariant } from "./styles";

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
      className={buttonClasses(variant, size, cn("disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0", className))}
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
        "inline-flex min-h-touch min-w-touch items-center justify-center rounded-input text-fg hover:bg-surface-sunken",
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
  return <div className={cn("rounded-card border border-ink bg-surface-raised p-4", className)} {...rest} />;
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "brand";
const toneBg: Record<Tone, string> = {
  neutral: "bg-surface-sunken text-fg",
  success: "bg-status-success/15 text-fg",
  warning: "bg-status-warning/15 text-fg",
  danger: "bg-status-danger/15 text-fg",
  info: "bg-status-info/15 text-fg",
  brand: "bg-brand-secondary text-brand-on-secondary",
};
const toneIcon: Record<Tone, string> = {
  neutral: "text-fg-muted",
  success: "text-status-success",
  warning: "text-status-warning",
  danger: "text-status-danger",
  info: "text-status-info",
  brand: "text-brand-on-secondary",
};

/**
 * Chip. Status chips always carry an icon and a word, never colour alone (§18.1).
 * The word uses body text colour so small text keeps 4.5:1 contrast on the tint;
 * the icon carries the status colour. 6px corners per §18.3 ("6px inputs and chips").
 * The brand tone is a highlight (§18.1 brand-secondary role): yellow with dark text.
 */
export function Chip({ tone = "neutral", icon, children, className }: { tone?: Tone; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-input border border-ink px-2 py-0.5 text-caption font-semibold",
        toneBg[tone],
        className,
      )}
    >
      {icon && <span className={cn("inline-flex", toneIcon[tone])}>{icon}</span>}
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
      <label htmlFor={id} className="text-small font-medium text-fg">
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

// Inputs use surface-sunken, the role §18.1 gives inputs, with a >= 3:1 control outline (WCAG 1.4.11).
const inputBase =
  "w-full rounded-input border border-control bg-surface-sunken px-3 text-small text-fg placeholder:text-fg-muted " +
  "focus:outline focus:outline-2 focus:outline-brand-primary aria-[invalid=true]:border-status-danger";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(inputBase, "min-h-touch", className)} {...rest} />;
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
  return <select ref={ref} className={cn(inputBase, "min-h-touch", className)} {...rest} />;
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
          "relative h-7 w-12 shrink-0 rounded-pill border border-control transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary",
          checked ? "bg-brand-primary" : "bg-surface-sunken",
        )}
      >
        <span
          className={cn(
            "absolute left-0 top-[3px] h-5 w-5 rounded-pill border border-control bg-surface-raised transition-transform",
            checked ? "translate-x-[22px]" : "translate-x-[2px]",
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
    <div role="tablist" aria-label={label} className={cn("flex border-b border-ink", className)}>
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
            "-mb-px inline-flex min-h-touch flex-1 items-center justify-center gap-2 border-b-2 px-3 text-small font-semibold",
            value === t.value ? "border-brand-primary text-fg" : "border-transparent text-fg-muted hover:text-fg",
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
        "border border-ink bg-surface-raised p-0 text-fg shadow-overlay backdrop:bg-black/50",
        side ? "fixed inset-y-0 m-0 h-dvh max-h-none max-w-full overflow-y-auto" : "w-[min(92vw,480px)] rounded-card",
        side === "left" && "left-0 right-auto w-72",
        side === "right" && "left-auto right-0 w-full sm:w-[380px]",
      )}
    >
      <div className="flex items-center justify-between border-b border-ink px-4 py-2">
        <h2 id={titleId} className="text-h3">
          {title}
        </h2>
        <IconButton label="Close" onClick={() => ref.current?.close()}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
      <div className="p-4">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-ink px-4 py-3">{footer}</div>}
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
      className={cn("w-full overflow-hidden rounded-pill bg-surface-sunken", framed ? "h-2" : "h-1.5", className)}
    >
      <div className="h-full rounded-pill bg-brand-primary transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Callout({ kind = "tip", title, children }: { kind?: "tip" | "warning" | "key"; title?: string; children: React.ReactNode }) {
  const map = {
    tip: { tone: "border-l-status-info bg-status-info/10", icon: <Info className="h-4 w-4 text-status-info" aria-hidden />, label: "Tip" },
    warning: { tone: "border-l-status-warning bg-status-warning/10", icon: <AlertTriangle className="h-4 w-4 text-status-warning" aria-hidden />, label: "Warning" },
    key: { tone: "border-l-brand-primary bg-brand-primary/10", icon: <Check className="h-4 w-4 text-brand-primary" aria-hidden />, label: "Key point" },
  }[kind];
  return (
    <aside className={cn("my-4 rounded-card border border-l-4 border-ink p-4", map.tone)}>
      <p className="mb-1 flex items-center gap-2 text-small font-semibold text-fg">
        {map.icon} {title ?? map.label}
      </p>
      <div className="text-body text-fg">{children}</div>
    </aside>
  );
}

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="group relative my-4 overflow-hidden rounded-card border border-ink bg-surface-sunken">
      <div className="flex items-center justify-between border-b border-ink px-3">
        <span className="font-mono text-caption text-fg-muted">{language ?? "code"}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex min-h-touch items-center gap-1 rounded-input px-2 text-caption font-semibold text-fg-muted hover:text-fg"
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

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-input bg-surface-sunken", className)} />;
}

export function EmptyState({
  title,
  body,
  action,
  illustration,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  illustration?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      {illustration}
      <h3 className="text-h3 text-fg">{title}</h3>
      {body && <p className="max-w-sm text-small text-fg-muted">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <XCircle className="h-8 w-8 text-status-danger" aria-hidden />
      <p className="max-w-sm text-small text-fg">{message}</p>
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
      <span className="text-caption text-fg-muted">{label}</span>
      <span className="text-h1 text-fg">{value}</span>
      {sub && <span className="text-caption text-fg-muted">{sub}</span>}
    </Card>
  );
}

/* ---------- Page structure (branch A's pattern, see docs/DESIGN_MERGE_PLAN.md) ---------- */

/** Monospace section label above a title, e.g. "LEARNER HOME · TUE 17 NOV". Caption size (§18.2). */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("font-mono text-caption uppercase tracking-[0.08em] text-fg-muted", className)}>{children}</p>;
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
        <h1 className="text-h1 tracking-tight text-fg">{title}</h1>
        {intro && <p className="text-small text-fg-muted">{intro}</p>}
      </div>
      {aside}
    </header>
  );
}
