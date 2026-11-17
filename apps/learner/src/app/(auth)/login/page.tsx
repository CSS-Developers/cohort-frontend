"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Field, Input, useT } from "@cohort/ui";
import { api, fieldError } from "@/lib/api";
import { signIn } from "@/lib/session";
import { checkCode, checkContact, checkRequired, collect, focusFirst } from "@/lib/validate";
import { DemoCode, OtpField, PasswordField } from "@/components/auth/fields";

export default function LoginPage() {
  const t = useT();
  const qc = useQueryClient();
  const router = useRouter();
  const app = api.capabilities.twoFactor === "totp";
  const [contact, setContact] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [needOtp, setNeedOtp] = React.useState(false);
  const [demo, setDemo] = React.useState<string>();
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const fe = (f: string) => (errors[f] ? t(errors[f]!) : undefined);

  const login = useMutation({
    mutationFn: () => api.login(contact.trim(), password, needOtp ? otp : undefined),
    onSuccess: (r) => {
      signIn(r, qc);
      router.replace(r.user.onboarded ? "/" : "/onboarding");
    },
    onError: (e) => {
      const fx = fieldError(e);
      if (fx.code === "TWO_FACTOR_REQUIRED") {
        setNeedOtp(true);
        setDemo(fx.details?.demo_code as string | undefined);
        setFormError(null);
        return;
      }
      setFormError(fx.message);
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = collect({
      contact: checkContact(contact),
      password: checkRequired(password, "validation.passwordRequired"),
      otp: needOtp ? checkCode(otp, app) : null,
    });
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return focusFirst(found, ["contact", "password", "otp"]);
    login.mutate();
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="text-center">
        <h1 className="text-h1">{t("auth.loginTitle")}</h1>
        <p className="mt-1 text-small text-fg-muted">{t("auth.loginIntro")}</p>
      </div>
      <Card className="p-5 sm:p-6">
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <Field id="contact" label={t("auth.emailOrPhone")} error={fe("contact")}>
            {(p) => <Input {...p} autoComplete="username" placeholder={t("placeholders.contact")} value={contact} onChange={(e) => setContact(e.target.value)} />}
          </Field>
          <PasswordField id="password" label={t("auth.password")} autoComplete="current-password" placeholder={t("placeholders.password")} value={password} onChange={setPassword} error={fe("password")} />
          {needOtp && (
            <>
              <p className="text-small">{app ? t("auth.twoFactorPromptApp") : t("auth.twoFactorPrompt")}</p>
              <DemoCode code={demo} />
              <OtpField id="otp" value={otp} onChange={setOtp} app={app} backup={app} error={fe("otp")} />
            </>
          )}
          {formError && (
            <p role="alert" className="text-small text-status-danger">
              {formError}
            </p>
          )}
          <Button type="submit" size="lg" loading={login.isPending}>
            {t("auth.login")}
          </Button>
          <Link href="/reset-password" className="self-center text-small font-semibold underline">
            {t("auth.forgot")}
          </Link>
        </form>
      </Card>
      <p className="text-center text-small">
        {t("auth.noAccount")}{" "}
        <Link href="/signup" className="font-semibold underline">
          {t("auth.signupLink")}
        </Link>
      </p>
    </div>
  );
}
