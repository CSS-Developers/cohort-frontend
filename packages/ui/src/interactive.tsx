"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/* Interactive primitives. Imported directly by client screens so the
   server-rendered marketing pages never pull them into their bundle. */

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="ui-switch"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="ui-switch-track" aria-hidden="true" />
      <span>{checked ? "On" : "Off"}</span>
    </button>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className = "",
}: {
  tabs: Array<{ id: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={`ui-tabs ${className}`.trim()} role="tablist" aria-label={label}>
      {tabs.map(tab => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Dialog({
  open,
  title,
  children,
  onClose,
  actions,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  actions?: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ui-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={event => event.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
        {actions ? <div className="ui-dialog-actions">{actions}</div> : null}
      </div>
    </div>
  );
}

type Toast = { id: number; message: string; tone: "success" | "error" | "neutral" };

const ToastContext = createContext<{ push: (message: string, tone?: Toast["tone"]) => void }>({
  push: () => undefined,
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, tone: Toast["tone"] = "neutral") => {
    setToasts(current => [...current, { id: Date.now() + Math.random(), message, tone }]);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = window.setTimeout(() => setToasts(current => current.slice(1)), 4200);
    return () => window.clearTimeout(timer);
  }, [toasts]);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="ui-toast-region" role="status" aria-live="polite">
        {toasts.map(toast => (
          <div key={toast.id} className={`ui-toast ui-toast--${toast.tone}`}>
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function Accordion({ items }: { items: Array<{ id: string; title: string; content: ReactNode }> }) {
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  return (
    <div className="ui-accordion">
      {items.map(item => {
        const expanded = open === item.id;
        return (
          <div key={item.id} className="ui-accordion-item">
            <button
              type="button"
              className="ui-accordion-trigger"
              aria-expanded={expanded}
              aria-controls={`${item.id}-panel`}
              onClick={() => setOpen(expanded ? null : item.id)}
            >
              {item.title}
              <span aria-hidden="true">{expanded ? "−" : "+"}</span>
            </button>
            {expanded ? (
              <div id={`${item.id}-panel`} className="ui-accordion-panel">
                {item.content}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ui-dialog-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="ui-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          background: "var(--surface-raised)",
          borderLeft: "1px solid var(--border-default)",
          height: "100%",
          marginLeft: "auto",
          maxWidth: 420,
          overflowY: "auto",
          padding: 24,
          width: "100%",
        }}
        onClick={event => event.stopPropagation()}
      >
        <h2>{title}</h2>
        {children}
      </aside>
    </div>
  );
}

export function OTPInput({
  value,
  onChange,
  length = 6,
  label = "Verification code",
}: {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  label?: string;
}) {
  return (
    <div className="ui-otp" role="group" aria-label={label}>
      {Array.from({ length }).map((_, index) => (
        <input
          key={index}
          className="ui-input ui-otp-cell"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`${label} digit ${index + 1}`}
          maxLength={1}
          value={value[index] ?? ""}
          onChange={event => {
            const digits = (value.split("") as string[]).slice(0, length);
            digits[index] = event.target.value.replace(/\D/g, "").slice(-1);
            onChange(digits.join("").trimEnd());
            const next = event.target.parentElement?.children[index + 1] as HTMLInputElement | undefined;
            next?.focus();
          }}
        />
      ))}
    </div>
  );
}
