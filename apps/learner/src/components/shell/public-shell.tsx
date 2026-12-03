"use client";
/* Chrome for public pages (certificate verification, portfolios, legal): no login needed (§2 public verifier). */
import { SiteFooter, SiteNav } from "./site-chrome";

export function PublicShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav />
      <main id="main" className={wide ? "mx-auto w-full max-w-[1560px] flex-1 px-4 py-10 sm:px-8" : "mx-auto w-full max-w-[1160px] flex-1 px-4 py-10 sm:px-8"}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
