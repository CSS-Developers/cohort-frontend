"use client";
/*
 * Onboarding (§19.1): Kobi introduces itself, a 3-question quiz (goal, experience, weekly
 * hours) recommends a starting point, and the access rules are shown clearly before enrolling.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, PauseCircle, RotateCcw, ShieldCheck, Timer, Wallet } from "lucide-react";
import type { OnboardingAnswers, Recommendation } from "@cohort/api-client";
import { Button, Card, Chip, Kobi, ProgressBar, cn, useT, Wordmark, type KobiPose } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { RequireSession, useMe } from "@/lib/session";

type Step = "intro" | "goal" | "experience" | "hours" | "plan" | "rules";
const QUESTIONS: Step[] = ["goal", "experience", "hours"];

export default function OnboardingPage() {
  return (
    <RequireSession allowNotOnboarded>
      <Onboarding />
    </RequireSession>
  );
}

/** Kobi with a speech bubble. One bubble on screen at a time (§20.3). */
function KobiSays({ pose, children }: { pose: KobiPose; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 md:sticky md:top-8">
      <div aria-live="polite" className="relative w-full rounded-card border border-ink bg-surface-raised p-4 text-body">
        {children}
        <span aria-hidden className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-ink bg-surface-raised" />
      </div>
      <Kobi pose={pose} size={112} decorative className="md:hidden" />
      <Kobi pose={pose} size={200} decorative className="hidden md:inline-block" />
    </div>
  );
}

function Options<T extends string>({ name, value, onChange, options }: { name: string; value?: T; onChange: (v: T) => void; options: Array<{ value: T; label: string; sub?: string; disabledNote?: string }> }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-col gap-2">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "flex min-h-touch cursor-pointer items-start gap-3 rounded-card border border-ink p-3 transition-colors duration-150",
            value === o.value ? "bg-brand-primary/10" : "bg-surface-raised hover:bg-surface-sunken",
          )}
        >
          <input type="radio" name={name} className="mt-1 h-4 w-4 accent-[rgb(var(--brand-primary))]" checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold">{o.label}</span>
            {o.sub && <span className="block text-small text-fg-muted">{o.sub}</span>}
          </span>
          {o.disabledNote && <Chip>{o.disabledNote}</Chip>}
        </label>
      ))}
    </div>
  );
}

function Onboarding() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const tracks = useQuery({ queryKey: qk.tracks, queryFn: api.listTracks });
  const [step, setStep] = React.useState<Step>("intro");
  const [answers, setAnswers] = React.useState<Partial<OnboardingAnswers>>({});
  const [rec, setRec] = React.useState<Recommendation | null>(null);
  const [cohort, setCohort] = React.useState("");
  const [understood, setUnderstood] = React.useState(false);

  // Someone who already enrolled has nothing to do here.
  React.useEffect(() => {
    if (me.data?.onboarded) router.replace("/");
  }, [me.data?.onboarded, router]);

  const recommend = useMutation({
    mutationFn: () => api.submitOnboarding(answers as OnboardingAnswers),
    onSuccess: (r) => {
      setRec(r);
      setCohort(r.cohorts[0]?.id ?? "");
      setStep("plan");
    },
  });
  const startSlug = rec ? (rec.track_open ? rec.track_slug : rec.alternative?.track_slug ?? "") : "";
  const enroll = useMutation({
    mutationFn: () => api.enroll({ track_slug: startSlug, cohort_id: cohort, accepted_access_rules: true }),
    onSuccess: async () => {
      await qc.invalidateQueries();
      router.replace("/");
    },
  });

  const firstName = me.data?.name.split(" ")[0] ?? "";
  const qIndex = QUESTIONS.indexOf(step);
  const next = (s: Step) => setStep(s);

  const speech: Record<Step, { pose: KobiPose; text: string }> = {
    intro: { pose: "hello", text: t("onboarding.kobi.intro", { name: firstName }) },
    goal: { pose: "hint", text: t("onboarding.kobi.goal") },
    experience: { pose: "focused", text: t("onboarding.kobi.experience") },
    hours: { pose: "hint", text: t("onboarding.kobi.hours") },
    plan: { pose: "well-done", text: t("onboarding.kobi.plan") },
    rules: { pose: "focused", text: t("onboarding.kobi.rules") },
  };

  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink">
        <div className="mx-auto flex h-16 max-w-content items-center px-4">
          <Wordmark />
        </div>
      </header>
      <main id="main" className="mx-auto grid max-w-content gap-6 px-4 py-8 md:grid-cols-[2fr_3fr] md:gap-10 md:py-14">
        <KobiSays pose={speech[step].pose}>{speech[step].text}</KobiSays>

        <section aria-labelledby="ob-h" className="flex flex-col gap-4">
          {qIndex >= 0 && (
            <div className="flex flex-col gap-1">
              <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("onboarding.question", { n: qIndex + 1, total: 3 })}</p>
              <ProgressBar value={((qIndex + 1) / 3) * 100} label={t("onboarding.question", { n: qIndex + 1, total: 3 })} />
            </div>
          )}

          {step === "intro" && (
            <Card className="flex flex-col gap-4 p-5">
              <h1 id="ob-h" className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">
                {t("onboarding.introTitle")}
              </h1>
              <ul className="flex flex-col gap-2 text-small">
                {(["hints", "cheer", "honest"] as const).map((k) => (
                  <li key={k} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" aria-hidden /> {t(`onboarding.intro.${k}`)}
                  </li>
                ))}
              </ul>
              <p className="text-small text-fg-muted">{t("onboarding.introQuiet")}</p>
              <Button size="lg" className="self-start" onClick={() => next("goal")} icon={<ArrowRight className="h-5 w-5" aria-hidden />}>
                {t("onboarding.letsBuild")}
              </Button>
            </Card>
          )}

          {step === "goal" && (
            <Card className="flex flex-col gap-4 p-5">
              <h1 id="ob-h" className="text-[26px] font-bold leading-tight tracking-[-0.04em]">
                {t("onboarding.goalTitle")}
              </h1>
              <Options
                name={t("onboarding.goalTitle")}
                value={answers.goal}
                onChange={(v) => setAnswers((a) => ({ ...a, goal: v }))}
                options={[
                  ...(tracks.data ?? []).map((tr) => ({
                    value: tr.slug,
                    label: tr.name,
                    sub: tr.summary,
                    disabledNote: tr.status === "coming_soon" ? t("onboarding.opensLater") : undefined,
                  })),
                  { value: "unsure", label: t("onboarding.unsure"), sub: t("onboarding.unsureSub") },
                ]}
              />
              <StepNav onBack={() => next("intro")} onNext={() => next("experience")} canNext={!!answers.goal} />
            </Card>
          )}

          {step === "experience" && (
            <Card className="flex flex-col gap-4 p-5">
              <h1 id="ob-h" className="text-[26px] font-bold leading-tight tracking-[-0.04em]">
                {t("onboarding.expTitle")}
              </h1>
              <Options<OnboardingAnswers["experience"]>
                name={t("onboarding.expTitle")}
                value={answers.experience}
                onChange={(v) => setAnswers((a) => ({ ...a, experience: v }))}
                options={(["none", "some", "working"] as const).map((v) => ({ value: v, label: t(`onboarding.exp.${v}`), sub: t(`onboarding.exp.${v}Sub`) }))}
              />
              <StepNav onBack={() => next("goal")} onNext={() => next("hours")} canNext={!!answers.experience} />
            </Card>
          )}

          {step === "hours" && (
            <Card className="flex flex-col gap-4 p-5">
              <h1 id="ob-h" className="text-[26px] font-bold leading-tight tracking-[-0.04em]">
                {t("onboarding.hoursTitle")}
              </h1>
              <Options<OnboardingAnswers["weekly_hours"]>
                name={t("onboarding.hoursTitle")}
                value={answers.weekly_hours}
                onChange={(v) => setAnswers((a) => ({ ...a, weekly_hours: v }))}
                options={(["lt5", "5to10", "gt10"] as const).map((v) => ({ value: v, label: t(`onboarding.hours.${v}`) }))}
              />
              {recommend.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(recommend.error)}</p>}
              <StepNav onBack={() => next("experience")} onNext={() => recommend.mutate()} canNext={!!answers.weekly_hours} loading={recommend.isPending} nextLabel={t("onboarding.seePlan")} />
            </Card>
          )}

          {step === "plan" && rec && (
            <Card className="flex flex-col gap-4 p-5">
              <h1 id="ob-h" className="text-[26px] font-bold leading-tight tracking-[-0.04em]">
                {t("onboarding.planTitle")}
              </h1>
              <div className="flex flex-col gap-2 rounded-card border border-ink bg-surface-base p-4">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-h3">{rec.track_open ? rec.track_name : rec.alternative?.track_name}</span>
                  <Chip tone="brand">{rec.level_name}</Chip>
                </p>
                <p className="text-small">{rec.reason}</p>
                <p className="flex items-start gap-2 text-small">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden /> {rec.weekly_plan}
                </p>
              </div>
              {!rec.track_open && rec.alternative && (
                <p role="note" className="rounded-card border border-ink bg-brand-secondary/20 p-3 text-small">
                  {t("onboarding.notOpen", { track: rec.track_name, alt: rec.alternative.track_name })}
                </p>
              )}
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-h3">{t("onboarding.cohortTitle")}</legend>
                <p className="text-small text-fg-muted">{t("onboarding.cohortBody")}</p>
                <Options
                  name={t("onboarding.cohortTitle")}
                  value={cohort}
                  onChange={setCohort}
                  options={rec.cohorts.map((c) => ({ value: c.id, label: c.name, sub: t("onboarding.starts", { date: new Date(c.start_date).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) }) }))}
                />
              </fieldset>
              <StepNav onBack={() => next("hours")} onNext={() => next("rules")} canNext={!!cohort && !!startSlug} missing="validation.chooseCohort" />
            </Card>
          )}

          {step === "rules" && (
            <Card className="flex flex-col gap-4 p-5">
              <h1 id="ob-h" className="text-[26px] font-bold leading-tight tracking-[-0.04em]">
                {t("onboarding.rulesTitle")}
              </h1>
              <ul className="flex flex-col gap-2">
                {(
                  [
                    ["active", ShieldCheck],
                    ["nudge", Timer],
                    ["pause", PauseCircle],
                    ["back", RotateCcw],
                    ["pay", Wallet],
                  ] as const
                ).map(([k, Icon]) => (
                  <li key={k} className="flex gap-3 rounded-card border border-ink bg-surface-base p-3 text-small">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
                    {t(`landing.free.${k}`)}
                  </li>
                ))}
              </ul>
              <label className="flex min-h-touch items-start gap-3 text-small font-semibold">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
                {t("onboarding.understand")}
              </label>
              {enroll.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(enroll.error)}</p>}
              <StepNav onBack={() => next("plan")} onNext={() => enroll.mutate()} canNext={understood} loading={enroll.isPending} nextLabel={t("onboarding.start")} missing="validation.understandRules" />
            </Card>
          )}
        </section>
      </main>
    </div>
  );
}

/** Back and Next. Next stays clickable; if something's missing it says what, instead of silently doing nothing. */
function StepNav({
  onBack,
  onNext,
  canNext,
  loading,
  nextLabel,
  missing = "validation.chooseOne",
}: {
  onBack: () => void;
  onNext: () => void;
  canNext: boolean;
  loading?: boolean;
  nextLabel?: string;
  missing?: string;
}) {
  const t = useT();
  const [tried, setTried] = React.useState(false);
  return (
    <div className="flex flex-col gap-2 pt-2">
      {tried && !canNext && (
        <p role="alert" className="text-right text-small text-status-danger">
          {t(missing)}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack} icon={<ArrowLeft className="h-4 w-4" aria-hidden />}>
          {t("common.back")}
        </Button>
        <Button size="lg" onClick={() => (canNext ? onNext() : setTried(true))} loading={loading} icon={<ArrowRight className="h-5 w-5" aria-hidden />}>
          {nextLabel ?? t("common.next")}
        </Button>
      </div>
    </div>
  );
}
