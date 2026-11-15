"use client";

import { useEffect, useState } from "react";
import { reportError } from "../lib/monitoring";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [reference, setReference] = useState("");

  useEffect(() => {
    setReference(reportError(error, { scope: "root", digest: error.digest }));
  }, [error]);

  return (
    <html lang="en" data-theme="light">
      <body
        style={{
          alignItems: "center",
          background: "#f7fafb",
          color: "#0c1720",
          display: "flex",
          fontFamily: "system-ui, sans-serif",
          justifyContent: "center",
          margin: 0,
          minHeight: "100vh",
          padding: "32px",
        }}
      >
        <main style={{ maxWidth: 520 }}>
          <p style={{ fontSize: 10, letterSpacing: ".12em", opacity: 0.6 }}>
            COHORT LEARN // FATAL
          </p>
          <h1 style={{ fontSize: 34, letterSpacing: "-.05em", lineHeight: 1.05, margin: "12px 0" }}>
            The app could not start.
          </h1>
          <p style={{ color: "#4a5b66", fontSize: 14, lineHeight: 1.6 }}>
            Reload the page. If it still fails, quote reference <strong>{reference || "…"}</strong>{" "}
            to support. Your saved work stays on this device.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
            <button
              type="button"
              onClick={reset}
              style={{
                background: "#08a7b5",
                border: 0,
                borderRadius: 6,
                color: "#fff",
                cursor: "pointer",
                font: "inherit",
                padding: "11px 18px",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                border: "1px solid #cfdade",
                borderRadius: 6,
                color: "#0c1720",
                padding: "11px 18px",
                textDecoration: "none",
              }}
            >
              Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
