import { expect, test } from "vitest";
import {
  activeIncidents,
  demoIncidents,
  demoMaintenance,
  demoServices,
  healthEndpoint,
  historyFor,
  overallState,
  recentIncidents,
  runnerEndpoint,
  servicesFromHealth,
  severityLabels,
  upcomingMaintenance,
  uptimeFromHistory,
  type ServiceState,
  type ServiceStatus,
} from "./status";

const status = (state: ServiceState, key: ServiceStatus["key"] = "api"): ServiceStatus => ({
  key,
  state,
  latencyMs: 0,
  uptime: 100,
});

test("the overall state is the worst known state, and unknown probes never mask it", () => {
  expect(overallState([status("operational"), status("unknown")])).toBe("operational");
  expect(overallState([status("operational"), status("degraded")])).toBe("degraded");
  expect(overallState([status("degraded"), status("outage")])).toBe("outage");
  expect(overallState([status("outage"), status("maintenance")])).toBe("outage");
  expect(overallState([status("unknown")])).toBe("unknown");
  expect(overallState([])).toBe("unknown");
});

test("uptime is the share of operational days, rounded to two places", () => {
  expect(uptimeFromHistory(Array.from({ length: 90 }, () => "operational" as ServiceState))).toBe(100);
  const degraded = Array.from({ length: 90 }, (_, index) =>
    index === 0 ? ("degraded" as ServiceState) : ("operational" as ServiceState),
  );
  expect(uptimeFromHistory(degraded)).toBe(98.89);
  expect(uptimeFromHistory([])).toBe(100);
});

test("the 90-day history is deterministic per service and only holds real states", () => {
  const first = historyFor("api");
  expect(first).toHaveLength(90);
  expect(historyFor("api")).toEqual(first);
  expect(historyFor("runner")).not.toEqual(first);
  expect(first.every(state => ["operational", "degraded", "maintenance", "outage"].includes(state))).toBe(true);
  expect(historyFor("api", 7)).toHaveLength(7);
});

test("live health maps onto the service list without inventing probes", () => {
  const healthy = servicesFromHealth(
    { status: "ok", checks: { database: "ok", redis: "ok", storage: "ok", celery: "ok" } },
    "up",
  );
  const api = healthy.find(service => service.key === "api");
  const runner = healthy.find(service => service.key === "runner");
  const payments = healthy.find(service => service.key === "payments");
  expect(api?.state).toBe("operational");
  expect(runner?.state).toBe("operational");
  expect(payments?.state).toBe("unknown");

  const degraded = servicesFromHealth(
    { status: "ok", checks: { database: "ok", redis: "error", storage: "ok", celery: "ok" } },
    "down",
  );
  expect(degraded.find(service => service.key === "api")?.state).toBe("degraded");
  expect(degraded.find(service => service.key === "api")?.note).toContain("redis");
  expect(degraded.find(service => service.key === "runner")?.state).toBe("outage");
  expect(degraded.find(service => service.key === "labs")?.state).toBe("degraded");

  const offline = servicesFromHealth(null, null);
  expect(offline.find(service => service.key === "api")?.state).toBe("outage");
  expect(offline.find(service => service.key === "labs")?.state).toBe("unknown");
});

test("endpoints point at the unauthenticated health and runner probes", () => {
  expect(healthEndpoint("http://localhost:8000/api/v1")).toBe("http://localhost:8000/health");
  expect(healthEndpoint("http://localhost:8000/api/v1/")).toBe("http://localhost:8000/health");
  expect(healthEndpoint("https://api.example.com")).toBe("https://api.example.com/health");
  expect(healthEndpoint(undefined)).toBeNull();
  expect(runnerEndpoint("http://localhost:8000/api/v1")).toBe(
    "http://localhost:8000/api/v1/runner/status",
  );
  expect(runnerEndpoint(undefined)).toBeNull();
});

test("incidents are newest first and active ones are separated", () => {
  const sorted = recentIncidents(demoIncidents);
  expect(sorted[0].id).toBe("inc-runner-backlog");
  expect(sorted.at(-1)?.id).toBe("inc-exam-saves");
  expect(activeIncidents(demoIncidents)).toEqual([]);
  expect(
    activeIncidents([
      ...demoIncidents,
      { ...demoIncidents[0], id: "live", state: "monitoring", startedAt: "2026-11-16T09:00:00Z" },
    ]).map(incident => incident.id),
  ).toEqual(["live"]);
});

test("only future maintenance windows are shown, soonest first", () => {
  const now = new Date("2026-11-16T12:00:00Z");
  expect(upcomingMaintenance([demoMaintenance], now)).toHaveLength(1);
  expect(upcomingMaintenance([demoMaintenance], new Date("2026-11-23T00:00:00Z"))).toHaveLength(0);
  const later = { ...demoMaintenance, id: "later", startsAt: "2026-12-01T01:00:00Z", endsAt: "2026-12-01T03:00:00Z" };
  expect(upcomingMaintenance([later, demoMaintenance], now).map(window => window.id)).toEqual([
    "maint-lab-hosts",
    "later",
  ]);
});

test("demo data covers every service and every severity has a label", () => {
  expect(demoServices).toHaveLength(7);
  expect(demoServices.find(service => service.key === "payments")?.state).toBe("degraded");
  expect(Object.keys(severityLabels)).toEqual(["sev1", "sev2", "sev3"]);
});
