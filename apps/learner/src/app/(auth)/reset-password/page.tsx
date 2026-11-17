"use client";
import * as React from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, Field, Input, buttonClasses, useT } from "@cohort/ui";
import { api, fieldError } from "@/lib/api";
import { checkCode, checkContact, checkPassword, collect, focusFirst } from "@/lib/validate";
import { DemoCode, OtpField, PasswordField } from "@/components/auth/fields";

export default function ResetPasswordPage() {
  const t = useT();
  const [step, setStep] = React.useState<"contact" | "code" | "done">("contact");
  const [contact, setContact] = React.useState("");
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [demo, setDemo] = React.useState<string>();
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const fe = (f: string) => (errors[f] ? t(errors[f]!) : undefined);

  const onServerError = (e: unknown) => {
    const fx = fieldError(e);
    if (fx.field) setErrors({ [fx.field === "new_password" ? "password" : fx.field]: fx.message });
    else setFormError(fx.message);
  };
  const send = useMutation({
    mutationFn: () => api.otpSend(contact.includes("@") ? "email" : "sms", contact.trim(), "reset"),
    onSuccess: (r) => {
      setDemo(r.demo_code);
      setFormError(null);
      setStep("code");
    },
    onError: onServerError,
  });
  const reset = useMutation({
    mutationFn: () => api.resetPassword(contact.trim(), code, password),
    onSuccess: () => setStep("done"),
    onError: onServerError,
  });

  function check(found: Record<string, string>, order: string[]) {
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) {
      focusFirst(found, order);
      return false;
    }
    return true;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="text-center">
        <h1 className="text-h1">{t("auth.resetTitle")}</h1>
        {step !== "done" && <p className="mt-1 text-small text-fg-muted">{step === "contact" ? t("auth.resetIntro") : t("auth.codeSent", { to: contact.trim() })}</p>}
      </div>
      <Card className="p-5 sm:p-6">
        {step === "contact" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (check(collect({ contact: checkContact(contact) }), ["contact"])) send.mutate();
            }}
          >
            <Field id="contact" label={t("auth.emailOrPhone")} error={fe("contact")}>
              {(p) => <Input {...p} autoComplete="username" placeholder={t("placeholders.contact")} value={contact} onChange={(e) => setContact(e.target.value)} />}
            </Field>
            {formError && <p role="alert" className="text-small text-status-danger">{formError}</p>}
            <Button type="submit" size="lg" loading={send.isPending}>
              {t("auth.sendCode")}
            </Button>
          </form>
        )}
        {step === "code" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (check(collect({ code: checkCode(code), password: checkPassword(password, contact) }), ["code", "password"])) reset.mutate();
            }}
          >
            <DemoCode code={demo} />
            <OtpField id="code" value={code} onChange={setCode} error={fe("code")} />
            <PasswordField id="password" label={t("auth.newPassword")} hint={t("auth.passwordHint")} autoComplete="new-password" placeholder={t("placeholders.newPassword")} value={password} onChange={setPassword} error={fe("password")} />
            {formError && <p role="alert" className="text-small text-status-danger">{formError}</p>}
            <Button type="submit" size="lg" loading={reset.isPending}>
              {t("auth.setPassword")}
            </Button>
          </form>
        )}
        {step === "done" && (
          <div role="status" className="flex flex-col items-center gap-4 text-center">
            <p className="flex items-center gap-2 text-body font-semibold">
              <CheckCircle2 className="h-5 w-5 text-status-success" aria-hidden /> {t("auth.resetDone")}
            </p>
            <Link href="/login" className={buttonClasses("primary")}>
              {t("auth.login")}
            </Link>
          </div>
        )}
      </Card>
      <p className="text-center text-small">
        <Link href="/login" className="font-semibold underline">
          {t("auth.backToLogin")}
        </Link>
      </p>
    </div>
  );
}
