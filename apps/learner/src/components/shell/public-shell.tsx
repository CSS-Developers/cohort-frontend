"use client";
/* Chrome for public pages (certificate verification, portfolios): no login needed (§2 public verifier). */
import Link from "next/link";
import { Kobi, buttonClasses, useT } from "@cohort/ui";

export function PublicShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="bg-dots flex min-h-dvh flex-col">
      <header className="border-b-2 border-ink bg-surface-raised">
        <div className="mx-auto flex h-14 max-w-content items-center gap-2 px-4">
          <Link href="/welcome" className="flex min-h-touch items-center gap-2 text-body font-semibold">
            <Kobi size={30} decorative essential idle={false} />
            {t("shell.appName")}
          </Link>
          <Link href="/welcome" className={buttonClasses("ghost", "sm", "ml-auto")}>
            {t("public.about")}
          </Link>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-reading flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}
