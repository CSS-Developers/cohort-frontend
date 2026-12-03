/*
 * Public site top bar and footer in branch A's layout. No hooks, so the landing page and other
 * server components can render them without JavaScript (§19.1).
 */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClasses, translate, Wordmark } from "@cohort/ui/server";
import messages from "@/messages/en.json";

const t = (k: string) => translate(messages, k);

export function SiteNav({ links = true }: { links?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink bg-surface-base/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-[1240px] flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1 sm:flex-nowrap sm:gap-x-4 sm:px-8">
        <Link href="/welcome" aria-label={t("shell.appName")} className="flex min-h-touch items-center">
          <Wordmark />
        </Link>
        {links && (
          <nav aria-label={t("site.navLabel")} className="hidden flex-1 justify-center gap-8 text-small text-fg-muted md:flex">
            <Link href="/welcome#tracks" className="hover:text-fg">
              {t("site.tracks")}
            </Link>
            <Link href="/welcome#method" className="hover:text-fg">
              {t("site.how")}
            </Link>
            <Link href="/verify" className="hover:text-fg">
              {t("site.verify")}
            </Link>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <Link href="/login" className="inline-flex min-h-touch items-center whitespace-nowrap px-2 text-small text-fg-muted hover:text-fg">
            {t("site.login")}
          </Link>
          <Link href="/signup" className={buttonClasses("primary", "sm", "whitespace-nowrap")}>
            <span className="sm:hidden">{t("site.startShort")}</span>
            <span className="hidden sm:inline">{t("site.start")}</span>
            <ArrowRight className="hidden h-4 w-4 sm:block" aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-ink">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 py-7 text-small sm:px-8 md:flex-row md:items-center md:justify-between">
        <Link href="/welcome" aria-label={t("shell.appName")} className="flex min-h-touch items-center">
          <Wordmark />
        </Link>
        <span className="text-fg-muted">{t("site.tagline")}</span>
        <nav aria-label={t("site.navLabel")} className="flex flex-wrap gap-x-5 gap-y-1 text-fg-muted">
          <Link href="/legal#privacy" className="inline-flex min-h-touch items-center hover:text-fg">
            {t("landing.footer.privacy")}
          </Link>
          <Link href="/legal#terms" className="inline-flex min-h-touch items-center hover:text-fg">
            {t("landing.footer.terms")}
          </Link>
          <Link href="/legal#disclosure" className="inline-flex min-h-touch items-center hover:text-fg">
            {t("landing.footer.disclosure")}
          </Link>
          <Link href="/verify" className="inline-flex min-h-touch items-center hover:text-fg">
            {t("landing.footer.verify")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
