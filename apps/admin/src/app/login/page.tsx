"use client";
/*
 * Staff sign-in (§9.3, §15.3): password, then a code from an authenticator app. Staff roles must
 * use two-factor; on first sign-in the API returns MFA_SETUP_REQUIRED with a one-time setup token,
 * and the person sets up the app here before signing in. Admin routes only accept tokens issued
 * after the second factor.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Field, Input, useT } from "@cohort/ui";
import { ApiRequestError } from "@cohort/api-client";
import { api, errorMessage, USE_MOCK } from "@/lib/api";

type Step = "password" | "code" | "setup" | "backup";

export default function StaffLogin() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = React.useState<Step>("password");
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [setupToken, setSetupToken] = React.useState("");
  const [qr, setQr] = React.useState<{ uri: string; qr: string } | null>(null);
  const [backup, setBackup] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (USE_MOCK) router.replace("/");
  }, [router]);

  const done = () => {
    void qc.invalidateQueries({ queryKey: ["staff-me"] });
    router.replace("/");
  };

  const signIn = useMutation({
    mutationFn: () => api.login(identifier.trim(), password, step === "code" ? code : undefined),
    onSuccess: done,
    onError: async (e) => {
      setError(null);
      if (e instanceof ApiRequestError && e.code === "TWO_FACTOR_REQUIRED") {
        setCode("");
        setStep("code");
        return;
      }
      if (e instanceof ApiRequestError && e.code === "MFA_SETUP_REQUIRED" && typeof e.details?.setup_token === "string") {
        const token = e.details.setup_token;
        setSetupToken(token);
        try {
          setQr(await api.setupTwoFactorWithToken(token));
          setCode("");
          setStep("setup");
        } catch (err) {
          setError(errorMessage(err));
        }
        return;
      }
      setError(errorMessage(e));
    },
  });

  const confirm = useMutation({
    mutationFn: () => api.confirmTwoFactorWithToken(setupToken, code),
    onSuccess: (r) => {
      setError(null);
      setBackup(r.backup_codes ?? []);
      setStep("backup");
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const codeOk = code.length === 6 || (step === "code" && code.length === 10);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-12">
      <div className="flex items-center gap-2">
        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-input border border-ink bg-brand-secondary text-small font-semibold text-brand-on-secondary">
          C
        </span>
        <span className="text-small font-semibold">
          {t("shell.appName")} <span className="font-normal text-fg-muted">Staff</span>
        </span>
      </div>
      <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{step === "setup" ? t("login.setupTitle") : step === "backup" ? t("login.backupTitle") : t("login.title")}</h1>
      <Card className="flex flex-col gap-4 p-5">
        {step === "password" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              signIn.mutate();
            }}
          >
            <p className="text-small text-fg-muted">{t("login.intro")}</p>
            <Field id="identifier" label={t("login.identifier")}>
              {(p) => <Input {...p} autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />}
            </Field>
            <Field id="password" label={t("login.password")}>
              {(p) => <Input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            <Button type="submit" size="lg" loading={signIn.isPending} disabled={!identifier.trim() || !password}>
              {t("login.submit")}
            </Button>
          </form>
        )}

        {(step === "code" || step === "setup") && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (step === "code") signIn.mutate();
              else confirm.mutate();
            }}
          >
            {step === "setup" && qr ? (
              <>
                <p className="text-small">{t("login.setupBody")}</p>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL QR code from the API */}
                <img src={qr.qr} alt={t("login.qrAlt")} width={180} height={180} className="rounded-input border border-ink bg-white p-2" />
                <details className="text-caption">
                  <summary className="cursor-pointer font-semibold">{t("login.cantScan")}</summary>
                  <code className="break-all">{qr.uri}</code>
                </details>
              </>
            ) : (
              <p className="text-small">{t("login.codePrompt")}</p>
            )}
            <Field id="code" label={t("login.code")}>
              {(p) => (
                <Input
                  {...p}
                  inputMode={step === "code" ? "text" : "numeric"}
                  autoComplete="one-time-code"
                  maxLength={step === "code" ? 10 : 6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(step === "code" ? /[^0-9a-zA-Z]/g : /\D/g, ""))}
                  className="max-w-[14rem] font-mono text-h3 tracking-[0.3em]"
                />
              )}
            </Field>
            <Button type="submit" size="lg" loading={signIn.isPending || confirm.isPending} disabled={!codeOk}>
              {step === "code" ? t("login.submit") : t("login.confirm")}
            </Button>
          </form>
        )}

        {step === "backup" && (
          <div className="flex flex-col gap-3">
            <p className="text-small">{t("login.backupBody")}</p>
            <ul className="grid grid-cols-2 gap-1 rounded-input border border-ink bg-surface-sunken p-3 font-mono text-small">
              {backup.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <Button
              size="lg"
              onClick={() => {
                setCode("");
                setStep("password");
                signIn.mutate();
              }}
            >
              {t("login.backupDone")}
            </Button>
          </div>
        )}

        {error && (
          <p role="alert" className="text-small text-status-danger">
            {error}
          </p>
        )}
      </Card>
    </div>
  );
}
