/*
 * Public landing page (§19.1). A server component with no client data, so it is fast,
 * mostly static and fully readable with JavaScript turned off.
 * Testimonials are left out on purpose: the spec allows real learners only, and there are
 * none before the pilot. Add them after the 200-learner pilot (§23).
 */
import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, Code2, FolderGit2, Gauge, PauseCircle, RotateCcw, ShieldCheck, Timer, Wallet } from "lucide-react";
import { Kobi } from "@cohort/ui";
import { buttonClasses, translate } from "@cohort/ui/server";
import messages from "@/messages/en.json";

const t = (k: string, v?: Record<string, string | number>) => translate(messages, k, v);

export const metadata: Metadata = { title: { absolute: "Cohort Learn: practice-first tech careers" } };

// Static copy of the catalogue. In production, render GET /tracks here at build time.
const TRACKS = [
  { key: "cybersecurity", open: true },
  { key: "cloud", open: false },
  { key: "data", open: false },
  { key: "ai", open: false },
  { key: "software", open: false },
  { key: "robotics", open: false },
] as const;

export default function Welcome() {
  return (
    <div className="bg-dots min-h-dvh">
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-surface-raised">
        <div className="mx-auto flex h-14 max-w-content items-center gap-3 px-4">
          <Link href="/welcome" className="flex min-h-touch items-center gap-2 text-body font-semibold">
            <Kobi size={30} decorative essential idle={false} />
            <span className="sr-only sm:not-sr-only">{t("shell.appName")}</span>
          </Link>
          <nav aria-label={t("landing.navLabel")} className="ml-auto flex items-center gap-2">
            <Link href="/login" className={buttonClasses("ghost", "sm", "whitespace-nowrap")}>
              {t("auth.login")}
            </Link>
            <Link href="/signup" className={buttonClasses("primary", "sm", "whitespace-nowrap")}>
              {t("landing.start")}
            </Link>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto grid max-w-content items-center gap-8 px-4 py-12 md:grid-cols-[3fr_2fr] md:py-20">
          <div>
            <p className="inline-flex rounded-input border-[1.5px] border-ink bg-brand-secondary px-2 py-0.5 text-caption font-semibold uppercase tracking-wide text-brand-on-secondary">
              {t("landing.eyebrow")}
            </p>
            <h1 className="mt-4 text-[34px] font-semibold leading-[42px] tracking-tight sm:text-[44px] sm:leading-[52px]">{t("landing.title")}</h1>
            <p className="mt-4 max-w-reading text-body text-fg-muted">{t("landing.body")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/signup" className={buttonClasses("primary", "lg")}>
                {t("landing.startFree")}
              </Link>
              <Link href="/login" className={buttonClasses("secondary", "lg")}>
                {t("landing.haveAccount")}
              </Link>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="relative rounded-card border-2 border-ink bg-surface-raised px-4 py-3 text-small font-semibold">
              {t("landing.kobiLine")}
              <span aria-hidden className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-ink bg-surface-raised" />
            </div>
            <Kobi pose="hello" size={180} decorative />
          </div>
        </section>

        <section aria-labelledby="how-h" className="border-y-2 border-ink bg-surface-raised">
          <div className="mx-auto max-w-content px-4 py-12">
            <h2 id="how-h" className="text-h1">
              {t("landing.howTitle")}
            </h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["learn", BookOpen],
                  ["practise", Code2],
                  ["build", FolderGit2],
                  ["ready", Gauge],
                ] as const
              ).map(([k, Icon], i) => (
                <li key={k} className="rounded-card border-2 border-ink bg-surface-base p-4">
                  <span className="flex items-center gap-2 text-caption font-semibold uppercase tracking-wide text-fg-muted">
                    <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-pill border-2 border-ink bg-brand-secondary text-small text-brand-on-secondary">
                      {i + 1}
                    </span>
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <h3 className="mt-3 text-h3">{t(`landing.how.${k}.title`)}</h3>
                  <p className="mt-1 text-small text-fg-muted">{t(`landing.how.${k}.body`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="tracks-h" className="mx-auto max-w-content px-4 py-12">
          <h2 id="tracks-h" className="text-h1">
            {t("landing.tracksTitle")}
          </h2>
          <p className="mt-2 max-w-reading text-body text-fg-muted">{t("landing.tracksBody")}</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRACKS.map((tr) => (
              <li key={tr.key} className="flex flex-col gap-2 rounded-card border-2 border-ink bg-surface-raised p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-h3">{t(`landing.tracks.${tr.key}.name`)}</h3>
                  <span
                    className={
                      "whitespace-nowrap rounded-input border-[1.5px] border-ink px-2 py-0.5 text-caption font-semibold " +
                      (tr.open ? "bg-brand-secondary text-brand-on-secondary" : "bg-surface-sunken text-fg")
                    }
                  >
                    {tr.open ? t("landing.openNow") : t("landing.opensLater")}
                  </span>
                </div>
                <p className="text-small text-fg-muted">{t(`landing.tracks.${tr.key}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="free-h" className="border-y-2 border-ink bg-surface-raised">
          <div className="mx-auto grid max-w-content gap-8 px-4 py-12 md:grid-cols-[2fr_3fr]">
            <div>
              <h2 id="free-h" className="text-h1">
                {t("landing.freeTitle")}
              </h2>
              <p className="mt-2 text-body text-fg-muted">{t("landing.freeBody")}</p>
            </div>
            <ul className="flex flex-col gap-3">
              {(
                [
                  ["active", ShieldCheck],
                  ["nudge", Timer],
                  ["pause", PauseCircle],
                  ["back", RotateCcw],
                  ["pay", Wallet],
                ] as const
              ).map(([k, Icon]) => (
                <li key={k} className="flex gap-3 rounded-card border-2 border-ink bg-surface-base p-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
                  <span className="text-small">{t(`landing.free.${k}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="cert-h" className="mx-auto max-w-content px-4 py-12">
          <h2 id="cert-h" className="text-h1">
            {t("landing.certTitle")}
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {(["gate", "certs", "verify"] as const).map((k) => (
              <div key={k} className="rounded-card border-2 border-ink bg-surface-raised p-4">
                <h3 className="text-h3">{t(`landing.cert.${k}.title`)}</h3>
                <p className="mt-1 text-small text-fg-muted">{t(`landing.cert.${k}.body`)}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 max-w-reading text-caption text-fg-muted">{t("landing.certNote")}</p>
          <div className="mt-8 flex flex-col items-start gap-4 rounded-card border-2 border-ink bg-brand-secondary p-6 text-brand-on-secondary sm:flex-row sm:items-center">
            <p className="flex-1 text-h2">{t("landing.ctaTitle")}</p>
            <Link href="/signup" className={buttonClasses("primary", "lg")}>
              {t("landing.startFree")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-ink bg-surface-raised">
        <div className="mx-auto flex max-w-content flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-small">
          <span className="font-semibold">{t("shell.appName")}</span>
          <Link href="/legal#privacy" className="underline">
            {t("landing.footer.privacy")}
          </Link>
          <Link href="/legal#terms" className="underline">
            {t("landing.footer.terms")}
          </Link>
          <Link href="/legal#disclosure" className="underline">
            {t("landing.footer.disclosure")}
          </Link>
          <Link href="/verify" className="underline">
            {t("landing.footer.verify")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
