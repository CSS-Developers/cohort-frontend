/*
 * Placeholder legal page (plan: "Placeholder text on staging"). The real privacy policy,
 * terms and Data Protection Commission registration come from a legal advisor (§15.4, §24 item 10).
 * Server component: readable without JavaScript.
 */
import Link from "next/link";
import type { Metadata } from "next";
import { MonoLabel, PageHero, translate } from "@cohort/ui/server";
import { SiteFooter, SiteNav } from "@/components/shell/site-chrome";
import messages from "@/messages/en.json";

const t = (k: string) => translate(messages, k);
export const metadata: Metadata = { title: "Privacy, terms and security" };

const SECTIONS = [
  { id: "privacy", items: ["collect", "keep", "control", "share", "law"] },
  { id: "terms", items: ["access", "pause", "proctoring", "integrity", "certificates"] },
  { id: "disclosure", items: ["report", "rules", "thanks"] },
] as const;

export default function LegalPage() {
  return (
    <div className="flex min-h-dvh flex-col">
    <SiteNav />
    <main id="main" className="mx-auto flex w-full max-w-[1560px] flex-1 flex-col gap-8 px-4 py-10 sm:px-8 xl:px-12">
      <Link href="/welcome" className="self-start text-small font-semibold text-brand-primary hover:underline">
        {t("legal.back")}
      </Link>
      <PageHero eyebrow={t("pages.legal.label")} lead={t("pages.legal.lead")} accent={t("pages.legal.accent")} />
      <p role="note" className="rounded-card bg-amber/10 p-4 text-small">
        <MonoLabel as="span" tone="amber" className="mr-2">
          {t("pages.legal.label")}
        </MonoLabel>
        {t("legal.placeholder")}
      </p>
      {/* Wide screens: a sticky contents list beside the sections, which sit side by side as cards. */}
      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label={t("pages.legal.label")} className="hidden lg:block">
          <ol className="sticky top-6 flex flex-col gap-1">
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex min-h-touch items-center gap-3 rounded-input px-3 text-small font-semibold text-fg-muted hover:bg-fg/[0.05] hover:text-fg">
                  <span className="font-mono text-caption text-brand-primary">{String(i + 1).padStart(2, "0")}</span>
                  {t(`legal.${s.id}.title`)}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="grid gap-4 xl:grid-cols-3">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="flex scroll-mt-6 flex-col gap-3 rounded-card bg-surface-raised p-5 shadow-card sm:p-6">
              <h2 id={`${s.id}-h`} className="text-[24px] font-bold leading-tight tracking-[-0.02em]">
                {t(`legal.${s.id}.title`)}
              </h2>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
                {s.items.map((i) => (
                  <li key={i}>{t(`legal.${s.id}.${i}`)}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </main>
    <SiteFooter />
    </div>
  );
}
