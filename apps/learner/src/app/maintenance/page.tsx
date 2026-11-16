import PublicShell from "../../components/PublicShell";
import { Check, Clock, Terminal } from "../../components/Icons";
import Kobi from "../../components/Kobi";
import { KobiCallout } from "../../components/KobiProvider";

export const metadata = { title: "Scheduled maintenance" };

const affected = [
  "Signing in and creating an account",
  "Saving lesson progress and exam answers",
  "Starting lab containers and the terminal",
  "Payments, receipts and certificate verification",
];

const stillWorks = [
  "Lessons you already opened, from the offline cache",
  "Reading transcripts and your downloaded data export",
  "Work queued while offline — it syncs when we are back",
];

export default function MaintenancePage() {
  return (
    <PublicShell>
      <main className="maintenance-page shell">
        <div className="maintenance-banner">
          <span className="mono-label">PLANNED MAINTENANCE</span>
          <h1>
            We are shipping
            <br />
            <span>an upgrade.</span>
          </h1>
          <p>
            Cohort Learn is briefly read-only while we deploy. This page is served by the app itself,
            so if you can read it, the frontend is up and the API is the part catching up.
          </p>
          <Kobi pose="resting" size={104} decorative className="maintenance-kobi" />
        </div>

        <KobiCallout
          event="offline"
          message="Brief pause. The nest stays warm — saved work syncs when we are back."
        />

        <div className="maintenance-grid">
          <section>
            <span className="mono-label">PAUSED RIGHT NOW</span>
            <ul>
              {affected.map(item => (
                <li key={item}>
                  <Terminal /> {item}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <span className="mono-label">STILL AVAILABLE</span>
            <ul className="is-good">
              {stillWorks.map(item => (
                <li key={item}>
                  <Check /> {item}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="maintenance-actions">
          <a className="ui-button ui-button--primary" href="/dashboard">
            Retry the dashboard
          </a>
          <a className="ui-button ui-button--secondary" href="/offline">
            <Clock /> Offline page
          </a>
          <a className="ui-button ui-button--secondary" href="/status">
            Live status page
          </a>
          <a className="text-button" href="/contact">
            Tell us if this lasts longer than 30 minutes
          </a>
        </div>

        <p className="maintenance-note">
          Honest note: this route is a frontend placeholder. The API does not yet publish a
          maintenance flag, so nothing redirects here automatically — point your edge or CDN at it
          during a deploy window.
        </p>
      </main>
    </PublicShell>
  );
}
