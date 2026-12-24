"use client";
/*
 * §18.4 overlay components: Tooltip and Toast. Build Mode look: no outlines, the overlay shadow
 * §18.3 allows for things that float above the page, and status shown with an icon and words.
 */
import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useT } from "./i18n";
import { IconButton } from "./primitives";
import { cn } from "./styles";

/* ---------- Tooltip ---------- */

/**
 * Short hint for an icon or a value, shown on hover and on keyboard focus.
 * WCAG 1.4.13: it can be hovered without vanishing and dismissed with Escape.
 * Phones have no hover, so never put anything a learner needs only in a tooltip;
 * an icon-only button still needs its own aria-label.
 */
export function Tooltip({
  content,
  side = "top",
  children,
  className,
}: {
  content: React.ReactNode;
  side?: "top" | "bottom";
  /** One focusable element, e.g. an IconButton. It gets aria-describedby. */
  children: React.ReactElement<{ "aria-describedby"?: string }>;
  className?: string;
}) {
  const id = React.useId();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const describedBy = [children.props["aria-describedby"], id].filter(Boolean).join(" ");
  return (
    <span
      className={cn("relative inline-flex", className)}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {React.cloneElement(children, { "aria-describedby": describedBy })}
      {/* The padding bridges the gap to the trigger, so the pointer can move onto the tip. */}
      <span
        role="tooltip"
        id={id}
        className={cn("absolute left-1/2 z-50 -translate-x-1/2", side === "top" ? "bottom-full pb-2" : "top-full pt-2", !open && "hidden")}
      >
        <span className="block w-max max-w-[16rem] rounded-input bg-inverse px-2.5 py-1.5 text-caption font-semibold text-inverse-fg shadow-overlay">{content}</span>
      </span>
    </span>
  );
}

/* ---------- Toast ---------- */

export type ToastTone = "success" | "info" | "warning" | "danger";
export interface ToastInput {
  title: string;
  body?: string;
  tone?: ToastTone;
  /** Milliseconds before it closes. Danger toasts stay until closed. Default 5000. */
  duration?: number;
}
interface ToastItem extends ToastInput {
  id: number;
}

const ToastContext = React.createContext<((toast: ToastInput) => void) | null>(null);

/** Shows a short confirmation, e.g. "Draft saved". Needs <ToastProvider> above it. */
export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

const MAX_TOASTS = 3;

/**
 * Holds the toast stack. Put it inside <I18nProvider>.
 * The live region exists before any toast so screen readers announce each one (polite).
 * Toasts confirm what happened; a failure the learner must act on also belongs on the page.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const next = React.useRef(0);

  const push = React.useCallback((toast: ToastInput) => {
    const id = ++next.current;
    setToasts((list) => [...list, { ...toast, id }].slice(-MAX_TOASTS));
  }, []);
  const dismiss = React.useCallback((id: number) => setToasts((list) => list.filter((x) => x.id !== id)), []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {/* Above the phone's bottom bar and its safe area; bottom right from 768px, where the bar goes away. */}
      <div
        role="region"
        aria-live="polite"
        aria-label={t("common.alerts")}
        className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:w-[22rem]"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} dismiss={dismiss} closeLabel={t("common.close")} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// Same tinted tiles as the status chips, so a toast and a chip of one tone look related.
const toastTone: Record<ToastTone, { tile: string; Icon: typeof Info }> = {
  success: { tile: "bg-status-success/10 text-status-success", Icon: CheckCircle2 },
  info: { tile: "bg-brand-primary/10 text-brand-primary", Icon: Info },
  warning: { tile: "bg-caution/15 text-status-warning", Icon: AlertTriangle },
  danger: { tile: "bg-status-danger/10 text-status-danger", Icon: XCircle },
};

function Toast({ toast, dismiss, closeLabel }: { toast: ToastItem; dismiss: (id: number) => void; closeLabel: string }) {
  const { id } = toast;
  const tone = toast.tone ?? "info";
  const duration = tone === "danger" ? null : (toast.duration ?? 5000);
  const onClose = React.useCallback(() => dismiss(id), [dismiss, id]);
  // The timer pauses while the toast is hovered or focused (WCAG 2.2.1).
  const [paused, setPaused] = React.useState(false);
  React.useEffect(() => {
    if (duration === null || paused) return;
    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [duration, paused, onClose]);

  const { tile, Icon } = toastTone[tone];
  return (
    <div
      className="rise-in pointer-events-auto flex items-start gap-3 rounded-card bg-surface-raised p-2 pl-3 shadow-overlay"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span aria-hidden className={cn("mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-input", tile)}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 py-1.5">
        <p className="text-small font-bold text-fg">{toast.title}</p>
        {toast.body && <p className="mt-0.5 text-small text-fg-muted">{toast.body}</p>}
      </div>
      <IconButton label={closeLabel} onClick={onClose} className="shrink-0 text-fg-muted">
        <X className="h-4 w-4" />
      </IconButton>
    </div>
  );
}
