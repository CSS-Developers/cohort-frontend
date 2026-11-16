"use client";

import { useLocale } from "./LocaleProvider";
import { ArrowRight } from "./Icons";

export default function NotFoundBody() {
  const { t } = useLocale();
  return (
    <main className="error-page shell">
      <span className="mono-label">{t("notFound.label")}</span>
      <h1>
        {t("notFound.title")}
        <br />
        <span>{t("notFound.titleAccent")}</span>
      </h1>
      <p>{t("notFound.lede")}</p>

      <div className="error-actions">
        <a className="ui-button ui-button--primary" href="/dashboard">
          {t("nav.dashboard")} <ArrowRight />
        </a>
        <a className="ui-button ui-button--secondary" href="/paths">
          {t("notFound.browseTracks")}
        </a>
        <a className="ui-button ui-button--secondary" href="/certificates">
          {t("notFound.certificates")}
        </a>
      </div>

      <div className="error-facts">
        <div>
          <span className="mono-label">{t("notFound.popular")}</span>
          <ul>
            <li>
              <a href="/paths">{t("notFound.allTracks")}</a>
            </li>
            <li>
              <a href="/labs">{t("notFound.labs")}</a>
            </li>
            <li>
              <a href="/readiness">{t("notFound.readiness")}</a>
            </li>
            <li>
              <a href="/settings">{t("notFound.settings")}</a>
            </li>
          </ul>
        </div>
        <div>
          <span className="mono-label">{t("notFound.stuck")}</span>
          <p>{t("notFound.stuckBody")}</p>
          <a className="text-button" href="/contact">
            {t("notFound.contact")} <ArrowRight />
          </a>
        </div>
      </div>
    </main>
  );
}
