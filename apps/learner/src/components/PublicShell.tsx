"use client";

import ProfileMenu from "./ProfileMenu";
import { ArrowRight } from "./Icons";
import { useLocale } from "./LocaleProvider";

export default function PublicShell({
  children,
  authenticated = false,
}: {
  children: React.ReactNode;
  authenticated?: boolean;
}) {
  const { t } = useLocale();
  return (
    <>
      <header className={`site-nav shell ${authenticated ? "site-nav--authenticated" : ""}`}>
        <a className="technical-wordmark" href="/">
          COHORT<span>//</span>
        </a>
        {authenticated ? (
          <ProfileMenu />
        ) : (
          <>
            <nav className="nav-links" aria-label={t("shell.siteNav")}>
              <a href="/paths">{t("nav.tracks")}</a>
              <a href="/#method">{t("nav.howItWorks")}</a>
              <a href="/#faq">{t("nav.faq")}</a>
            </nav>
            <div className="nav-actions">
              <a className="nav-login" href="/login">
                {t("nav.logIn")}
              </a>
              <a className="ui-button ui-button--primary" href="/signup">
                {t("nav.startAssessment")} <ArrowRight />
              </a>
            </div>
          </>
        )}
      </header>
      {children}
      <footer className="site-footer shell">
        <a className="technical-wordmark" href="/">
          COHORT<span>//</span>
        </a>
        <span>{t("brand.tagline")}</span>
        <div>
          <a href="/privacy">{t("nav.privacy")}</a>
          <a href="/contact">{t("nav.contact")}</a>
          <a href="/status">{t("nav.status")}</a>
          <a href="/login">{t("nav.logIn")}</a>
        </div>
      </footer>
    </>
  );
}
