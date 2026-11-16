"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocale } from "./LocaleProvider";
import { AlertTriangle, ArrowRight, Check, Clock, RotateCcw } from "./Icons";
import {
  activeIncidents,
  demoIncidents,
  demoMaintenance,
  demoServices,
  healthEndpoint,
  incidentStateLabels,
  recentIncidents,
  runnerEndpoint,
  serviceBlurb,
  serviceHistory,
  serviceLabels,
  servicesFromHealth,
  severityLabels,
  stateLabels,
  upcomingMaintenance,
  type HealthPayload,
  type Incident,
  type ServiceState,
  type ServiceStatus,
} from "../lib/status";

const SUBSCRIBE_KEY = "cohort_status_subscription";
const REFRESH_MS = 60_000;

type Source = "demo" | "live" | "stale";

const summaryCopy: Record<ServiceState, string> = {
  operational: "Every probe we can run from your browser came back green.",
  degraded:
    "One or more services are slower than normal. Learning still works; expect delays in the affected area.",
  maintenance: "A planned change is in progress. The affected service will be back at the posted time.",
  outage: "A service is down. We are on it — check the incident timeline for updates.",
  unknown: "No live probes have reported yet, so this page shows its last known state.",
};

function barLabel(state: ServiceState, daysAgo: number): string {
  const when = daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`;
  return `${stateLabels[state]} — ${when}`;
}

export default function StatusBoard() {
  const { formatDate, formatNumber } = useLocale();
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  const [services, setServices] = useState<ServiceStatus[]>(demoServices);
  const [source, setSource] = useState<Source>("demo");
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const probe = useCallback(async () => {
    const healthUrl = healthEndpoint(base);
    if (!healthUrl) {
      setSource("demo");
      return;
    }
    setRefreshing(true);
    try {
      const options: RequestInit = { signal: AbortSignal.timeout(6000), cache: "no-store" };
      const [healthResult, runnerResult] = await Promise.allSettled([
        fetch(healthUrl, options).then(response => response.json() as Promise<HealthPayload>),
        fetch(runnerEndpoint(base) as string, options).then(
          response => response.json() as Promise<{ status?: string }>,
        ),
      ]);
      if (healthResult.status === "rejected") {
        setSource("stale");
        setServices(demoServices);
        return;
      }
      const runner =
        runnerResult.status === "fulfilled" ? (runnerResult.value.status ?? "unknown") : null;
      setServices(servicesFromHealth(healthResult.value, runner));
      setSource("live");
    } catch {
      setSource("stale");
      setServices(demoServices);
    } finally {
      setCheckedAt(new Date());
      setRefreshing(false);
    }
  }, [base]);

  useEffect(() => {
    void probe();
    const timer = window.setInterval(() => void probe(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [probe]);

  useEffect(() => {
    const stored = window.localStorage.getItem(SUBSCRIBE_KEY);
    if (stored) setSubscribed(true);
  }, []);

  const overall = useMemo<ServiceState>(() => {
    const states = services.map(service => service.state);
    if (states.length === 0 || states.every(state => state === "unknown")) return "unknown";
    const order: ServiceState[] = ["operational", "maintenance", "degraded", "outage"];
    return order.reduce<ServiceState>(
      (worst, state) => (states.includes(state) ? state : worst),
      "operational",
    );
  }, [services]);

  const openIncidents = useMemo(() => activeIncidents(demoIncidents), []);
  const history = useMemo(() => recentIncidents(demoIncidents), []);
  const maintenance = useMemo(() => upcomingMaintenance([demoMaintenance]), []);

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return;
    window.localStorage.setItem(SUBSCRIBE_KEY, trimmed);
    setSubscribed(true);
    setEmail("");
  }

  const checkedLabel = checkedAt
    ? formatDate(checkedAt, { hour: "2-digit", minute: "2-digit" })
    : "waiting for the first probe";

  return (
    <main className="status-page shell">
      <div className="status-heading">
        <div>
          <span className="mono-label">SYSTEM // STATUS</span>
          <h1>
            Is everything
            <br />
            <span>working?</span>
          </h1>
          <p>
            The honest answer, checked from your browser. Nothing here is a marketing badge: if a
            probe fails, the page says so.
          </p>
        </div>
        <div className={`status-badge is-${overall}`}>
          <span className="status-dot" aria-hidden="true" />
          <span className="mono-label">CURRENT STATE</span>
          <strong>{stateLabels[overall]}</strong>
          <small>{summaryCopy[overall]}</small>
        </div>
      </div>

      <div className="status-toolbar">
        <span>
          <Clock /> Last checked {checkedLabel}
        </span>
        <button type="button" className="text-button" onClick={() => void probe()} disabled={refreshing}>
          <RotateCcw /> {refreshing ? "Checking…" : "Check again"}
        </button>
      </div>

      {source !== "live" ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {source === "stale"
              ? "The status API did not answer from this browser, so the sample history below is not a live measurement."
              : "The status API is not connected. This is a realistic sample so the page can be reviewed end to end."}
          </span>
        </div>
      ) : null}

      {openIncidents.length > 0 ? (
        <section className="status-open" aria-live="polite">
          <span className="mono-label">ACTIVE INCIDENT</span>
          <h2>{openIncidents[0].title}</h2>
          <p>{openIncidents[0].summary}</p>
        </section>
      ) : null}

      <section className="status-services" aria-label="Service status">
        <div className="status-services-head">
          <span className="mono-label">SERVICE</span>
          <span className="mono-label">LAST 90 DAYS</span>
          <span className="mono-label">UPTIME</span>
          <span className="mono-label">STATE</span>
        </div>
        {services.map(service => {
          const bars = serviceHistory(service);
          const unknown = service.state === "unknown";
          return (
            <article className="status-service" key={service.key}>
              <div className="status-service-name">
                <strong>{serviceLabels[service.key]}</strong>
                <small>{serviceBlurb[service.key]}</small>
                {service.note ? <em>{service.note}</em> : null}
              </div>
              <div className={`status-bars ${unknown ? "is-unknown" : ""}`} aria-hidden="true">
                {bars.map((state, index) => (
                  <span
                    className={`status-bar is-${state}`}
                    key={index}
                    title={barLabel(state, bars.length - 1 - index)}
                  />
                ))}
              </div>
              <div className="status-uptime">
                <strong>{unknown ? "—" : `${formatNumber(service.uptime, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}</strong>
                <small>{unknown ? "not probed" : service.latencyMs > 0 ? `${formatNumber(service.latencyMs)} ms` : "no latency probe"}</small>
              </div>
              <span className={`status-pill is-${service.state}`}>
                <span className="status-dot" aria-hidden="true" />
                {stateLabels[service.state]}
              </span>
            </article>
          );
        })}
        <p className="status-legend">
          <span className="status-bar is-operational" /> Operational
          <span className="status-bar is-degraded" /> Degraded
          <span className="status-bar is-maintenance" /> Maintenance
          <span className="status-bar is-outage" /> Outage
        </p>
      </section>

      {maintenance.length > 0 ? (
        <section className="status-maintenance">
          <span className="mono-label">PLANNED MAINTENANCE</span>
          {maintenance.map(window => (
            <article key={window.id}>
              <h2>{window.title}</h2>
              <p>{window.body}</p>
              <div className="status-maintenance-meta">
                <span>
                  <Clock />{" "}
                  {formatDate(window.startsAt, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  →{" "}
                  {formatDate(window.endsAt, { hour: "2-digit", minute: "2-digit" })}
                </span>
                <span>
                  Affected: {window.services.map(service => serviceLabels[service]).join(", ")}
                </span>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      <section className="status-history">
        <div className="status-history-heading">
          <span className="mono-label">INCIDENT HISTORY</span>
          <h2>What broke, and what we changed</h2>
        </div>
        <div className="status-incidents">
          {history.map(incident => (
            <IncidentCard key={incident.id} incident={incident} formatDate={formatDate} />
          ))}
        </div>
      </section>

      <section className="status-subscribe">
        <div>
          <span className="mono-label">STAY INFORMED</span>
          <h2>Get an email when state changes</h2>
          <p>
            Email delivery is not switched on yet in this build. Saving your address keeps the form
            honest without pretending a message was sent.
          </p>
        </div>
        {subscribed ? (
          <p className="status-subscribed">
            <Check /> Saved in this browser. You will get mail once the delivery endpoint is live.
          </p>
        ) : (
          <form className="status-subscribe-form" onSubmit={subscribe}>
            <label className="sr-only" htmlFor="status-email">
              Email address
            </label>
            <input
              id="status-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={event => setEmail(event.target.value)}
            />
            <button className="ui-button ui-button--primary" type="submit">
              Notify me <ArrowRight />
            </button>
          </form>
        )}
      </section>

      <p className="status-footnote">
        <AlertTriangle /> Status pages can be wrong. If a page here looks green but the app is
        failing for you, quote the time and route to support — that is faster than waiting for the
        badge to change.
      </p>
    </main>
  );
}

function IncidentCard({
  incident,
  formatDate,
}: {
  incident: Incident;
  formatDate: (value: string, options?: Intl.DateTimeFormatOptions) => string;
}) {
  return (
    <details className={`status-incident is-${incident.severity}`}>
      <summary>
        <span className="status-pill is-resolved">{incidentStateLabels[incident.state]}</span>
        <span className="status-incident-title">{incident.title}</span>
        <span className="status-incident-meta">
          {severityLabels[incident.severity]} · {serviceLabels[incident.service]} ·{" "}
          {formatDate(incident.startedAt, { day: "numeric", month: "short" })}
        </span>
      </summary>
      <div className="status-incident-body">
        <p>{incident.summary}</p>
        <ol>
          {incident.updates.map(update => (
            <li key={update.at}>
              <span>
                {formatDate(update.at, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <p>{update.body}</p>
            </li>
          ))}
        </ol>
        {incident.review ? (
          <div className="status-review">
            <span className="mono-label">POST-INCIDENT REVIEW</span>
            <p>{incident.review}</p>
          </div>
        ) : null}
      </div>
    </details>
  );
}
