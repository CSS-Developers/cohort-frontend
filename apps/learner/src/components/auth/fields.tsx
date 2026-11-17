"use client";
import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field, Input, cn, useT } from "@cohort/ui";
import { USE_MOCK } from "@/lib/api";

/** Password with a show/hide toggle (plan M01: "password visibility"). */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
}) {
  const t = useT();
  const [show, setShow] = React.useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      {(p) => (
        <div className="relative">
          <Input {...p} type={show ? "text" : "password"} autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="pr-12" />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t("auth.hidePassword") : t("auth.showPassword")}
            aria-pressed={show}
            className="absolute inset-y-0 right-0 flex min-w-touch items-center justify-center rounded-r-input text-fg-muted hover:text-fg"
          >
            {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      )}
    </Field>
  );
}

/** One-time code: numeric keyboard on phones and SMS autofill. */
/**
 * One-time code. `app`: the code comes from an authenticator app, not a message; with `backup`
 * it also takes a 10-character backup code (accepted at login by the API).
 */
export function OtpField({
  id,
  value,
  onChange,
  error,
  label,
  app = false,
  backup = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  label?: string;
  app?: boolean;
  backup?: boolean;
}) {
  const t = useT();
  return (
    <Field id={id} label={label ?? t("auth.code")} error={error} hint={app ? t(backup ? "auth.appCodeHintBackup" : "auth.appCodeHint") : t("auth.codeHint")}>
      {(p) => (
        <Input
          {...p}
          inputMode={backup ? "text" : "numeric"}
          autoComplete="one-time-code"
          placeholder={t("placeholders.code")}
          maxLength={backup ? 10 : 6}
          value={value}
          onChange={(e) => onChange(backup ? e.target.value.replace(/[^0-9a-zA-Z]/g, "") : e.target.value.replace(/\D/g, ""))}
          className="max-w-[12rem] font-mono text-h3 tracking-[0.4em] placeholder:text-small placeholder:tracking-normal"
        />
      )}
    </Field>
  );
}

/** Mock mode only: show the demo code, since no SMS or email is sent. */
export function DemoCode({ code }: { code?: string }) {
  const t = useT();
  if (!USE_MOCK || !code) return null;
  return (
    <p role="note" className="rounded-input border-[1.5px] border-dashed border-ink bg-brand-secondary/20 px-3 py-2 text-small">
      {t("auth.demoCode", { code })}
    </p>
  );
}

/** Email or phone switch. */
export function ContactSwitch({ value, onChange }: { value: "email" | "sms"; onChange: (v: "email" | "sms") => void }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={t("auth.contactHow")} className="grid grid-cols-2 gap-2">
      {(["email", "sms"] as const).map((c) => (
        <label
          key={c}
          className={cn(
            "flex min-h-touch cursor-pointer items-center justify-center rounded-input border-2 border-ink text-small font-semibold",
            value === c ? "bg-brand-primary/10 text-fg ring-2 ring-inset ring-brand-primary" : "bg-surface-raised hover:bg-surface-sunken",
          )}
        >
          <input type="radio" className="sr-only" name="contact-channel" checked={value === c} onChange={() => onChange(c)} />
          {c === "email" ? t("auth.email") : t("auth.phone")}
        </label>
      ))}
    </div>
  );
}
