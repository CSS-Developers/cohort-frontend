export type ServiceState = "operational" | "degraded" | "maintenance" | "outage" | "unknown";

export type ServiceKey =
  | "app"
  | "api"
  | "runner"
  | "labs"
  | "payments"
  | "notifications"
  | "verification";

export type ServiceStatus = {
  key: ServiceKey;
  state: ServiceState;
  latencyMs: number;
  uptime: number;
  note?: string;
};

export type IncidentSeverity = "sev1" | "sev2" | "sev3";
export type IncidentState = "investigating" | "monitoring" | "resolved";

export type IncidentUpdate = { at: string; body: string };

export type Incident = {
  id: string;
  service: ServiceKey;
  severity: IncidentSeverity;
  state: IncidentState;
  title: string;
  startedAt: string;
  resolvedAt?: string;
  summary: string;
  updates: IncidentUpdate[];
  review?: string;
};

export type MaintenanceWindow = {
  id: string;
  title: string;
  body: string;
  startsAt: string;
  endsAt: string;
  services: ServiceKey[];
};

export const serviceLabels: Record<ServiceKey, string> = {
  app: "Learner app",
  api: "API",
  runner: "Code runner",
  labs: "Lab sandboxes",
  payments: "Mobile money",
  notifications: "Notifications",
  verification: "Certificate verification",
};

export const serviceBlurb: Record<ServiceKey, string> = {
  app: "Pages, lessons and this status page.",
  api: "Accounts, progress, exams and saved answers.",
  runner: "Practice and graded code execution.",
  labs: "Terminal and database containers.",
  payments: "Paystack charges, refunds and receipts.",
  notifications: "Email, SMS and in-app delivery.",
  verification: "Public certificate links and badge documents.",
};

export const stateLabels: Record<ServiceState, string> = {
  operational: "Operational",
  degraded: "Degraded performance",
  maintenance: "Scheduled maintenance",
  outage: "Major outage",
  unknown: "No live probe",
};

const stateOrder: Record<ServiceState, number> = {
  unknown: -1,
  operational: 0,
  maintenance: 1,
  degraded: 2,
  outage: 3,
};

export const severityLabels: Record<IncidentSeverity, string> = {
  sev1: "Sev 1 · critical",
  sev2: "Sev 2 · major",
  sev3: "Sev 3 · minor",
};

export const incidentStateLabels: Record<IncidentState, string> = {
  investigating: "Investigating",
  monitoring: "Monitoring",
  resolved: "Resolved",
};

export function overallState(services: readonly ServiceStatus[]): ServiceState {
  let worst: ServiceState = "operational";
  let seen = false;
  for (const service of services) {
    if (service.state === "unknown") continue;
    seen = true;
    if (stateOrder[service.state] > stateOrder[worst]) worst = service.state;
  }
  return seen ? worst : "unknown";
}

export function uptimeFromHistory(history: readonly ServiceState[]): number {
  if (history.length === 0) return 100;
  const up = history.filter(state => state === "operational").length;
  return Math.round((up / history.length) * 10000) / 100;
}

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export const HISTORY_DAYS = 90;

export function historyFor(key: ServiceKey, days = HISTORY_DAYS): ServiceState[] {
  const random = mulberry32(hash(key));
  return Array.from({ length: days }, () => {
    const roll = random();
    if (roll > 0.997) return "outage";
    if (roll > 0.972) return "degraded";
    if (roll > 0.964) return "maintenance";
    return "operational";
  });
}

const demoLatency: Record<ServiceKey, number> = {
  app: 42,
  api: 168,
  runner: 412,
  labs: 356,
  payments: 224,
  notifications: 61,
  verification: 55,
};

export const demoServices: ServiceStatus[] = (
  ["app", "api", "runner", "labs", "payments", "notifications", "verification"] as ServiceKey[]
).map(key => {
  const history = historyFor(key);
  return {
    key,
    state: key === "payments" ? "degraded" : "operational",
    latencyMs: demoLatency[key],
    uptime: uptimeFromHistory(history),
    note:
      key === "payments"
        ? "Paystack retries are slower than usual. Charges still complete; receipts may arrive late."
        : undefined,
  };
});

export function serviceHistory(service: ServiceStatus): ServiceState[] {
  return historyFor(service.key);
}

export const demoIncidents: Incident[] = [
  {
    id: "inc-runner-backlog",
    service: "runner",
    severity: "sev2",
    state: "resolved",
    title: "Code runner queue backed up",
    startedAt: "2026-11-12T09:14:00Z",
    resolvedAt: "2026-11-12T10:02:00Z",
    summary:
      "A stuck worker held grading jobs for 48 minutes. Practice runs queued; saved code was never lost.",
    updates: [
      { at: "2026-11-12T09:14:00Z", body: "Run and Submit buttons were disabled while we investigated." },
      { at: "2026-11-12T09:41:00Z", body: "The stuck worker was replaced and the queue drained at normal speed." },
      { at: "2026-11-12T10:02:00Z", body: "All queued submissions graded. No answers were lost." },
    ],
    review:
      "Cause: a worker process lost its connection to Judge0 after a host reboot and never failed its heartbeat. Fix: heartbeat timeout cut from 5 minutes to 45 seconds, and queued jobs now re-route to a healthy worker automatically.",
  },
  {
    id: "inc-notifications-delay",
    service: "notifications",
    severity: "sev3",
    state: "resolved",
    title: "Notification delivery delayed",
    startedAt: "2026-11-08T18:30:00Z",
    resolvedAt: "2026-11-08T19:15:00Z",
    summary:
      "Email and SMS sat in the queue for up to 40 minutes. In-app notifications were unaffected.",
    updates: [
      { at: "2026-11-08T18:30:00Z", body: "Delivery lag detected by the queue alarm." },
      { at: "2026-11-08T19:15:00Z", body: "Queue drained; quiet-hours rules delayed nothing further." },
    ],
  },
  {
    id: "inc-exam-saves",
    service: "api",
    severity: "sev1",
    state: "resolved",
    title: "Exam answers intermittently failed to save",
    startedAt: "2026-10-30T11:05:00Z",
    resolvedAt: "2026-10-30T11:38:00Z",
    summary:
      "A database connection pool was exhausted during a certification sitting. Affected attempts were extended by the lost time.",
    updates: [
      { at: "2026-10-30T11:05:00Z", body: "Save errors reported from the exam room; timers kept running server-side." },
      { at: "2026-10-30T11:22:00Z", body: "Pool increased and slow queries killed; saves resumed." },
      { at: "2026-10-30T11:38:00Z", body: "Every affected attempt audited and given its time back." },
    ],
    review:
      "Cause: an unindexed reporting query held connections during a peak. Fix: the query is indexed, the pool has a hard ceiling with alerts at 70%, and exam sessions now retry saves three times before surfacing an error.",
  },
];

export const demoMaintenance: MaintenanceWindow = {
  id: "maint-lab-hosts",
  title: "Lab host upgrade",
  body: "Terminal and database containers move to new hosts. Running sessions end cleanly and saved work is kept.",
  startsAt: "2026-11-22T01:00:00Z",
  endsAt: "2026-11-22T03:00:00Z",
  services: ["labs"],
};

export function upcomingMaintenance(windows: readonly MaintenanceWindow[], now = new Date()): MaintenanceWindow[] {
  return windows
    .filter(window => new Date(window.endsAt).getTime() > now.getTime())
    .sort((left, right) => new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime());
}

export function recentIncidents(incidents: readonly Incident[]): Incident[] {
  return [...incidents].sort(
    (left, right) => new Date(right.startedAt).getTime() - new Date(left.startedAt).getTime(),
  );
}

export function activeIncidents(incidents: readonly Incident[]): Incident[] {
  return recentIncidents(incidents).filter(incident => incident.state !== "resolved");
}

export type HealthPayload = {
  status?: string;
  checks?: Record<string, string>;
};

const unhealthy = (value: string | undefined) => Boolean(value) && value !== "ok";

export function servicesFromHealth(
  health: HealthPayload | null,
  runner: string | null,
): ServiceStatus[] {
  const checks = health?.checks ?? {};
  const apiDown = !health || health.status === "error" || health.status === "down";
  const apiDegraded =
    !apiDown &&
    (unhealthy(checks.database) || unhealthy(checks.redis) || unhealthy(checks.storage) || unhealthy(checks.celery));
  const runnerState: ServiceState =
    runner === "up" ? "operational" : runner === "down" ? "outage" : "unknown";

  return [
    { key: "app", state: "operational", latencyMs: 0, uptime: 100 },
    {
      key: "api",
      state: apiDown ? "outage" : apiDegraded ? "degraded" : "operational",
      latencyMs: 0,
      uptime: apiDegraded || apiDown ? 99.2 : 99.98,
      note: apiDegraded
        ? Object.entries(checks)
            .filter(([, value]) => unhealthy(value))
            .map(([name]) => name)
            .join(", ") + " reporting an error"
        : undefined,
    },
    { key: "runner", state: runnerState, latencyMs: runnerState === "operational" ? 412 : 0, uptime: runnerState === "operational" ? 99.9 : 98.4 },
    { key: "labs", state: runnerState === "outage" ? "degraded" : runnerState, latencyMs: 0, uptime: 99.7 },
    { key: "payments", state: "unknown", latencyMs: 0, uptime: 100, note: "Payment health is not probed from the browser." },
    { key: "notifications", state: "unknown", latencyMs: 0, uptime: 100, note: "Delivery health is not probed from the browser." },
    { key: "verification", state: "unknown", latencyMs: 0, uptime: 100, note: "Verification health follows the API." },
  ];
}

export function healthEndpoint(base: string | undefined): string | null {
  if (!base) return null;
  const trimmed = base.replace(/\/$/, "");
  return `${trimmed.replace(/\/api\/v1$/, "")}/health`;
}

export function runnerEndpoint(base: string | undefined): string | null {
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/runner/status`;
}
