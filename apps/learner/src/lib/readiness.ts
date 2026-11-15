import type { ExamReadiness, OfficialResult, ReadinessRequirement } from "./api";

export type RequirementView = { title: string; detail: string; met: boolean };

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function describeRequirement(requirement: ReadinessRequirement): RequirementView {
  const current = requirement.current;
  const target = requirement.target;

  if (requirement.key === "projects") {
    const done = asNumber(current) ?? 0;
    const needed = asNumber(target);
    return {
      title: requirement.description,
      met: requirement.met,
      detail:
        needed === null
          ? `${done} approved`
          : `${done} of ${needed} project${needed === 1 ? "" : "s"} approved`,
    };
  }

  if (requirement.key === "mocks") {
    const done = asNumber(current) ?? 0;
    const needed = asNumber(target) ?? 0;
    const gap = requirement.days_apart ?? 0;
    const gapTarget = requirement.description.match(/(\d+)\+\s*days/i)?.[1];
    return {
      title: requirement.description,
      met: requirement.met,
      detail:
        `${done} of ${needed} passing mock${needed === 1 ? "" : "s"}` +
        (gapTarget ? ` · ${gap} of ${gapTarget} days apart` : ""),
    };
  }

  if (requirement.key === "domains") {
    const floor = asNumber(target) ?? 0;
    const entries =
      current && typeof current === "object" && !Array.isArray(current)
        ? Object.entries(current as Record<string, unknown>)
        : [];
    const atFloor = entries.filter(([, value]) => (asNumber(value) ?? 0) >= floor).length;
    return {
      title: requirement.description,
      met: requirement.met,
      detail:
        entries.length === 0
          ? `No mock sat yet. Needs every domain at ${floor}%.`
          : `${atFloor} of ${entries.length} domains at ${floor}%+ on the latest mock`,
    };
  }

  const done = asNumber(current);
  const needed = asNumber(target);
  return {
    title: requirement.description,
    met: requirement.met,
    detail: done !== null && needed !== null ? `${done} of ${needed}` : "Computed from your activity",
  };
}

export function masteryTone(percent: number, floor: number): "is-ready" | "is-building" | "is-start" {
  if (percent >= floor) return "is-ready";
  if (percent >= floor - 20) return "is-building";
  return "is-start";
}

export function domainFloor(readiness: ExamReadiness): number {
  const requirement = readiness.requirements.find(item => item.key === "domains");
  return asNumber(requirement?.target) ?? 75;
}

export function gatePercent(readiness: ExamReadiness): number {
  if (readiness.requirements.length === 0) return 0;
  const met = readiness.requirements.filter(item => item.met).length;
  return Math.round((met / readiness.requirements.length) * 100);
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export const demoReadiness: Record<string, ExamReadiness> = {
  "SE-CERT-01": {
    exam_code: "SE-CERT-01",
    gate_status: "locked",
    requirements: [
      {
        key: "projects",
        description: "Every project approved",
        met: false,
        current: 3,
        target: 4,
      },
      {
        key: "mocks",
        description: "2 mock exams at 85%+, 7+ days apart",
        met: false,
        current: 1,
        target: 2,
        days_apart: 0,
      },
      {
        key: "domains",
        description: "Every domain at 75%+ on the latest mock",
        met: false,
        current: {
          "Web foundations": 86,
          "React and TypeScript": 64,
          "APIs and databases": 71,
          "Testing and delivery": 58,
        },
        target: 75,
      },
    ],
    domain_mastery: {
      "Web foundations": { percent: 86.4, questions: 30 },
      "React and TypeScript": { percent: 64.1, questions: 30 },
      "APIs and databases": { percent: 71.8, questions: 30 },
      "Testing and delivery": { percent: 58.3, questions: 30 },
    },
    practise_next: [
      { objective: "SY0-701 4.2", percent: 41.7, questions: 12 },
      { objective: "SY0-701 3.1", percent: 55.2, questions: 18 },
      { objective: "SY0-701 2.3", percent: 63.4, questions: 15 },
    ],
    mock_history: [
      { attempt_id: "demo", submitted_at: daysAgo(4), score: 86 },
      { attempt_id: "demo", submitted_at: daysAgo(19), score: 78 },
      { attempt_id: "demo", submitted_at: daysAgo(41), score: 71 },
    ],
  },
  "NET-QUIZ-02": {
    exam_code: "NET-QUIZ-02",
    gate_status: "ready",
    requirements: [
      { key: "projects", description: "Every project approved", met: true, current: 2, target: 2 },
      {
        key: "mocks",
        description: "2 mock exams at 85%+, 7+ days apart",
        met: true,
        current: 2,
        target: 2,
        days_apart: 11,
      },
      {
        key: "domains",
        description: "Every domain at 75%+ on the latest mock",
        met: true,
        current: { "Network basics": 91, "Security operations": 82 },
        target: 75,
      },
    ],
    domain_mastery: {
      "Network basics": { percent: 91.2, questions: 30 },
      "Security operations": { percent: 82.6, questions: 30 },
    },
    practise_next: [{ objective: "NET-02 3.4", percent: 74.1, questions: 9 }],
    mock_history: [
      { attempt_id: "demo", submitted_at: daysAgo(6), score: 91 },
      { attempt_id: "demo", submitted_at: daysAgo(17), score: 88 },
    ],
  },
};

export const demoTargetExams = [
  { code: "SE-CERT-01", label: "Software engineering certification" },
  { code: "NET-QUIZ-02", label: "Networking foundations quiz" },
];

export const demoOfficialResults: OfficialResult[] = [
  {
    id: "demo-official-1",
    exam_code: "NET-QUIZ-02",
    passed: true,
    score: 88,
    status: "verified",
    reason: "",
    created_at: daysAgo(30),
  },
];

export function demoReportOfficialResult(input: {
  examCode: string;
  passed: boolean;
  score?: string;
}): OfficialResult {
  return {
    id: `demo-official-${Date.now()}`,
    exam_code: input.examCode,
    passed: input.passed,
    score: input.score ? Number(input.score) : null,
    status: "pending",
    reason: "",
    created_at: new Date().toISOString(),
  };
}

export function resultStatusLabel(status: string): string {
  if (status === "verified") return "Verified";
  if (status === "rejected") return "Rejected";
  return "Awaiting verification";
}

export function resultStatusTone(status: string): string {
  if (status === "verified") return "is-approved";
  if (status === "rejected") return "is-changes";
  return "is-review";
}

export function shortDate(value: string | null | undefined): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
