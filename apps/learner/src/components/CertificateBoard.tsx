"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, certificateApi, type CertificateKind } from "../lib/api";
import {
  NON_AFFILIATION,
  buildCertificateView,
  certificateKindLabel,
  certificateKindRule,
  demoCertificateViews,
  demoOwnPortfolio,
  isSlugValid,
  issuedLabel,
  linkedInUrl,
  openBadgeCredential,
  verifyPath,
  type CertificateView,
} from "../lib/certificates";
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileCheck,
  Linkedin,
  Lock,
  QrCode,
} from "./Icons";
import { QRCodeSVG } from "qrcode.react";
import Kobi from "./Kobi";
import { KobiCallout } from "./KobiProvider";

const PRINT_COPY_KEY = "cohort_certificate_print_copy";

type FilterKey = "all" | CertificateKind | "revoked";

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

export default function CertificateBoard() {
  const { mode, user } = useAuth();
  const live = mode === "live";

  const [views, setViews] = useState<CertificateView[]>(demoCertificateViews);
  const [loading, setLoading] = useState(live);
  const [preview, setPreview] = useState(!live);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [notice, setNotice] = useState("");
  const [origin, setOrigin] = useState("");

  const [portfolio, setPortfolio] = useState(demoOwnPortfolio);
  const [slug, setSlug] = useState(demoOwnPortfolio.slug);
  const [isPublic, setIsPublic] = useState(demoOwnPortfolio.is_public);
  const [savingPortfolio, setSavingPortfolio] = useState(false);
  const [portfolioNotice, setPortfolioNotice] = useState("");
  const [portfolioError, setPortfolioError] = useState("");

  const [lookup, setLookup] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  /* --------------------------------------------------------- certificates */
  useEffect(() => {
    if (!live) {
      setPreview(true);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError("");

    (async () => {
      try {
        const page = await certificateApi.list();
        const records = page.results;
        const verifications = await Promise.allSettled(
          records.map(record => certificateApi.verify(record.public_id)),
        );
        if (!active) return;
        setViews(
          records.map((record, index) => {
            const verification = verifications[index];
            return buildCertificateView(
              record,
              verification.status === "fulfilled" ? verification.value : null,
            );
          }),
        );
        setPreview(false);
      } catch (error) {
        if (!active) return;
        const status = error instanceof ApiError ? error.status : 0;
        if (status === 0 || status === 404 || status === 405 || status === 501) {
          setViews(demoCertificateViews);
          setPreview(true);
        } else {
          setViews([]);
          setLoadError(
            error instanceof ApiError
              ? error.message
              : "Unable to load your certificates right now.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    certificateApi
      .ownPortfolio()
      .then(next => {
        if (!active) return;
        setPortfolio(next);
        setSlug(next.slug);
        setIsPublic(next.is_public);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [live]);

  const counts = useMemo(() => {
    const valid = views.filter(view => view.record.status === "valid");
    const revoked = views.filter(view => view.record.status === "revoked");
    return {
      valid: valid.length,
      revoked: revoked.length,
      level: valid.filter(view => view.record.kind === "level").length,
      exam: valid.filter(view => view.record.kind === "exam").length,
      track: valid.filter(view => view.record.kind === "track").length,
    };
  }, [views]);

  const visible = useMemo(() => {
    if (filter === "all") return views;
    if (filter === "revoked") return views.filter(view => view.record.status === "revoked");
    return views.filter(view => view.record.kind === filter);
  }, [filter, views]);

  const filters: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: "all", label: "All", count: views.length },
    { key: "level", label: "Level", count: counts.level },
    { key: "exam", label: "Platform exam", count: counts.exam },
    { key: "track", label: "Track", count: counts.track },
  ];
  if (counts.revoked > 0) {
    filters.push({ key: "revoked", label: "Revoked", count: counts.revoked });
  }

  const publicUrl = `${origin}/portfolio/${slug}`;

  const recordNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(current => (current === message ? "" : current)), 6000);
  }, []);

  /* ------------------------------------------------------------- actions */
  async function downloadPdf(view: CertificateView) {
    const printPath = `/certificates/${encodeURIComponent(view.record.public_id)}/print`;
    if (preview) {
      window.sessionStorage.setItem(
        PRINT_COPY_KEY,
        JSON.stringify({
          public_id: view.record.public_id,
          title: view.title,
          learner_name: user?.name ?? "Cohort learner",
          issued_at: view.record.issued_at,
          status: view.record.status,
          aligned_objectives: view.objectives,
          non_affiliation: NON_AFFILIATION,
          projects: view.projects,
        }),
      );
      window.open(printPath, "_blank", "noopener");
      return;
    }
    try {
      const blob = await certificateApi.downloadPdf(view.record.id);
      saveBlob(blob, `${view.record.public_id}.pdf`);
      recordNotice("Certificate PDF downloaded.");
    } catch {
      window.sessionStorage.setItem(
        PRINT_COPY_KEY,
        JSON.stringify({
          public_id: view.record.public_id,
          title: view.title,
          learner_name: user?.name ?? "Cohort learner",
          issued_at: view.record.issued_at,
          status: view.record.status,
          aligned_objectives: view.objectives,
          non_affiliation: NON_AFFILIATION,
          projects: view.projects,
        }),
      );
      recordNotice("The PDF service is not answering. Opening the print view — save it as PDF there.");
      window.open(printPath, "_blank", "noopener");
    }
  }

  async function shareLink(view: CertificateView) {
    const url = `${origin}${verifyPath(view.record.public_id)}`;
    const copied = await copyText(url);
    recordNotice(copied ? "Verification link copied." : `Verification link: ${url}`);
  }

  function openLinkedIn(view: CertificateView) {
    const url = linkedInUrl({
      title: view.title,
      publicId: view.record.public_id,
      issuedAt: view.record.issued_at,
      verifyUrl: `${origin}${verifyPath(view.record.public_id)}`,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function downloadBadge(view: CertificateView) {
    const credential = openBadgeCredential({
      verification: {
        public_id: view.record.public_id,
        learner_name: user?.name ?? "Cohort learner",
        title: view.title,
        issued_at: view.record.issued_at,
        status: view.record.status,
        aligned_objectives: view.objectives,
        non_affiliation: NON_AFFILIATION,
        projects: view.projects,
      },
      verifyUrl: `${origin}${verifyPath(view.record.public_id)}`,
      issuedTo: user?.email,
    });
    saveBlob(
      new Blob([JSON.stringify(credential, null, 2)], { type: "application/ld+json" }),
      `${view.record.public_id}.openbadge.json`,
    );
    recordNotice("Open Badge 3.0 credential downloaded.");
  }

  async function savePortfolio(event: FormEvent) {
    event.preventDefault();
    setPortfolioError("");
    setPortfolioNotice("");

    if (!isSlugValid(slug)) {
      setPortfolioError("Use lowercase letters, numbers and dashes only, up to 50 characters.");
      return;
    }

    setSavingPortfolio(true);
    try {
      if (preview) {
        setPortfolio(previous => ({ ...previous, slug, is_public: isPublic }));
        setPortfolioNotice(
          isPublic
            ? "Portfolio is public in this preview. The live service stores this address."
            : "Portfolio is hidden in this preview. The live service stores this setting.",
        );
        return;
      }
      const saved = await certificateApi.savePortfolio({ slug, is_public: isPublic });
      setPortfolio(saved);
      setPortfolioNotice("Portfolio settings saved.");
    } catch (error) {
      setPortfolioError(
        error instanceof ApiError ? error.message : "The portfolio settings could not be saved.",
      );
    } finally {
      setSavingPortfolio(false);
    }
  }

  async function copyPortfolioLink() {
    const copied = await copyText(publicUrl);
    setPortfolioNotice(copied ? "Portfolio link copied." : `Portfolio link: ${publicUrl}`);
  }

  function verifyLookup(event: FormEvent) {
    event.preventDefault();
    const value = lookup.trim();
    if (!value) return;
    window.location.href = verifyPath(value);
  }

  if (loading) {
    return (
      <main className="certificates-page shell">
        <div className="certificates-heading">
          <div>
            <span className="mono-label">CREDENTIALS // YOUR RECORD</span>
            <h1>
              Proof that
              <br />
              <span>travels with you.</span>
            </h1>
          </div>
        </div>
        <div className="certificate-loading" aria-busy="true">
          {[0, 1, 2].map(index => (
            <span className="ui-skeleton" key={index} />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="certificates-page shell">
      <div className="certificates-heading">
        <div>
          <span className="mono-label">CREDENTIALS // YOUR RECORD</span>
          <h1>
            Proof that
            <br />
            <span>travels with you.</span>
          </h1>
          <p>
            Every certificate has a public ID, a verification page and a downloadable PDF. Approved
            projects travel with it on your portfolio.
          </p>
        </div>
        <div className="credential-tally">
          <span className="mono-label">VALID CERTIFICATES</span>
          <strong>{counts.valid}</strong>
          <small>
            {counts.revoked > 0
              ? `${counts.revoked} revoked · still listed for transparency`
              : "All credentials in good standing"}
          </small>
          <div className="credential-tally-row">
            <span>Level {counts.level}</span>
            <span>Exam {counts.exam}</span>
            <span>Track {counts.track}</span>
          </div>
        </div>
        <Kobi
          pose={counts.valid > 0 ? "nest-complete" : "hello"}
          size={96}
          decorative
          className="certificate-kobi"
        />
      </div>

      <KobiCallout
        event={counts.valid > 0 ? "completed" : "empty"}
        message={
          counts.valid > 0
            ? "Nest complete! Your credentials travel with you."
            : "No nest yet. Finish a level and the first certificate lands here."
        }
      />

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {live
              ? "The certificate service is not mounted on this server yet, so these credentials and the portfolio settings are a local sample."
              : "Connect the API to issue real certificates. This sample shows the list, download, sharing and verification flow."}
          </span>
        </div>
      ) : null}

      {loadError ? (
        <p className="path-source path-source--warn" role="alert">
          {loadError} Refresh to try again.
        </p>
      ) : null}

      {notice ? (
        <p className="certificate-notice" role="status">
          {notice}
        </p>
      ) : null}

      <section className="certificate-panel">
        <div className="panel-heading">
          <div>
            <span className="mono-label">CERTIFICATES</span>
            <h2>Download, share or verify</h2>
          </div>
          <span className="mono-label">{visible.length} SHOWN</span>
        </div>

        <div className="certificate-filters" aria-label="Filter certificates">
          {filters.map(item => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              className={`certificate-filter ${filter === item.key ? "is-active" : ""}`}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
              <span>{item.count}</span>
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="certificate-empty">
            <Award />
            <h2>No certificate here yet.</h2>
            <p>
              {filter === "all"
                ? "Finish every unit and project in a level, pass a proctored platform exam, or complete all four levels for a track certificate."
                : "Nothing matches this filter. Try another type."}
            </p>
            <a className="ui-button ui-button--primary" href="/readiness">
              Open the readiness gate <ArrowRight />
            </a>
          </div>
        ) : (
          <div className="certificate-stack">
            {visible.map(view => {
              const valid = view.record.status === "valid";
              return (
                <article
                  className={`certificate-card ${valid ? "is-earned" : "is-revoked"}`}
                  key={view.record.id}
                >
                  <div className="certificate-seal">{valid ? <Award /> : <Lock />}</div>
                  {valid ? (
                    <Kobi pose="nest-complete" size={24} decorative className="certificate-card-kobi" />
                  ) : null}

                  <div className="certificate-body">
                    <div className="certificate-top">
                      <span className="mono-label">
                        {certificateKindLabel(view.record.kind).toUpperCase()} //{" "}
                        {view.record.exam_code || "COHORT LEARN"}
                      </span>
                      <span className={`project-status ${valid ? "is-approved" : "is-changes"}`}>
                        {valid ? <Check /> : <Lock />}
                        {valid ? "Valid" : "Revoked"}
                      </span>
                    </div>

                    <h2>{view.title}</h2>
                    <p className="certificate-issued">
                      Issued {issuedLabel(view.record.issued_at)} · Public ID{" "}
                      <code>{view.record.public_id}</code>
                    </p>

                    {!valid && view.revokedReason ? (
                      <p className="certificate-revoked-note">
                        <Lock /> {view.revokedReason}
                      </p>
                    ) : null}

                    <div className="certificate-facts">
                      <span>
                        <Check /> {view.objectives.length} aligned objective
                        {view.objectives.length === 1 ? "" : "s"}
                      </span>
                      <span>
                        <Check /> {view.projects.length} project
                        {view.projects.length === 1 ? "" : "s"} attached
                      </span>
                      <span>
                        <QrCode /> QR and public verification page
                      </span>
                    </div>

                    {view.objectives.length > 0 ? (
                      <details className="certificate-objectives">
                        <summary>
                          Aligned objectives <ChevronDown />
                        </summary>
                        <ul>
                          {view.objectives.map(objective => (
                            <li key={objective}>{objective}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}

                    <div className="certificate-verify-row">
                      <span className="mono-label">VERIFY</span>
                      <code className="certificate-url">
                        {origin}
                        {verifyPath(view.record.public_id)}
                      </code>
                      <a href={verifyPath(view.record.public_id)}>
                        Open page <ExternalLink />
                      </a>
                    </div>
                  </div>

                  <div className="certificate-actions">
                    <button
                      type="button"
                      className="ui-button ui-button--primary"
                      onClick={() => void downloadPdf(view)}
                    >
                      <Download /> Download PDF
                    </button>
                    <button
                      type="button"
                      className="ui-button ui-button--secondary"
                      onClick={() => void shareLink(view)}
                    >
                      <Copy /> Copy link
                    </button>
                    <button
                      type="button"
                      className="ui-button ui-button--secondary"
                      onClick={() => openLinkedIn(view)}
                    >
                      <Linkedin /> Add to LinkedIn
                    </button>
                    <button
                      type="button"
                      className="ui-button ui-button--secondary"
                      onClick={() => downloadBadge(view)}
                    >
                      <FileCheck /> Open Badge 3.0
                    </button>
                    <small>PDF, LinkedIn prefill and a wallet-ready credential.</small>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="certificate-lower">
        <section className="certificate-panel">
          <div className="panel-heading">
            <div>
              <span className="mono-label">PUBLIC PORTFOLIO</span>
              <h2>One link for your CV</h2>
            </div>
            <span className={`project-status ${isPublic ? "is-approved" : "is-ready"}`}>
              {isPublic ? <Check /> : <Lock />}
              {isPublic ? "Public" : "Private"}
            </span>
          </div>

          <p className="panel-muted portfolio-intro">
            Only approved projects and valid certificates appear. Turn it off and the link stops
            resolving immediately.
          </p>

          <form className="portfolio-form" onSubmit={savePortfolio}>
            <label className="portfolio-switch">
              <span>
                <strong>Show my portfolio publicly</strong>
                <small>Visitors see your name, approved projects and valid certificates.</small>
              </span>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={event => setIsPublic(event.target.checked)}
              />
            </label>

            <label>
              Portfolio address
              <div className="portfolio-slug">
                <span>{origin || "https://cohort.learn"}/portfolio/</span>
                <input
                  value={slug}
                  onChange={event => setSlug(event.target.value.toLowerCase())}
                  spellCheck={false}
                  autoCapitalize="none"
                  aria-describedby="portfolio-slug-hint"
                />
              </div>
            </label>
            <p className="field-hint" id="portfolio-slug-hint">
              Lowercase letters, numbers and dashes. Example: ama-nyarko.
            </p>

            {portfolioError ? (
              <p className="form-error" role="alert">
                {portfolioError}
              </p>
            ) : null}
            {portfolioNotice ? (
              <p className="check-feedback is-correct" role="status">
                {portfolioNotice}
              </p>
            ) : null}

            <div className="portfolio-actions">
              <button
                type="submit"
                className="ui-button ui-button--primary"
                disabled={savingPortfolio}
              >
                {savingPortfolio ? "Saving…" : "Save settings"} <ArrowRight />
              </button>
              <button
                type="button"
                className="ui-button ui-button--secondary"
                onClick={() => void copyPortfolioLink()}
                disabled={!isPublic}
              >
                <Copy /> Copy link
              </button>
              <a
                className={`ui-button ui-button--secondary ${isPublic ? "" : "is-disabled"}`}
                href={`/portfolio/${slug}`}
                aria-disabled={!isPublic}
                onClick={event => {
                  if (!isPublic) event.preventDefault();
                }}
              >
                Preview <ExternalLink />
              </a>
            </div>

            <dl className="portfolio-counts">
              <div>
                <dt>Projects</dt>
                <dd>{portfolio.projects.length} approved</dd>
              </div>
              <div>
                <dt>Certificates</dt>
                <dd>{counts.valid} valid</dd>
              </div>
              <div>
                <dt>Verification</dt>
                <dd>Each certificate has its own public page</dd>
              </div>
            </dl>
          </form>
        </section>

        <section className="certificate-panel">
          <div className="panel-heading">
            <div>
              <span className="mono-label">ISSUING RULES</span>
              <h2>What earns each certificate</h2>
            </div>
            <span className="mono-label">COMPUTED, NOT REQUESTED</span>
          </div>

          <div className="certificate-rules">
            {(["level", "exam", "track"] as CertificateKind[]).map(kind => (
              <div key={kind}>
                <span className="mono-label">{certificateKindLabel(kind).toUpperCase()}</span>
                <strong>{certificateKindRule(kind)}</strong>
              </div>
            ))}
          </div>

          <form className="verify-lookup" onSubmit={verifyLookup}>
            <label htmlFor="verify-id">
              Check any certificate ID
              <div>
                <input
                  id="verify-id"
                  value={lookup}
                  onChange={event => setLookup(event.target.value)}
                  placeholder="CHT-SEC-2027-04821"
                  spellCheck={false}
                />
                <button type="submit" className="ui-button ui-button--secondary">
                  Verify <ArrowRight />
                </button>
              </div>
            </label>
          </form>

          <div className="certificate-preview-links">
            <span className="mono-label">TRY THE PUBLIC PAGES</span>
            <a href="/verify/CHT-SEC-2027-04821">
              Valid sample <ExternalLink />
            </a>
            <a href="/verify/CHT-EXP-2026-01188">
              Revoked sample <ExternalLink />
            </a>
            <a href={`/portfolio/${demoOwnPortfolio.slug}`}>
              Sample portfolio <ExternalLink />
            </a>
          </div>

          <p className="certificate-affiliation">
            Certificates state that they are aligned to the published objectives of the vendor exam,
            and that Cohort Learn is not affiliated with the vendor. Revocation keeps the public page
            live and shows the credential as revoked.
          </p>
        </section>
      </div>

      <section className="certificate-qr-strip">
        <div>
          <span className="mono-label">SAMPLE QR</span>
          <h2>Scan to verify</h2>
          <p>
            Each printed certificate carries a QR code pointing at its public verification page, so a
            recruiter can check it without an account.
          </p>
        </div>
        <div className="certificate-qr">
          <QRCodeSVG
            value={`${origin}${verifyPath("CHT-SEC-2027-04821")}`}
            size={116}
            bgColor="transparent"
            fgColor="currentColor"
            level="M"
            title="Sample certificate verification QR"
          />
        </div>
      </section>
    </main>
  );
}

