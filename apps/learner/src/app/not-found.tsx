import PublicShell from "../components/PublicShell";
import { ArrowRight } from "../components/Icons";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PublicShell>
      <main className="error-page shell">
        <span className="mono-label">HTTP 404 // NO SUCH PAGE</span>
        <h1>
          This page
          <br />
          <span>is not here.</span>
        </h1>
        <p>
          The link may be old, or the lesson may have moved to a different module. Everything you
          have finished is still saved.
        </p>

        <div className="error-actions">
          <a className="ui-button ui-button--primary" href="/dashboard">
            Dashboard <ArrowRight />
          </a>
          <a className="ui-button ui-button--secondary" href="/paths">
            Browse tracks
          </a>
          <a className="ui-button ui-button--secondary" href="/certificates">
            Certificates
          </a>
        </div>

        <div className="error-facts">
          <div>
            <span className="mono-label">POPULAR PAGES</span>
            <ul>
              <li>
                <a href="/paths">All tracks and modules</a>
              </li>
              <li>
                <a href="/labs">Hands-on labs</a>
              </li>
              <li>
                <a href="/readiness">Certification readiness</a>
              </li>
              <li>
                <a href="/settings">Account settings</a>
              </li>
            </ul>
          </div>
          <div>
            <span className="mono-label">STILL STUCK?</span>
            <p>
              Email support with the address you tried. We would rather fix a broken link than let
              you guess.
            </p>
            <a className="text-button" href="/contact">
              Contact support <ArrowRight />
            </a>
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
