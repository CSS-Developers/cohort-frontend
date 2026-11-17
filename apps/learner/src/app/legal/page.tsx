/*
 * Placeholder legal page (plan: "Placeholder text on staging"). The real privacy policy,
 * terms and Data Protection Commission registration come from a legal advisor (§15.4, §24 item 10).
 * Server component: readable without JavaScript.
 */
import Link from "next/link";
import type { Metadata } from "next";
import { translate } from "@cohort/ui/server";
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
    <main id="main" className="mx-auto flex max-w-reading flex-col gap-8 px-4 py-10">
      <Link href="/welcome" className="text-small font-semibold underline">
        {t("legal.back")}
      </Link>
      <p role="note" className="rounded-card border-2 border-ink bg-brand-secondary/30 p-4 text-small font-semibold">
        {t("legal.placeholder")}
      </p>
      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="flex flex-col gap-3">
          <h2 id={`${s.id}-h`} className="text-h1">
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
  );
}
