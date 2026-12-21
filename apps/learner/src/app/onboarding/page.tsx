"use client";
/*
 * Onboarding (§19.1), Build Mode. A full-screen introduction led by Kobi, one message per screen:
 *   hi -> how (what Kobi does) -> name (what Kobi calls you, also your leaderboard name)
 *   -> goal -> experience -> hours -> plan -> rules (access rules shown clearly before enrolling).
 * The rules step leaves out the 14-day lapse note for now (landing.free.nudge).
 * Kobi's lines type out (instantly with reduced motion or Data Saver); a fixed bottom bar carries
 * Back and Continue, and the intro screens can be skipped straight to the name.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Lightbulb, PartyPopper, PauseCircle, RotateCcw, ShieldCheck, Target, Wallet } from "lucide-react";
import type { OnboardingAnswers, Recommendation } from "@cohort/api-client";
import { Button, Chip, cn, Field, Input, Kobi, MonoLabel, useT, Wordmark, type KobiPose } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { fieldError } from "@/lib/api";
import { RequireSession, useMe } from "@/lib/session";

type Step = "hi" | "how" | "name" | "goal" | "experience" | "hours" | "plan" | "rules";
const STEPS: Step[] = ["hi", "how", "name", "goal", "experience", "hours", "plan", "rules"];
const INTRO: ReadonlySet<Step> = new Set(["hi", "how"]);

export default function OnboardingPage() {
  return (
    <RequireSession allowNotOnboarded>
      <Onboarding />
    </RequireSession>
  );
}

function motionOK() {
  if (typeof window === "undefined") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.documentElement.classList.contains("data-saver");
}

/** Types a line out a few characters at a time; `finish` shows the rest at once. */
function useTyped(text: string) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (!motionOK()) {
      setN(text.length);
      return;
    }
    setN(0);
    let i = 0;
    const id = window.setInterval(() => {
      i += 2;
      setN(Math.min(i, text.length));
      if (i >= text.length) window.clearInterval(id);
    }, 24);
    return () => window.clearInterval(id);
  }, [text]);
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setN(text.length) };
}

/** Kobi with one big speech bubble (one bubble on screen at a time, §20.3). */
function KobiStage({ pose, text, big }: { pose: KobiPose; text: string; big: boolean }) {
  const t = useT();
  const typed = useTyped(text);
  return (
    <div className={cn("flex items-end gap-3", big ? "flex-col-reverse items-center md:gap-6" : "md:flex-col-reverse md:items-center md:gap-5")}>
      <span className={cn("shrink-0", !big && "md:hidden")}>
        <Kobi key={pose} pose={pose} size={big ? 240 : 96} decorative className="pop-scale" />
      </span>
      {!big && (
        <span className="hidden shrink-0 md:block">
          <Kobi key={pose} pose={pose} size={220} decorative className="pop-scale" />
        </span>
      )}
      <button
        type="button"
        onClick={typed.finish}
        aria-label={typed.done ? undefined : t("onboarding.tapToFinish")}
        tabIndex={typed.done ? -1 : 0}
        className={cn(
          "relative w-full cursor-default rounded-card bg-surface-raised text-left font-bold text-fg shadow-overlay",
          big ? "max-w-[620px] p-6 text-[clamp(1.25rem,2vw,1.6rem)] leading-snug md:p-8" : "mb-4 p-4 text-body md:mb-0 md:p-5 md:text-[1.15rem] md:leading-snug",
        )}
      >
        {/* The full line sizes the bubble so it doesn't grow while typing; screen readers get it once. */}
        <span aria-hidden className="invisible block">{text}</span>
        <span aria-hidden className="absolute inset-0 block p-[inherit]">
          {typed.shown}
          {!typed.done && <span className="caret-blink ml-0.5 inline-block h-[1em] w-[3px] translate-y-[3px] rounded bg-brand-primary" />}
        </span>
        <span className="sr-only" aria-live="polite">{text}</span>
        <span
          aria-hidden
          className={cn("absolute h-5 w-5 rotate-45 bg-surface-raised", big ? "-bottom-2.5 left-1/2 -translate-x-1/2" : "-left-2 bottom-5 md:-bottom-2.5 md:left-1/2 md:-translate-x-1/2")}
        />
      </button>
    </div>
  );
}

function Options<T extends string>({ name, value, onChange, options }: { name: string; value?: T; onChange: (v: T) => void; options: Array<{ value: T; label: string; sub?: string; disabledNote?: string }> }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-col gap-2">
      {options.map((o, i) => (
        <label
          key={o.value}
          style={{ "--i": i } as React.CSSProperties}
          className={cn(
            "rise-in flex min-h-[64px] cursor-pointer items-center gap-3 rounded-tile p-4 transition-[background-color,transform] duration-150 active:scale-[0.99]",
            "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-primary",
            value === o.value ? "bg-brand-primary/[0.12]" : "bg-surface-raised shadow-card hover:bg-brand-primary/[0.05]",
          )}
        >
          <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="min-w-0 flex-1">
            <span className={cn("block text-body font-semibold", value === o.value && "text-brand-primary")}>{o.label}</span>
            {o.sub && <span className="block text-small text-fg-muted">{o.sub}</span>}
          </span>
          {o.disabledNote && <Chip>{o.disabledNote}</Chip>}
          <span aria-hidden className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-pill transition-colors", value === o.value ? "bg-brand-primary text-brand-on" : "bg-fg/[0.07]")}>
            {value === o.value && <Check className="pop-scale h-4 w-4" strokeWidth={3.5} />}
          </span>
        </label>
      ))}
    </div>
  );
}

const NICK_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;
function nickProblem(n: string): "nameErrLength" | "nameErrChars" | null {
  const v = n.trim();
  if (v.length < 2 || v.length > 20) return "nameErrLength";
  if (!NICK_RE.test(v)) return "nameErrChars";
  return null;
}
const initials = (s: string) => s.trim().split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** What the learner's row will look like on the cohort leaderboard, updating as they type. */
function LeaderboardPreview({ nick }: { nick: string }) {
  const t = useT();
  const rows = [
    { rank: 4, name: "Kwame A.", xp: 236 },
    { rank: 5, name: nick.trim() || "…", xp: 228, me: true },
    { rank: 6, name: "Efua Q.", xp: 210 },
  ];
  return (
    <div className="rounded-card bg-surface-raised p-4 shadow-card">
      <MonoLabel>{t("onboarding.namePreview")}</MonoLabel>
      <ol className="mt-3 flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.rank} className={cn("flex items-center gap-3 rounded-tile px-3 py-2.5", r.me ? "bg-brand-primary/[0.12]" : "opacity-60")}>
            <span className="w-6 text-right font-mono text-small font-semibold text-fg-muted">{r.rank}</span>
            <span aria-hidden className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-pill font-mono text-caption font-semibold", r.me ? "bg-brand-primary text-brand-on" : "bg-fg/[0.08] text-fg-muted")}>
              {initials(r.name)}
            </span>
            <span className={cn("min-w-0 flex-1 truncate text-small", r.me ? "font-bold text-fg" : "text-fg")}>{r.name}</span>
            {r.me && <Chip tone="brand">{t("onboarding.nameYou")}</Chip>}
            <span className="font-mono text-small text-fg-muted">{r.xp} XP</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Onboarding() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const tracks = useQuery({ queryKey: qk.tracks, queryFn: api.listTracks });
  const [step, setStep] = React.useState<Step>("hi");
  const [answers, setAnswers] = React.useState<Partial<OnboardingAnswers>>({});
  const [rec, setRec] = React.useState<Recommendation | null>(null);
  const [cohort, setCohort] = React.useState("");
  const [understood, setUnderstood] = React.useState(false);
  const [nick, setNick] = React.useState("");
  const [showOnBoard, setShowOnBoard] = React.useState(false);
  const [tried, setTried] = React.useState(false);

  // Someone who already enrolled has nothing to do here.
  React.useEffect(() => {
    if (me.data?.onboarded) router.replace("/");
  }, [me.data?.onboarded, router]);

  const firstName = me.data?.name.split(" ")[0] ?? "";
  // Start the name field with what they already chose, or their first name.
  React.useEffect(() => {
    if (me.data) {
      setNick((n) => n || me.data!.nickname || firstName);
      setShowOnBoard(me.data.leaderboard_opt_in);
    }
  }, [me.data, firstName]);

  const saveName = useMutation({
    mutationFn: () => api.updateMe({ nickname: nick.trim().replace(/\s+/g, " "), leaderboard_opt_in: showOnBoard }),
    onSuccess: (m) => {
      qc.setQueryData(qk.me, m);
      go("goal");
    },
  });
  const recommend = useMutation({
    mutationFn: () => api.submitOnboarding(answers as OnboardingAnswers),
    onSuccess: (r) => {
      setRec(r);
      setCohort(r.cohorts[0]?.id ?? "");
      go("plan");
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

  const mainRef = React.useRef<HTMLElement>(null);
  function go(s: Step) {
    setTried(false);
    setStep(s);
    // New screen: start at the top and move focus to its heading for screen readers.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      mainRef.current?.querySelector<HTMLElement>("#ob-h")?.focus();
    });
  }

  const nickname = me.data?.nickname || nick.trim() || firstName;
  const idx = STEPS.indexOf(step);
  const big = INTRO.has(step);
  const nameIssue = nickProblem(nick);
  const nameErr = saveName.error ? fieldError(saveName.error) : null;

  const speech: Record<Step, { pose: KobiPose; text: string }> = {
    hi: { pose: "hello", text: t("onboarding.kobi.hi", { name: firstName }) },
    how: { pose: "hint", text: t("onboarding.kobi.how") },
    name: { pose: "thinking", text: t("onboarding.kobi.name") },
    goal: { pose: "ready", text: t("onboarding.kobi.goal", { nick: nickname }) },
    experience: { pose: "focused", text: t("onboarding.kobi.experience") },
    hours: { pose: "hint", text: t("onboarding.kobi.hours") },
    plan: { pose: "well-done", text: t("onboarding.kobi.plan") },
    rules: { pose: "focused", text: t("onboarding.kobi.rules") },
  };

  // What Back and Continue do on each screen.
  const nav: Record<Step, { back?: Step; next: () => void; ok: boolean; label?: string; loading?: boolean; missing?: string }> = {
    hi: { next: () => go("how"), ok: true },
    how: { back: "hi", next: () => go("name"), ok: true },
    name: { back: "how", next: () => saveName.mutate(), ok: !nameIssue, loading: saveName.isPending, missing: nameIssue ? `onboarding.${nameIssue}` : undefined },
    goal: { back: "name", next: () => go("experience"), ok: !!answers.goal },
    experience: { back: "goal", next: () => go("hours"), ok: !!answers.experience },
    hours: { back: "experience", next: () => recommend.mutate(), ok: !!answers.weekly_hours, loading: recommend.isPending, label: t("onboarding.seePlan") },
    plan: { back: "hours", next: () => go("rules"), ok: !!cohort && !!startSlug, missing: "validation.chooseCohort" },
    rules: { back: "plan", next: () => enroll.mutate(), ok: understood, loading: enroll.isPending, label: t("onboarding.start"), missing: "validation.understandRules" },
  };
  const n = nav[step];
  const onContinue = () => (n.ok ? n.next() : setTried(true));
  const heading = "text-[clamp(1.6rem,2.6vw,2.25rem)] font-bold leading-[1.15] outline-none";

  return (
    <div className="ob-stage flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-surface-base/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center gap-4 px-4 sm:px-8">
          <Wordmark />
          <div className="mx-auto hidden w-full max-w-[420px] items-center gap-1.5 sm:flex" aria-hidden>
            {STEPS.map((s, i) => (
              <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-pill bg-fg/[0.08]">
                <span className={cn("block h-full rounded-pill bg-brand-primary transition-[width] duration-500", i < idx ? "w-full" : i === idx ? "w-1/2" : "w-0")} />
              </span>
            ))}
          </div>
          <MonoLabel as="span" className="ml-auto shrink-0 sm:ml-0">{t("onboarding.stepOf", { n: idx + 1, total: STEPS.length })}</MonoLabel>
          {big && (
            <button type="button" onClick={() => go("name")} className="min-h-touch shrink-0 rounded-input px-3 text-small font-semibold text-fg-muted hover:bg-fg/[0.06] hover:text-fg">
              {t("onboarding.skip")}
            </button>
          )}
        </div>
      </header>

      <main
        ref={mainRef}
        id="main"
        className={cn(
          "mx-auto w-full max-w-[1400px] flex-1 px-4 pb-36 pt-6 sm:px-8 md:pt-10",
          big ? "flex flex-col items-center justify-center gap-10" : "grid items-start gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14 xl:gap-20",
        )}
      >
        <div className={cn(!big && "md:sticky md:top-28")}>
          <KobiStage pose={speech[step].pose} text={speech[step].text} big={big} />
        </div>

        <section aria-labelledby="ob-h" className={cn("flex w-full flex-col gap-5", big && "max-w-[900px]")} key={step}>
          {step === "hi" && <h1 id="ob-h" tabIndex={-1} className="sr-only">{t("onboarding.introTitle")}</h1>}

          {step === "how" && (
            <>
              <h1 id="ob-h" tabIndex={-1} className="sr-only">{t("onboarding.howTitle")}</h1>
              <ul className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ["hints", Lightbulb],
                    ["cheer", PartyPopper],
                    ["honest", Target],
                  ] as const
                ).map(([k, Icon], i) => (
                  <li key={k} className="rise-in flex flex-col gap-3 rounded-card bg-surface-raised p-5 shadow-card" style={{ "--i": i + 2 } as React.CSSProperties}>
                    <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-tile bg-brand-primary/10 text-brand-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-small font-semibold text-fg">{t(`onboarding.intro.${k}`)}</span>
                  </li>
                ))}
              </ul>
              <p className="text-center text-small text-fg-muted">{t("onboarding.introQuiet")}</p>
            </>
          )}

          {step === "name" && (
            <form
              noValidate
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                onContinue();
              }}
            >
              <h1 id="ob-h" tabIndex={-1} className={heading}>{t("onboarding.nameTitle")}</h1>
              <Field
                id="ob-nick"
                label={t("onboarding.nameLabel")}
                hint={t("onboarding.nameHint")}
                error={(tried && nameIssue ? t(`onboarding.${nameIssue}`) : undefined) ?? (nameErr?.field === "nickname" ? nameErr.message : undefined)}
              >
                {(p) => (
                  <Input
                    {...p}
                    autoFocus
                    autoComplete="nickname"
                    maxLength={20}
                    value={nick}
                    onChange={(e) => {
                      setNick(e.target.value);
                      saveName.reset();
                    }}
                    className="min-h-[56px] text-[1.15rem] font-semibold"
                  />
                )}
              </Field>
              {firstName && (
                <div className="flex flex-wrap items-center gap-2">
                  <MonoLabel as="span">{t("onboarding.nameTry")}</MonoLabel>
                  {Array.from(new Set([firstName, `${firstName} ${(me.data?.name.split(" ")[1] ?? "")[0] ?? ""}`.trim(), `${firstName.toLowerCase()}_codes`])).map((s) => (
                    <button key={s} type="button" onClick={() => setNick(s)} className="min-h-[36px] rounded-pill bg-fg/[0.06] px-3 text-small font-semibold text-fg hover:bg-brand-primary/10 hover:text-brand-primary">
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <LeaderboardPreview nick={nick} />
              <label className="flex items-start gap-3 rounded-card bg-surface-raised p-4 shadow-card">
                <input type="checkbox" className="mt-0.5" checked={showOnBoard} onChange={(e) => setShowOnBoard(e.target.checked)} />
                <span>
                  <span className="block text-small font-semibold text-fg">{t("onboarding.nameShow")}</span>
                  <span className="block text-caption text-fg-muted">{t("onboarding.nameShowHint")}</span>
                </span>
              </label>
              {saveName.isError && nameErr?.field !== "nickname" && <p role="alert" className="text-small text-status-danger">{errorMessage(saveName.error)}</p>}
              <button type="submit" hidden />
            </form>
          )}

          {step === "goal" && (
            <>
              <h1 id="ob-h" tabIndex={-1} className={heading}>{t("onboarding.goalTitle")}</h1>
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
            </>
          )}

          {step === "experience" && (
            <>
              <h1 id="ob-h" tabIndex={-1} className={heading}>{t("onboarding.expTitle")}</h1>
              <Options<OnboardingAnswers["experience"]>
                name={t("onboarding.expTitle")}
                value={answers.experience}
                onChange={(v) => setAnswers((a) => ({ ...a, experience: v }))}
                options={(["none", "some", "working"] as const).map((v) => ({ value: v, label: t(`onboarding.exp.${v}`), sub: t(`onboarding.exp.${v}Sub`) }))}
              />
            </>
          )}

          {step === "hours" && (
            <>
              <h1 id="ob-h" tabIndex={-1} className={heading}>{t("onboarding.hoursTitle")}</h1>
              <Options<OnboardingAnswers["weekly_hours"]>
                name={t("onboarding.hoursTitle")}
                value={answers.weekly_hours}
                onChange={(v) => setAnswers((a) => ({ ...a, weekly_hours: v }))}
                options={(["lt5", "5to10", "gt10"] as const).map((v) => ({ value: v, label: t(`onboarding.hours.${v}`) }))}
              />
              {recommend.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(recommend.error)}</p>}
            </>
          )}

          {step === "plan" && rec && (
            <>
              <h1 id="ob-h" tabIndex={-1} className={heading}>{t("onboarding.planTitle")}</h1>
              <div className="rise-in flex flex-col gap-2 rounded-card bg-surface-raised p-5 shadow-card">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-h2">{rec.track_open ? rec.track_name : rec.alternative?.track_name}</span>
                  <Chip tone="brand">{rec.level_name}</Chip>
                </p>
                <p className="text-small">{rec.reason}</p>
                <p className="flex items-start gap-2 text-small">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden /> {rec.weekly_plan}
                </p>
              </div>
              {!rec.track_open && rec.alternative && (
                <p role="note" className="rounded-card bg-caution/15 p-4 text-small">
                  {t("onboarding.notOpen", { track: rec.track_name, alt: rec.alternative.track_name })}
                </p>
              )}
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 font-display text-h3">{t("onboarding.cohortTitle")}</legend>
                <p className="text-small text-fg-muted">{t("onboarding.cohortBody")}</p>
                <Options
                  name={t("onboarding.cohortTitle")}
                  value={cohort}
                  onChange={setCohort}
                  options={rec.cohorts.map((c) => ({ value: c.id, label: c.name, sub: t("onboarding.starts", { date: new Date(c.start_date).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) }) }))}
                />
              </fieldset>
            </>
          )}

          {step === "rules" && (
            <>
              <h1 id="ob-h" tabIndex={-1} className={heading}>{t("onboarding.rulesTitle")}</h1>
              <ul className="grid gap-2 lg:grid-cols-2">
                {(
                  [
                    ["active", ShieldCheck],
                    ["pause", PauseCircle],
                    ["back", RotateCcw],
                    ["pay", Wallet],
                  ] as const
                ).map(([k, Icon], i) => (
                  <li key={k} className="rise-in flex gap-3 rounded-card bg-surface-raised p-4 text-small shadow-card" style={{ "--i": i } as React.CSSProperties}>
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
                    {t(`landing.free.${k}`)}
                  </li>
                ))}
              </ul>
              <label className="flex min-h-touch items-start gap-3 rounded-card bg-surface-raised p-4 text-small font-semibold shadow-card">
                <input type="checkbox" className="mt-0.5" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
                {t("onboarding.understand")}
              </label>
              {enroll.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(enroll.error)}</p>}
            </>
          )}
        </section>
      </main>

      {/* Back and Continue stay in reach at the bottom of every screen. */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-surface-raised/90 shadow-overlay backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8">
          {n.back ? (
            <Button variant="ghost" onClick={() => go(n.back!)} icon={<ArrowLeft className="h-4 w-4" aria-hidden />}>
              {t("common.back")}
            </Button>
          ) : (
            <span />
          )}
          {tried && !n.ok && (
            <p role="alert" className="ml-auto text-right text-small font-semibold text-status-danger">
              {t(n.missing ?? "validation.chooseOne")}
            </p>
          )}
          <Button size="lg" className={cn("min-w-[180px]", !(tried && !n.ok) && "ml-auto")} onClick={onContinue} loading={n.loading} icon={<ArrowRight className="h-5 w-5" aria-hidden />}>
            {n.label ?? t("onboarding.continue")}
          </Button>
        </div>
      </div>
    </div>
  );
}
