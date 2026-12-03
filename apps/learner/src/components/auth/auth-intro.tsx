"use client";
/* Left column of the sign-in pages (branch A's layout): label, two-line headline, intro and Kobi. */
import { usePathname } from "next/navigation";
import { Kobi, MonoLabel, useT } from "@cohort/ui";

const PAGES = { "/login": "login", "/signup": "signup", "/reset-password": "reset" } as const;

export function AuthIntro() {
  const t = useT();
  const path = usePathname();
  const key = PAGES[path as keyof typeof PAGES] ?? "login";
  return (
    <section className="flex flex-col">
      <MonoLabel>{t(`authHero.${key}.label`)}</MonoLabel>
      {/* The page's heading: forms on the right sit under it. */}
      <h1 className="mt-4 text-[clamp(2.5rem,6vw,4.75rem)] font-bold leading-[0.95] tracking-[-0.06em] text-fg [text-wrap:balance]">
        {t(`authHero.${key}.lead`)}
        <br />
        <span className="text-brand-primary">{t(`authHero.${key}.accent`)}</span>
      </h1>
      <p className="mt-5 max-w-[28rem] text-body text-fg-muted">{t(`authHero.${key}.lede`)}</p>
      <Kobi pose={key === "signup" ? "hello" : key === "reset" ? "hint" : "focused"} size={88} decorative className="mt-8 hidden lg:block" />
    </section>
  );
}
