/*
 * Public landing page (§19.1) in branch A's layout: hero with a lab terminal and readiness card,
 * an outcomes strip, tracks, the method, access rules, certification and a closing call to action.
 * A server component with no client data, so it is fast and readable with JavaScript turned off.
 * Testimonials are left out on purpose: the spec allows real learners only, and there are none
 * before the pilot. Add them after the 200-learner pilot (§23).
 */
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, Check, Code2, FolderGit2, Gauge, Minus, PauseCircle, RotateCcw, ShieldCheck, Timer, Wallet } from "lucide-react";
import { Kobi } from "@cohort/ui";
import { buttonClasses, MonoLabel, translate } from "@cohort/ui/server";
import messages from "@/messages/en.json";
import { SiteFooter, SiteNav } from "@/components/shell/site-chrome";

const t = (k: string, v?: Record<string, string | number>) => translate(messages, k, v);

export const metadata: Metadata = { title: { absolute: "Cohort Learn: practice-first tech careers" } };

// Static copy of the catalogue. In production, render GET /tracks here at build time.
const TRACKS = [
  { key: "cybersecurity", code: "SEC", open: true },
  { key: "cloud", code: "CLD", open: false },
  { key: "data", code: "DAT", open: false },
  { key: "ai", code: "AIM", open: false },
  { key: "software", code: "SWE", open: false },
  { key: "robotics", code: "ROB", open: false },
] as const;

const wrap = "mx-auto w-full max-w-[1240px] px-4 sm:px-8";
const display = "font-bold [text-wrap:balance] tracking-[-0.06em] leading-[0.95]";

function SectionHeading({ id, label, lead, accent, body, inverse = false }: { id: string; label: string; lead: string; accent: string; body?: string; inverse?: boolean }) {
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:items-end">
      <div>
        <MonoLabel tone={inverse ? "inverse" : "muted"}>{label}</MonoLabel>
        <h2 id={id} className={`${display} mt-4 text-[clamp(2.25rem,5vw,3.75rem)] ${inverse ? "text-inverse-fg" : "text-fg"}`}>
          {lead}
          <br />
          <span className={inverse ? "text-brand-secondary" : "text-brand-primary"}>{accent}</span>
        </h2>
      </div>
      {body && <p className={inverse ? "text-body text-inverse-muted" : "text-body text-fg-muted"}>{body}</p>}
    </div>
  );
}

export default function Welcome() {
  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main id="main">
        {/* Hero */}
        <section className={`${wrap} grid items-center gap-12 py-14 md:py-20 lg:grid-cols-2`}>
          <div>
            <MonoLabel className="flex items-center gap-2">
              <span aria-hidden className="h-2 w-2 rounded-pill bg-status-success" />
              {t("landing.a.kicker")}
            </MonoLabel>
            <h1 className={`${display} mt-6 text-[clamp(3rem,7vw,5.5rem)] text-fg`}>
              {t("landing.a.heroLead")}
              <br />
              <span className="text-brand-primary">{t("landing.a.heroAccent")}</span>
            </h1>
            <p className="mt-6 max-w-[30rem] text-body text-fg-muted">{t("landing.body")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/signup" className={buttonClasses("accent", "lg")}>
                {t("landing.startFree")} <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <Link href="/login" className="inline-flex min-h-touch items-center gap-1 text-small font-semibold text-fg hover:underline">
                {t("landing.haveAccount")} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>

          {/* Lab terminal and readiness card: an illustration of the product, so it is hidden from screen readers. */}
          <div aria-hidden className="relative mx-auto w-full max-w-[560px] pb-24 pt-6">
            <div className="rotate-[1.5deg] overflow-hidden rounded-card bg-inverse font-mono text-small text-inverse-fg shadow-overlay">
              <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 text-caption text-inverse-muted">
                <span className="tracking-[0.3em]">●●●</span>
                {t("landing.a.terminalTitle")}
              </div>
              <div className="flex flex-col gap-3 px-5 py-6 text-inverse-muted">
                <p>
                  <span className="text-inverse-label">01</span>&nbsp; <span className="text-brand-secondary">$</span> grep &quot;Failed password&quot; auth.log
                </p>
                <p>
                  <span className="text-inverse-label">02</span>&nbsp; &nbsp; | awk &apos;&#123;print $11&#125;&apos; | sort | uniq -c
                </p>
                <p>
                  <span className="text-inverse-label">03</span>&nbsp; <span className="text-brand-secondary">$</span> ./check
                </p>
                <p className="-mx-5 mt-1 flex items-center gap-2 bg-status-success/25 px-5 py-2 text-inverse-fg">
                  <Check className="h-4 w-4" /> {t("landing.a.terminalResult")}
                </p>
              </div>
            </div>
            <div className="absolute -bottom-2 right-0 w-[240px] rounded-card border border-ink bg-surface-raised p-5 shadow-overlay sm:right-4">
              <Kobi pose="focused" size={64} decorative className="absolute -top-14 left-4" />
              <MonoLabel>{t("landing.a.readinessLabel")}</MonoLabel>
              <p className="mt-3 text-h2 font-bold leading-tight tracking-[-0.03em]">{t("landing.a.readinessTitle")}</p>
              <ul className="mt-3 flex flex-col text-caption text-fg">
                <li className="flex items-center justify-between border-t border-border py-2">
                  {t("landing.a.readinessMocks")} <Check className="h-4 w-4 text-status-success" />
                </li>
                <li className="flex items-center justify-between border-t border-border py-2">
                  {t("landing.a.readinessProjects")} <Check className="h-4 w-4 text-status-success" />
                </li>
                <li className="flex items-center justify-between border-t border-border py-2">
                  {t("landing.a.readinessDomains")} <Minus className="h-4 w-4 text-fg-muted" />
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Outcomes strip */}
        <section aria-label={t("landing.a.proofLabel")} className="bg-inverse">
          <div className={`${wrap} flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between`}>
            <MonoLabel tone="inverse">{t("landing.a.proofLabel")}</MonoLabel>
            {(["s1", "s2", "s3"] as const).map((k) => (
              <p key={k} className="text-small font-semibold text-inverse-fg">
                {t(`landing.a.proof.${k}`)}
              </p>
            ))}
          </div>
        </section>

        {/* Tracks */}
        <section id="tracks" aria-labelledby="tracks-h" className={`${wrap} scroll-mt-20 py-16 md:py-24`}>
          <SectionHeading id="tracks-h" label={t("landing.a.tracksLabel")} lead={t("landing.a.tracksLead")} accent={t("landing.a.tracksAccent")} body={t("landing.tracksBody")} />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRACKS.map((tr, i) => (
              <li key={tr.key} className={`flex flex-col gap-3 rounded-card border border-ink border-t-4 bg-surface-raised p-6 ${i % 2 ? "border-t-brand-secondary" : "border-t-brand-primary"}`}>
                <MonoLabel>
                  {`${tr.code} // 0${i + 1}`}
                </MonoLabel>
                <h3 className="text-[26px] font-bold leading-tight tracking-[-0.04em]">{t(`landing.tracks.${tr.key}.name`)}</h3>
                <p className="flex-1 text-small text-fg-muted">{t(`landing.tracks.${tr.key}.body`)}</p>
                {tr.open ? (
                  <Link href="/signup" className="inline-flex min-h-touch items-center gap-1 text-small font-semibold text-brand-primary hover:underline">
                    {t("landing.a.startTrack")} <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : (
                  <span className="inline-flex min-h-touch items-center font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("landing.opensLater")}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Method (dark section) */}
        <section id="method" aria-labelledby="method-h" className="scroll-mt-16 bg-inverse">
          <div className={`${wrap} py-16 md:py-24`}>
            <SectionHeading id="method-h" inverse label={t("landing.a.methodLabel")} lead={t("landing.a.methodLead")} accent={t("landing.a.methodAccent")} body={t("landing.tracksBody")} />
            <ol className="mt-12 grid gap-px overflow-hidden rounded-card bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["learn", BookOpen],
                  ["practise", Code2],
                  ["build", FolderGit2],
                  ["ready", Gauge],
                ] as const
              ).map(([k, Icon], i) => (
                <li key={k} className="flex flex-col gap-3 bg-inverse p-6">
                  <span className="flex items-center gap-3 font-mono text-small text-brand-secondary">
                    0{i + 1}
                    <Icon className="h-4 w-4 text-inverse-label" aria-hidden />
                  </span>
                  <h3 className="text-h2 font-bold tracking-[-0.03em] text-inverse-fg">{t(`landing.how.${k}.title`)}</h3>
                  <p className="text-small text-inverse-muted">{t(`landing.how.${k}.body`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Access */}
        <section aria-labelledby="free-h" className={`${wrap} grid gap-10 py-16 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:py-24`}>
          <div>
            <MonoLabel>{t("landing.a.freeLabel")}</MonoLabel>
            <h2 id="free-h" className={`${display} mt-4 text-[clamp(2.25rem,4.5vw,3.25rem)] text-fg`}>
              {t("landing.freeTitle")}
            </h2>
            <p className="mt-4 text-body text-fg-muted">{t("landing.freeBody")}</p>
          </div>
          <ul className="flex flex-col">
            {(
              [
                ["active", ShieldCheck],
                ["nudge", Timer],
                ["pause", PauseCircle],
                ["back", RotateCcw],
                ["pay", Wallet],
              ] as const
            ).map(([k, Icon]) => (
              <li key={k} className="flex gap-4 border-t border-ink py-4 last:border-b">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
                <span className="text-small text-fg">{t(`landing.free.${k}`)}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Certification */}
        <section aria-labelledby="cert-h" className="border-t border-ink bg-surface-raised">
          <div className={`${wrap} py-16 md:py-24`}>
            <MonoLabel>{t("landing.a.certLabel")}</MonoLabel>
            <h2 id="cert-h" className={`${display} mt-4 text-[clamp(2.25rem,4.5vw,3.25rem)] text-fg`}>
              {t("landing.certTitle")}
            </h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {(["gate", "certs", "verify"] as const).map((k) => (
                <div key={k} className="rounded-card border border-ink bg-surface-base p-6">
                  <h3 className="text-h3">{t(`landing.cert.${k}.title`)}</h3>
                  <p className="mt-2 text-small text-fg-muted">{t(`landing.cert.${k}.body`)}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 max-w-reading text-caption text-fg-muted">{t("landing.certNote")}</p>
          </div>
        </section>

        {/* Closing call to action */}
        <section aria-labelledby="cta-h" className={`${wrap} flex flex-col items-start gap-6 py-16 md:py-24 lg:flex-row lg:items-end lg:justify-between`}>
          <div>
            <MonoLabel>{t("landing.a.ctaLabel")}</MonoLabel>
            <h2 id="cta-h" className={`${display} mt-4 text-[clamp(2.5rem,6vw,4.5rem)] text-fg`}>
              {t("landing.a.ctaLead")}
              <br />
              <span className="text-brand-primary">{t("landing.a.ctaAccent")}</span>
            </h2>
          </div>
          <div className="flex items-end gap-4">
            <Kobi pose="hello" size={96} decorative />
            <Link href="/signup" className={buttonClasses("accent", "lg")}>
              {t("landing.startFree")} <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
