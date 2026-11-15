"use client";

import { useEffect, useState } from "react";
import { ApiError, certificateApi, type CertificateVerification } from "../lib/api";
import { NON_AFFILIATION, demoVerifications, issuedLabel, verifyPath } from "../lib/certificates";
import { ArrowLeft, Award, Lock } from "./Icons";
import { QRCodeSVG } from "qrcode.react";

const PRINT_COPY_KEY = "cohort_certificate_print_copy";

type State = "loading" | "ready" | "missing";

export default function CertificatePrint({ publicId }: { publicId: string }) {
  const [state, setState] = useState<State>("loading");
  const [verification, setVerification] = useState<CertificateVerification | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let active = true;
    const key = publicId.trim().toUpperCase();

    const fromSession = (): CertificateVerification | null => {
      try {
        const raw = window.sessionStorage.getItem(PRINT_COPY_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CertificateVerification;
        return parsed.public_id?.toUpperCase() === key ? parsed : null;
      } catch {
        return null;
      }
    };

    certificateApi
      .verify(publicId.trim())
      .then(result => {
        if (!active) return;
        setVerification(result);
        setState("ready");
      })
      .catch(requestError => {
        if (!active) return;
        const status = requestError instanceof ApiError ? requestError.status : 0;
        const fallback = demoVerifications[key] ?? fromSession();
        if (fallback && (status === 0 || status === 404)) {
          setVerification(fallback);
          setState("ready");
          return;
        }
        setState("missing");
      });

    return () => {
      active = false;
    };
  }, [publicId]);

  if (state === "loading") {
    return (
      <main className="print-page" aria-busy="true">
        <span className="ui-skeleton certificate-sheet" />
      </main>
    );
  }

  if (state === "missing" || !verification) {
    return (
      <main className="print-page">
        <div className="verify-missing">
          <Lock />
          <span className="mono-label">PRINT // NOT FOUND</span>
          <h1>This certificate cannot be printed.</h1>
          <p>Open it from your certificates page so the record can be loaded first.</p>
          <a className="ui-button ui-button--primary" href="/certificates">
            Back to certificates <ArrowLeft />
          </a>
        </div>
      </main>
    );
  }

  const revoked = verification.status === "revoked";
  const pageUrl = `${origin}${verifyPath(verification.public_id)}`;

  return (
    <main className="print-page">
      <div className="print-actions">
        <a href="/certificates">
          <ArrowLeft /> Back to certificates
        </a>
        <div>
          <span className="mono-label">A4 · PRINT OR SAVE AS PDF</span>
          <button type="button" className="ui-button ui-button--primary" onClick={() => window.print()}>
            Print / save as PDF
          </button>
        </div>
      </div>

      {revoked ? (
        <p className="print-revoked-note">
          This certificate is revoked. The sheet is marked so it cannot be mistaken for a valid
          credential.
        </p>
      ) : null}

      <article className={`certificate-sheet ${revoked ? "is-revoked" : ""}`}>
        <header className="certificate-sheet-head">
          <span className="technical-wordmark">
            COHORT<span>//</span>
          </span>
          <span className="mono-label">CERTIFICATE OF COMPLETION</span>
        </header>

        <div className="certificate-sheet-body">
          <div className="certificate-sheet-seal">{revoked ? <Lock /> : <Award />}</div>
          <span className="mono-label">THIS CERTIFIES THAT</span>
          <h1>{verification.learner_name}</h1>
          <p className="certificate-sheet-lede">has completed the assessed work for</p>
          <h2>{verification.title}</h2>

          <div className="certificate-sheet-meta">
            <span>Issued {issuedLabel(verification.issued_at)}</span>
            <span>Public ID {verification.public_id}</span>
            <span>{revoked ? "Status: revoked" : "Status: valid"}</span>
          </div>

          {verification.aligned_objectives.length > 0 ? (
            <div className="certificate-sheet-objectives">
              <span className="mono-label">ALIGNED TO THE PUBLISHED OBJECTIVES</span>
              <ul>
                {verification.aligned_objectives.map(objective => (
                  <li key={objective}>{objective}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <footer className="certificate-sheet-foot">
          <div className="certificate-sheet-verify">
            <div className="certificate-sheet-qr">
              <QRCodeSVG
                value={pageUrl}
                size={96}
                bgColor="#ffffff"
                fgColor="#0c1720"
                level="M"
                title={`Verification QR for ${verification.public_id}`}
              />
            </div>
            <div>
              <span className="mono-label">VERIFY AT</span>
              <code>{pageUrl}</code>
              <p>Scan the code or open the link to check this credential at any time.</p>
            </div>
          </div>

          <div className="certificate-sheet-signature">
            <span className="certificate-sign-line" />
            <strong>Cohort Learn</strong>
            <small>Academic Director</small>
          </div>
        </footer>

        <p className="certificate-sheet-affiliation">
          {verification.non_affiliation || NON_AFFILIATION}
        </p>
      </article>
    </main>
  );
}
