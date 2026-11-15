"use client";

import { useEffect, useState } from "react";
import { ApiError, certificateApi, type PublicPortfolio } from "../lib/api";
import {
  NON_AFFILIATION,
  certificateKindLabel,
  demoPublicPortfolio,
  shortIssued,
  verifyPath,
} from "../lib/certificates";
import { ArrowRight, Award, Check, ExternalLink, FolderCode, Lock } from "./Icons";

type State = "loading" | "ready" | "missing" | "error";

export default function PublicPortfolioView({ slug }: { slug: string }) {
  const [state, setState] = useState<State>("loading");
  const [portfolio, setPortfolio] = useState<PublicPortfolio | null>(null);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setState("loading");
    setError("");
    setPreview(false);

    const demo = slug === demoPublicPortfolio.slug ? demoPublicPortfolio : null;

    certificateApi
      .publicPortfolio(slug)
      .then(result => {
        if (!active) return;
        setPortfolio(result);
        setState("ready");
      })
      .catch(requestError => {
        if (!active) return;
        const status = requestError instanceof ApiError ? requestError.status : 0;
        if (demo && (status === 0 || status === 404)) {
          setPortfolio(demo);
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
            : "The portfolio could not be reached.",
        );
        setState("error");
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (state === "loading") {
    return (
      <main className="portfolio-page shell" aria-busy="true">
        <span className="ui-skeleton portfolio-skeleton" />
        <span className="ui-skeleton portfolio-skeleton" />
      </main>
    );
  }

  if (state === "missing") {
    return (
      <main className="portfolio-page shell">
        <div className="verify-missing">
          <Lock />
          <span className="mono-label">PORTFOLIO // NOT FOUND</span>
          <h1>This portfolio is not public.</h1>
          <p>
            The owner may have turned it off, or the address may be wrong. Ask them for the link from
            their certificates page.
          </p>
          <a className="ui-button ui-button--primary" href="/">
            Back to Cohort Learn <ArrowRight />
          </a>
        </div>
      </main>
    );
  }

  if (state === "error" || !portfolio) {
    return (
      <main className="portfolio-page shell">
        <div className="verify-missing">
          <Lock />
          <span className="mono-label">PORTFOLIO // UNAVAILABLE</span>
          <h1>The portfolio is not answering.</h1>
          <p>{error || "Try again in a moment."}</p>
          <button
            type="button"
            className="ui-button ui-button--primary"
            onClick={() => window.location.reload()}
          >
            Try again <ArrowRight />
          </button>
        </div>
      </main>
    );
  }

  const validCertificates = portfolio.certificates.filter(
    certificate => certificate.status === "valid",
  );

  return (
    <main className="portfolio-page shell">
      <header className="portfolio-hero">
        <div>
          <span className="mono-label">VERIFIED PORTFOLIO // COHORT LEARN</span>
          <h1>{portfolio.learner_name}</h1>
          <p>
            Approved project work and valid certificates, published by the learner. Every
            certificate links to a public verification page.
          </p>
        </div>
        <div className="portfolio-summary">
          <div>
            <strong>{portfolio.projects.length}</strong>
            <span>approved projects</span>
          </div>
          <div>
            <strong>{validCertificates.length}</strong>
            <span>valid certificates</span>
          </div>
        </div>
      </header>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            This sample portfolio shows what a recruiter sees. The portfolio service is not connected
            on this server.
          </span>
        </div>
      ) : null}

      <section className="portfolio-block">
        <div className="panel-heading">
          <div>
            <span className="mono-label">CERTIFICATES</span>
            <h2>Verified credentials</h2>
          </div>
          <span className="mono-label">{validCertificates.length} VALID</span>
        </div>

        {validCertificates.length === 0 ? (
          <p className="panel-muted">No certificates are published yet.</p>
        ) : (
          <div className="portfolio-certificates">
            {validCertificates.map(certificate => (
              <a
                className="portfolio-certificate"
                href={verifyPath(certificate.public_id)}
                key={certificate.id}
              >
                <span className="certificate-seal">
                  <Award />
                </span>
                <div>
                  <span className="mono-label">
                    {certificateKindLabel(certificate.kind).toUpperCase()}
                  </span>
                  <strong>{certificate.exam_code || certificate.public_id}</strong>
                  <small>
                    Issued {shortIssued(certificate.issued_at)} · {certificate.public_id}
                  </small>
                </div>
                <Check />
              </a>
            ))}
          </div>
        )}
      </section>

      <section className="portfolio-block">
        <div className="panel-heading">
          <div>
            <span className="mono-label">PROJECTS</span>
            <h2>Approved work</h2>
          </div>
          <span className="mono-label">MENTOR REVIEWED</span>
        </div>

        {portfolio.projects.length === 0 ? (
          <p className="panel-muted">No projects are published yet.</p>
        ) : (
          <div className="portfolio-projects">
            {portfolio.projects.map(project => (
              <article className="portfolio-project" key={project.repo_url}>
                <div className="portfolio-project-icon">
                  <FolderCode />
                </div>
                <h3>{project.title}</h3>
                <div className="portfolio-project-links">
                  <a href={project.repo_url} target="_blank" rel="noreferrer">
                    Repository <ExternalLink />
                  </a>
                  {project.live_url ? (
                    <a href={project.live_url} target="_blank" rel="noreferrer">
                      Live demo <ExternalLink />
                    </a>
                  ) : (
                    <span>No deployed link</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="portfolio-footer">
        <p>{NON_AFFILIATION}</p>
        <p>
          Published by the learner from their Cohort Learn account. Turning the portfolio off makes
          this page stop resolving.
        </p>
      </footer>
    </main>
  );
}
