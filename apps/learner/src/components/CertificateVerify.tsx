"use client";

import { useEffect, useState } from "react";
import { ApiError, certificateApi, type CertificateVerification } from "../lib/api";
import { NON_AFFILIATION, demoVerifications, issuedLabel, verifyPath } from "../lib/certificates";
import { ArrowRight, Check, Copy, ExternalLink, Lock, QrCode } from "./Icons";
import { QRCodeSVG } from "qrcode.react";

type State = "loading" | "ready" | "missing" | "error";

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export default function CertificateVerify({ publicId }: { publicId: string }) {
  const [state, setState] = useState<State>("loading");
  const [verification, setVerification] = useState<CertificateVerification | null>(null);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const [notice, setNotice] = useState("");
  const [lookup, setLookup] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let active = true;
    setState("loading");
    setError("");
    setPreview(false);

    const demo = demoVerifications[publicId.trim().toUpperCase()];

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
        if (demo && (status === 0 || status === 404)) {
          setVerification(demo);
          setPreview(true);
          setState("ready");
          return;
        }
        if (status === 404) {
          setState("missing");
          return;
        }
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : "The verification service could not be reached.",
        );
        setState("error");
      });

    return () => {
      active = false;
    };
  }, [publicId]);

  const pageUrl = `${origin}${verifyPath(verification?.public_id ?? publicId)}`;
  const valid = verification?.status === "valid";

  async function copyPageLink() {
    const copied = await copyText(pageUrl);
    setNotice(copied ? "Verification link copied." : pageUrl);
  }

  if (state === "loading") {
    return (
      <main className="verify-page shell" aria-busy="true">
        <span className="ui-skeleton verify-skeleton" />
        <span className="ui-skeleton verify-skeleton" />
      </main>
    );
  }

  if (state === "missing") {
    return (
      <main className="verify-page shell">
        <div className="verify-missing">
          <Lock />
          <span className="mono-label">VERIFY // NOT FOUND</span>
          <h1>No certificate matches that ID.</h1>
          <p>
            Check the public ID on the certificate. It looks like{" "}
            <code>CHT-SEC-2027-04821</code> and is printed next to the QR code.
          </p>
          <a className="ui-button ui-button--primary" href="/certificates">
            Back to certificates <ArrowRight />
          </a>
        </div>
      </main>
    );
  }

  if (state === "error" || !verification) {
    return (
      <main className="verify-page shell">
        <div className="verify-missing">
          <Lock />
          <span className="mono-label">VERIFY // UNAVAILABLE</span>
          <h1>Verification is not answering.</h1>
          <p>{error || "Try again in a moment."}</p>
          <button type="button" className="ui-button ui-button--primary" onClick={() => window.location.reload()}>
            Try again <ArrowRight />
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="verify-page shell">
      <a className="back-link" href="/certificates">
        Certificates
      </a>

      <section className={`verify-hero ${valid ? "is-valid" : "is-revoked"}`}>
        <div className="verify-seal">{valid ? <Check /> : <Lock />}</div>
        <div className="verify-hero-copy">
          <span className="mono-label">
            {valid ? "CERTIFICATE VERIFIED // VALID" : "CERTIFICATE REVOKED // DO NOT ACCEPT"}
          </span>
          <h1>{verification.title}</h1>
          <p>
            Awarded to <strong>{verification.learner_name}</strong> on{" "}
            {issuedLabel(verification.issued_at)}.
          </p>
          {!valid ? (
            <p className="verify-revoked-reason">
              {verification.revoked_reason ||
                "The issuer withdrew this certificate. Treat it as invalid."}
            </p>
          ) : null}
        </div>
        <div className="verify-qr">
          <QRCodeSVG
            value={pageUrl}
            size={112}
            bgColor="transparent"
            fgColor="currentColor"
            level="M"
            title={`Verification QR for ${verification.public_id}`}
          />
          <span className="mono-label">SCAN TO VERIFY</span>
        </div>
      </section>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            This is a sample record because the certificate service is not connected on this server.
          </span>
        </div>
      ) : null}

      {notice ? (
        <p className="certificate-notice" role="status">
          {notice}
        </p>
      ) : null}

      <div className="verify-layout">
        <section className="verify-document">
          <div className="panel-heading">
            <div>
              <span className="mono-label">CREDENTIAL RECORD</span>
              <h2>What was checked</h2>
            </div>
            <span className={`project-status ${valid ? "is-approved" : "is-changes"}`}>
              {valid ? <Check /> : <Lock />}
              {valid ? "Valid" : "Revoked"}
            </span>
          </div>

          <dl className="verify-fields">
            <div>
              <dt>Learner</dt>
              <dd>{verification.learner_name}</dd>
            </div>
            <div>
              <dt>Public ID</dt>
              <dd>
                <code>{verification.public_id}</code>
              </dd>
            </div>
            <div>
              <dt>Issued</dt>
              <dd>{issuedLabel(verification.issued_at)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{valid ? "Valid — issued and not revoked" : "Revoked by the issuer"}</dd>
            </div>
          </dl>

          <div className="verify-section">
            <span className="mono-label">ALIGNED OBJECTIVES</span>
            {verification.aligned_objectives.length === 0 ? (
              <p className="panel-muted">No objectives are attached to this credential.</p>
            ) : (
              <ul className="verify-objectives">
                {verification.aligned_objectives.map(objective => (
                  <li key={objective}>
                    <Check /> {objective}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="verify-section">
            <span className="mono-label">PROJECTS ATTACHED</span>
            {verification.projects.length === 0 ? (
              <p className="panel-muted">No projects are attached to this credential.</p>
            ) : (
              <ul className="verify-projects">
                {verification.projects.map(project => (
                  <li key={project.repo_url}>
                    <div>
                      <strong>{project.title}</strong>
                      <a href={project.repo_url} target="_blank" rel="noreferrer">
                        {project.repo_url.replace(/^https?:\/\//, "")} <ExternalLink />
                      </a>
                      {project.live_url ? (
                        <a href={project.live_url} target="_blank" rel="noreferrer">
                          {project.live_url.replace(/^https?:\/\//, "")} <ExternalLink />
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="verify-affiliation">{verification.non_affiliation || NON_AFFILIATION}</p>
        </section>

        <aside className="verify-side">
          <div className="verify-side-card">
            <span className="mono-label">PUBLIC LINK</span>
            <code className="certificate-url">{pageUrl}</code>
            <button
              type="button"
              className="ui-button ui-button--secondary"
              onClick={() => void copyPageLink()}
            >
              <Copy /> Copy link
            </button>
          </div>

          <div className="verify-side-card">
            <span className="mono-label">CHECK ANOTHER</span>
            <form
              className="verify-lookup stacked"
              onSubmit={event => {
                event.preventDefault();
                if (lookup.trim()) window.location.href = verifyPath(lookup.trim());
              }}
            >
              <label htmlFor="verify-another">
                Certificate ID
                <input
                  id="verify-another"
                  value={lookup}
                  onChange={event => setLookup(event.target.value)}
                  placeholder="CHT-SEC-2027-04821"
                  spellCheck={false}
                />
              </label>
              <button type="submit" className="ui-button ui-button--primary">
                Verify <ArrowRight />
              </button>
            </form>
          </div>

          <div className="verify-side-card verify-side-note">
            <QrCode />
            <p>
              The QR code and the public link always resolve to the issuer's current record, so a
              revoked certificate cannot be passed off as valid.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
