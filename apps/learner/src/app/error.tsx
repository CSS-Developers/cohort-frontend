"use client";

import { useEffect, useState } from "react";
import PublicShell from "../components/PublicShell";
import { useLocale } from "../components/LocaleProvider";
import { AlertTriangle, ArrowLeft, ArrowRight, RotateCcw } from "../components/Icons";
import { reportError } from "../lib/monitoring";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [reference, setReference] = useState("");
  const { t } = useLocale();

  useEffect(() => {
    setReference(reportError(error, { scope: "route", digest: error.digest }));
  }, [error]);

  return (
    <PublicShell>
      <main className="error-page shell" role="alert">
        <span className="mono-label">{t("error.label")}</span>
        <h1>
          {t("error.title")}
          <br />
          <span>{t("error.titleAccent")}</span>
        </h1>
        <p>{t("error.lede")}</p>

        <div className="error-facts">
          <div>
            <span className="mono-label">{t("error.reference")}</span>
            <strong>{reference || "…"}</strong>
          </div>
          <div>
            <span className="mono-label">{t("error.try")}</span>
            <ul>
              <li>{t("error.try1")}</li>
              <li>{t("error.try2")}</li>
              <li>{t("error.try3")}</li>
            </ul>
          </div>
        </div>

        <div className="error-actions">
          <button type="button" className="ui-button ui-button--primary" onClick={reset}>
            <RotateCcw /> {t("error.retry")}
          </button>
          <a className="ui-button ui-button--secondary" href="/dashboard">
            <ArrowLeft /> {t("nav.dashboard")}
          </a>
          <a className="ui-button ui-button--secondary" href="/offline">
            {t("offline.help")} <ArrowRight />
          </a>
        </div>

        {error.digest ? (
          <p className="error-digest">
            <AlertTriangle /> {t("error.digest", { digest: error.digest })}
          </p>
        ) : null}
      </main>
    </PublicShell>
  );
}
