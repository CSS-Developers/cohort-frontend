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
    <main id="main" className="mx-auto flex w-full max-w-[880px] flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      <Link href="/welcome" className="self-start text-small font-semibold text-brand-primary hover:underline">
        {t("legal.back")}
      </Link>
      <PageHero eyebrow={t("pages.legal.label")} lead={t("pages.legal.lead")} accent={t("pages.legal.accent")} />
      <p role="note" className="rounded-card border border-amber/40 bg-amber/10 p-4 text-small">
        <MonoLabel as="span" tone="amber" className="mr-2">
          {t("pages.legal.label")}
        </MonoLabel>
        {t("legal.placeholder")}
      </p>
      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="flex flex-col gap-3">
          <h2 id={`${s.id}-h`} className="text-[28px] font-bold leading-tight tracking-[-0.04em]">
            {t(`legal.${s.id}.title`)}
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
            {s.items.map((i) => (
              <li key={i}>{t(`legal.${s.id}.${i}`)}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
    <SiteFooter />
    </div>
  );
}
