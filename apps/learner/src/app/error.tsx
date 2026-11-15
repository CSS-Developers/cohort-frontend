"use client";

import { useEffect, useState } from "react";
import PublicShell from "../components/PublicShell";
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

  useEffect(() => {
    setReference(reportError(error, { scope: "route", digest: error.digest }));
  }, [error]);

  return (
    <PublicShell>
      <main className="error-page shell" role="alert">
        <span className="mono-label">SOMETHING BROKE // NOT YOUR FAULT</span>
        <h1>
          This screen
          <br />
          <span>did not load.</span>
        </h1>
        <p>
          Nothing you finished has been lost. Retry the screen first. If it keeps failing, quote the
          reference below to support — it points at the exact failure.
        </p>

        <div className="error-facts">
          <div>
            <span className="mono-label">REFERENCE</span>
            <strong>{reference || "…"}</strong>
          </div>
          <div>
            <span className="mono-label">WHAT TO TRY</span>
            <ul>
              <li>Retry once — most failures are a dropped connection.</li>
              <li>If you are offline, open the offline page for saved lessons.</li>
              <li>Still stuck? Email support with the reference and what you clicked.</li>
            </ul>
          </div>
        </div>

        <div className="error-actions">
          <button type="button" className="ui-button ui-button--primary" onClick={reset}>
            <RotateCcw /> Try again
          </button>
          <a className="ui-button ui-button--secondary" href="/dashboard">
            <ArrowLeft /> Dashboard
          </a>
          <a className="ui-button ui-button--secondary" href="/offline">
            Offline help <ArrowRight />
          </a>
        </div>

        {error.digest ? (
          <p className="error-digest">
            <AlertTriangle /> Server digest {error.digest}. Share it if support asks for it.
          </p>
        ) : null}
      </main>
    </PublicShell>
  );
}
