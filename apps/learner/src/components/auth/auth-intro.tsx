"use client";
/*
 * Left half of the sign-in pages: Kobi's world (the landing page's 3D world) pinned at one stop per
 * page, the gate for logging in, the lesson island for signing up, the terminal for a reset, with
 * the page's headline over the sky. On phones it collapses to the headline.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { MonoLabel, useT, Wordmark } from "@cohort/ui";
import { WorldCanvas } from "@/components/world/world-canvas";

const PAGES = { "/login": "login", "/signup": "signup", "/reset-password": "reset" } as const;

export function AuthIntro() {
  const t = useT();
  const path = usePathname();
  const key = PAGES[path as keyof typeof PAGES] ?? "login";
  const station = key === "signup" ? 1 : key === "reset" ? 2 : 0;
  return (
    <>
      {/* Phones and tablets: headline above the form. */}
      <section className="px-4 pt-8 sm:px-8 lg:hidden">
        <MonoLabel>{t(`authHero.${key}.label`)}</MonoLabel>
        <h1 className="mt-3 font-brand text-[clamp(2.2rem,8vw,3rem)] font-black leading-[1.02] text-fg">
          {t(`authHero.${key}.lead`)} <span className="text-brand-primary">{t(`authHero.${key}.accent`)}</span>
        </h1>
        <p className="mt-3 text-body text-fg-muted">{t(`authHero.${key}.lede`)}</p>
      </section>

      {/* Laptops: the world, fixed while the form side scrolls. */}
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(180deg,#C9D6FF_0%,#E6ECFF_55%,#F3F6FF_100%)] lg:sticky lg:top-0 lg:block lg:h-dvh">
        <WorldCanvas
          key={station}
          station={station}
          className="absolute inset-0"
          fallback={
            <div className="flex h-full items-end justify-center pb-[10vh]">
              <Image src="/kobi/hello-512.webp" alt="" width={280} height={280} priority />
            </div>
          }
        />
        {/* the landing tour's navy reading underlay: dark behind the copy, fading out so the world still shows */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(11_16_40/0.88)_0%,rgb(11_16_40/0.74)_34%,rgb(11_16_40/0.3)_52%,transparent_66%)]" />
        <div className="relative px-12 pb-16 pt-10 xl:px-16">
          <Link href="/welcome" aria-label={t("shell.appName")} className="inline-flex min-h-touch items-center">
            <Wordmark className="!text-white" />
          </Link>
          <div className="mt-8 max-w-[34rem]">
            <p className="font-mono text-caption font-bold uppercase tracking-[0.12em] text-[#9DB4FF]">{t(`authHero.${key}.label`)}</p>
            <h1 className="mt-3 font-brand text-[clamp(2.4rem,3.8vw,3.6rem)] font-black leading-[1.02] text-white [text-wrap:balance]">
              {t(`authHero.${key}.lead`)} <span className="text-[#8FA8FF]">{t(`authHero.${key}.accent`)}</span>
            </h1>
            <p className="mt-3 max-w-[28rem] text-body text-white/80">{t(`authHero.${key}.lede`)}</p>
          </div>
        </div>
      </aside>
    </>
  );
}
