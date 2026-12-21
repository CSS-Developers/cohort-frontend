"use client";
/*
 * Sign-up (§19.1): email or phone, name, school or occupation, password, guardian consent for
 * under-18s (§15.4), the terms (proctoring, data, exam integrity), then the one-time code.
 * The account is created as pending when the terms are accepted; the code activates it. That
 * is the backend's order (apps/accounts: signup → OTP → verify → log in). Onboarding follows.
 *
 * Each "Next" checks its step and says what to fix (lib/validate.ts); the API checks again.
 */
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Field, Input, Select, useT } from "@cohort/ui";
import { api, fieldError } from "@/lib/api";
import { signIn } from "@/lib/session";
import { checkBirthYear, checkCode, checkEmail, checkName, checkPassword, checkPhone, collect, focusFirst } from "@/lib/validate";
import { ContactSwitch, DemoCode, OtpField, PasswordField } from "@/components/auth/fields";

type Step = "contact" | "profile" | "terms" | "code";
const STEPS: Step[] = ["contact", "profile", "terms", "code"];
/** Backend field and error names, mapped to the field and step that show them. */
const FIELD_OF: Record<string, string> = { email: "contact", phone: "contact", EMAIL_TAKEN: "contact", PHONE_TAKEN: "contact", INVALID_PHONE: "contact", WEAK_PASSWORD: "password", PASSWORD_SHORT: "password", PASSWORD_BREACHED: "password", guardian: "g-consent", GUARDIAN_REQUIRED: "g-consent" };
const STEP_OF: Record<string, Step> = { contact: "contact", name: "profile", password: "profile", birth_year: "profile", guardian: "profile", "g-name": "profile", "g-contact": "profile", "g-consent": "profile" };
/** School levels offered to students; saved as "Student: <level>" in the free-text occupation field. */
const LEVELS = ["jhs", "shs1", "shs2", "shs3", "technical", "l100", "l200", "l300", "l400", "postgraduate"] as const;
type Level = (typeof LEVELS)[number];

export default function SignupPage() {
  const t = useT();
  const qc = useQueryClient();
  const router = useRouter();
  const [step, setStep] = React.useState<Step>("contact");
  const [channel, setChannel] = React.useState<"email" | "sms">("email");
  const [contact, setContact] = React.useState("");
  const [code, setCode] = React.useState("");
  const [demo, setDemo] = React.useState<string>();
  const [name, setName] = React.useState("");
  const [occupation, setOccupation] = React.useState("");
  const [isStudent, setIsStudent] = React.useState<"" | "student" | "other">("");
  const [level, setLevel] = React.useState<Level | "">("");
  const [birthYear, setBirthYear] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [guardian, setGuardian] = React.useState({ name: "", contact: "", consent: false });
  const [accepted, setAccepted] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  /** Errors are message keys from lib/validate, or server messages (already in words). */
  const fe = (f: string) => (errors[f] ? (errors[f]!.startsWith("validation.") ? t(errors[f]!) : errors[f]) : undefined);

  const year = new Date().getFullYear();
  /** Birth years a learner can pick: 10 to 100 years ago, matching checkBirthYear. */
  const years = React.useMemo(() => Array.from({ length: 91 }, (_, i) => String(year - 10 - i)), [year]);
  /** What is saved as the occupation: the chosen school level, or what they typed. */
  const occupationValue = isStudent === "student" ? (level ? `Student: ${t(`auth.levels.${level}`)}` : "Student") : isStudent === "other" ? occupation.trim() : "";
  const age = /^\d{4}$/.test(birthYear) ? year - Number(birthYear) : null;
  const minor = age !== null && age < 18;
  const n = STEPS.indexOf(step) + 1;

  /** Check one step; show and focus the first problem. Returns true when the step is fine. */
  function pass(found: Record<string, string>, order: string[]) {
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length === 0) return true;
    focusFirst(found, order);
    return false;
  }

  const showServerError = (e: unknown) => {
    const fx = fieldError(e);
    const field = FIELD_OF[fx.field ?? ""] ?? FIELD_OF[fx.code ?? ""] ?? fx.field;
    if (field) {
      setErrors({ [field]: fx.message });
      const back = STEP_OF[field];
      if (back) setStep(back);
    } else setFormError(fx.message);
  };
  const create = useMutation({
    mutationFn: () =>
      api.signup({
        channel,
        contact: contact.trim(),
        name: name.trim(),
        occupation: occupationValue,
        password,
        birth_year: Number(birthYear),
        guardian: minor ? guardian : undefined,
        accepted_terms: accepted,
      }),
    onSuccess: (r) => {
      setDemo(r.demo_code);
      setErrors({});
      setFormError(null);
      setStep("code");
    },
    onError: showServerError,
  });
  const resend = useMutation({ mutationFn: () => api.otpSend(channel, contact.trim(), "signup"), onSuccess: (r) => setDemo(r.demo_code ?? demo), onError: showServerError });
  const verify = useMutation({
    mutationFn: () => api.verifySignup({ channel, contact: contact.trim(), code, password, name: name.trim() }),
    onSuccess: (r) => {
      signIn(r, qc);
      router.replace("/onboarding");
    },
    onError: showServerError,
  });

  const back = (to: Step) => (
    <Button
      type="button"
      variant="ghost"
      onClick={() => {
        setErrors({});
        setFormError(null);
        setStep(to);
      }}
    >
      {t("common.back")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5 sm:p-7">
        {/* Step strip (branch A's layout): the current step in teal, the rest muted. */}
        <ol aria-label={t("auth.step", { n, total: STEPS.length })} className="mb-5 flex flex-wrap gap-x-4 gap-y-1 pb-3 text-caption font-semibold uppercase tracking-[0.06em]">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={s === step ? "step" : undefined} className={s === step ? "text-brand-primary" : i < n - 1 ? "text-fg" : "text-fg-muted"}>
              0{i + 1} {t(`auth.stepNames.${s}`)}
            </li>
          ))}
        </ol>
        {step === "contact" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (pass(collect({ contact: channel === "email" ? checkEmail(contact) : checkPhone(contact) }), ["contact"])) setStep("profile");
            }}
          >
            <ContactSwitch
              value={channel}
              onChange={(c) => {
                setChannel(c);
                setContact("");
                setErrors({});
              }}
            />
            <Field id="contact" label={channel === "email" ? t("auth.email") : t("auth.phone")} hint={channel === "sms" ? t("auth.phoneHint") : undefined} error={fe("contact")}>
              {(p) => (
                <Input
                  {...p}
                  type={channel === "email" ? "email" : "tel"}
                  inputMode={channel === "email" ? "email" : "tel"}
                  autoComplete={channel === "email" ? "email" : "tel"}
                  placeholder={channel === "email" ? t("placeholders.email") : t("placeholders.phone")}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />
              )}
            </Field>
            <Button type="submit" size="lg">
              {t("common.next")}
            </Button>
          </form>
        )}

        {step === "profile" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const found = collect({
                name: checkName(name),
                birth_year: checkBirthYear(birthYear),
                password: checkPassword(password, contact),
                "g-name": minor ? (guardian.name.trim() ? checkName(guardian.name) : "validation.guardianNameRequired") : null,
                "g-contact": minor ? (!guardian.contact.trim() ? "validation.guardianContactRequired" : guardian.contact.includes("@") ? checkEmail(guardian.contact) : checkPhone(guardian.contact)) : null,
                "g-consent": minor && !guardian.consent ? "validation.guardianConsent" : null,
              });
              if (pass(found, ["name", "birth_year", "password", "g-name", "g-contact", "g-consent"])) setStep("terms");
            }}
          >
            <Field id="name" label={t("auth.name")} error={fe("name")}>
              {(p) => <Input {...p} autoComplete="name" placeholder={t("placeholders.name")} value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            {api.capabilities.profileExtras && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="occupation-kind" label={t("auth.occupationKind")}>
                  {(p) => (
                    <Select {...p} value={isStudent} onChange={(e) => setIsStudent(e.target.value as typeof isStudent)}>
                      <option value="" disabled>
                        {t("auth.choose")}
                      </option>
                      <option value="student">{t("auth.student")}</option>
                      <option value="other">{t("auth.otherOccupation")}</option>
                    </Select>
                  )}
                </Field>
                {isStudent === "student" && (
                  <Field id="level" label={t("auth.level")}>
                    {(p) => (
                      <Select {...p} value={level} onChange={(e) => setLevel(e.target.value as Level)}>
                        <option value="" disabled>
                          {t("auth.choose")}
                        </option>
                        {LEVELS.map((l) => (
                          <option key={l} value={l}>
                            {t(`auth.levels.${l}`)}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                )}
                {isStudent === "other" && (
                  <Field id="occupation" label={t("auth.yourOccupation")}>
                    {(p) => <Input {...p} autoComplete="organization-title" placeholder={t("placeholders.occupation")} value={occupation} onChange={(e) => setOccupation(e.target.value)} />}
                  </Field>
                )}
              </div>
            )}
            <Field id="birth_year" label={t("auth.birthYear")} hint={t("auth.birthYearHint")} error={fe("birth_year")}>
              {(p) => (
                <Select {...p} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} className="max-w-[12rem]">
                  <option value="" disabled>
                    {t("auth.chooseYear")}
                  </option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <PasswordField id="password" label={t("auth.password")} hint={t("auth.passwordHint")} autoComplete="new-password" placeholder={t("placeholders.newPassword")} value={password} onChange={setPassword} error={fe("password")} />

            {minor && (
              <fieldset className="flex flex-col gap-3 rounded-card bg-brand-secondary/15 p-4" aria-describedby="guardian-why">
                <legend className="px-1 text-h3">{t("auth.guardianTitle")}</legend>
                <p id="guardian-why" className="text-small">
                  {t("auth.guardianWhy")}
                </p>
                <Field id="g-name" label={t("auth.guardianName")} error={fe("g-name")}>
                  {(p) => <Input {...p} placeholder={t("placeholders.guardianName")} value={guardian.name} onChange={(e) => setGuardian((g) => ({ ...g, name: e.target.value }))} />}
                </Field>
                <Field id="g-contact" label={t("auth.guardianContact")} error={fe("g-contact")}>
                  {(p) => <Input {...p} placeholder={t("placeholders.guardianContact")} value={guardian.contact} onChange={(e) => setGuardian((g) => ({ ...g, contact: e.target.value }))} />}
                </Field>
                <label className="flex min-h-touch items-start gap-3 text-small">
                  <input id="g-consent" type="checkbox" className="mt-1 h-4 w-4" checked={guardian.consent} onChange={(e) => setGuardian((g) => ({ ...g, consent: e.target.checked }))} />
                  {t("auth.guardianConsent")}
                </label>
                {fe("g-consent") && <p role="alert" className="text-small text-status-danger">{fe("g-consent")}</p>}
              </fieldset>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="lg">
                {t("common.next")}
              </Button>
              {back("contact")}
            </div>
          </form>
        )}

        {step === "terms" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (pass(collect({ terms: accepted ? null : "validation.termsRequired" }), ["terms"])) create.mutate();
            }}
          >
            <h2 className="text-h2">{t("auth.termsTitle")}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-small">
              {(["proctoring", "data", "integrity"] as const).map((k) => (
                <li key={k}>{t(`auth.terms.${k}`)}</li>
              ))}
            </ul>
            <Link href="/legal" target="_blank" className="self-start text-small font-semibold underline">
              {t("auth.readTerms")}
            </Link>
            <label className="flex min-h-touch items-start gap-3 text-small font-semibold">
              <input id="terms" type="checkbox" className="mt-1 h-4 w-4" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} aria-invalid={!!errors.terms} />
              {t("auth.acceptTerms")}
            </label>
            {fe("terms") && <p role="alert" className="text-small text-status-danger">{fe("terms")}</p>}
            {formError && <p role="alert" className="text-small text-status-danger">{formError}</p>}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="lg" loading={create.isPending}>
                {t("auth.createAccount")}
              </Button>
              {back("profile")}
            </div>
          </form>
        )}

        {step === "code" && (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (pass(collect({ code: checkCode(code) }), ["code"])) verify.mutate();
            }}
          >
            <p className="text-small">{t("auth.codeSent", { to: contact.trim() })}</p>
            <DemoCode code={demo} />
            <OtpField id="code" value={code} onChange={setCode} error={fe("code")} />
            {formError && <p role="alert" className="text-small text-status-danger">{formError}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" loading={verify.isPending}>
                {t("auth.verify")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => resend.mutate()} loading={resend.isPending}>
                {t("auth.resend")}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <p className="text-center text-small">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-semibold underline">
          {t("auth.login")}
        </Link>
      </p>
    </div>
  );
}
