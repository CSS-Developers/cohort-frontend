import type { AttemptResult, AttemptState, ExamSummary } from "./api";

export function examKindLabel(kind: string): string {
  if (kind === "certification") return "Certification";
  if (kind === "mock") return "Mock exam";
  return "Quiz";
}

export function examKindTone(kind: string): string {
  if (kind === "certification") return "is-certification";
  if (kind === "mock") return "is-mock";
  return "is-quiz";
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
  }
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

export function passMarkOf(value: string | number): number {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function attemptKey(blueprintId: string): string {
  return `cohort_attempt_${blueprintId}`;
}

export function rememberAttempt(blueprintId: string, attemptId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(attemptKey(blueprintId), attemptId);
  } catch {
    // Storage is optional; the exam still resumes server-side.
  }
}

export function lastAttempt(blueprintId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(attemptKey(blueprintId));
  } catch {
    return null;
  }
}

export const demoExams: ExamSummary[] = [
  {
    id: "demo-se-mock",
    exam_code: "SE-MOCK-01",
    kind: "mock",
    length: 4,
    time_limit: 1_200,
    pass_mark: 70,
    max_attempts: 3,
    cooldown_hours: 24,
    allow_flagging: true,
    proctored: false,
  },
  {
    id: "demo-se-cert",
    exam_code: "SE-CERT-01",
    kind: "certification",
    length: 40,
    time_limit: 5_400,
    pass_mark: 75,
    max_attempts: 2,
    cooldown_hours: 72,
    allow_flagging: true,
    proctored: true,
  },
  {
    id: "demo-net-quiz",
    exam_code: "NET-QUIZ-02",
    kind: "quiz",
    length: 10,
    time_limit: 600,
    pass_mark: 60,
    max_attempts: 5,
    cooldown_hours: 0,
    allow_flagging: false,
    proctored: false,
  },
];

const demoBlueprintId = "demo-se-mock";

export const demoAttempt: AttemptState = {
  id: "demo",
  blueprint_id: demoBlueprintId,
  exam_code: "SE-MOCK-01",
  kind: "mock",
  status: "in_progress",
  total_items: 4,
  remaining_seconds: 1_200,
  allow_flagging: true,
  navigator: [1, 2, 3, 4].map(n => ({ n, answered: false, flagged: false })),
};

export type DemoItem = {
  n: number;
  type: "single" | "multi" | "ordering" | "fill";
  stem: string;
  scenario: string;
  options: Array<{ id: string; text: string }>;
};

export const demoItems: DemoItem[] = [
  {
    n: 1,
    type: "single",
    stem: "A browser requests /pricing and the resource does not exist. Which status code should the server return?",
    scenario: "",
    options: [
      { id: "200", text: "200 OK" },
      { id: "302", text: "302 Found" },
      { id: "404", text: "404 Not Found" },
      { id: "500", text: "500 Internal Server Error" },
    ],
  },
  {
    n: 2,
    type: "multi",
    stem: "Which elements describe page structure rather than appearance? Choose all that apply.",
    scenario: "",
    options: [
      { id: "header", text: "<header>" },
      { id: "nav", text: "<nav>" },
      { id: "div", text: "<div>" },
      { id: "main", text: "<main>" },
    ],
  },
  {
    n: 3,
    type: "ordering",
    stem: "Put the steps of loading a page in the order they happen.",
    scenario: "",
    options: [
      { id: "dns", text: "Resolve the domain name" },
      { id: "tcp", text: "Open a connection" },
      { id: "request", text: "Send the HTTP request" },
      { id: "render", text: "Render the response" },
    ],
  },
  {
    n: 4,
    type: "fill",
    stem: "Which SQL clause filters grouped rows after aggregation?",
    scenario: "",
    options: [],
  },
];

const demoAnswers: Record<string, unknown> = {
  1: { selected: "404" },
  2: { selected: ["header", "nav", "main"] },
  3: { order: ["dns", "tcp", "request", "render"] },
  4: { text: "HAVING" },
};

export function gradeDemoAttempt(
  responses: Record<number, Record<string, unknown> | null | undefined>,
): AttemptResult {
  const domains: Record<string, { correct: number; total: number }> = {
    "Web foundations": { correct: 0, total: 0 },
    "Data and APIs": { correct: 0, total: 0 },
  };
  let correctCount = 0;
  const review = demoItems.map(item => {
    const domain = item.n <= 2 ? "Web foundations" : "Data and APIs";
    const given = responses[item.n];
    let correct = false;
    if (item.type === "single") {
      correct = given?.selected === (demoAnswers[item.n] as { selected: string }).selected;
    } else if (item.type === "multi") {
      const expected = (demoAnswers[item.n] as { selected: string[] }).selected.slice().sort();
      const actual = Array.isArray(given?.selected) ? (given?.selected as string[]).slice().sort() : [];
      correct = expected.join("|") === actual.join("|");
    } else if (item.type === "ordering") {
      const expected = (demoAnswers[item.n] as { order: string[] }).order;
      const actual = Array.isArray(given?.order) ? (given?.order as string[]) : [];
      correct = expected.join("|") === actual.join("|");
    } else if (item.type === "fill") {
      const expected = (demoAnswers[item.n] as { text: string }).text;
      const actual = typeof given?.text === "string" ? given.text.trim().toUpperCase() : "";
      correct = actual === expected.toUpperCase();
    }
    domains[domain].total += 1;
    if (correct) {
      domains[domain].correct += 1;
      correctCount += 1;
    }
    return {
      n: item.n,
      stem: item.stem,
      your_response: given ?? null,
      correct,
      correct_answer: demoAnswers[item.n],
      explanation: explanationFor(item.n),
    };
  });

  const score = Math.round((correctCount / demoItems.length) * 100);
  return {
    status: "submitted",
    released: true,
    submitted_at: new Date().toISOString(),
    score,
    passed: score >= 70,
    domain_scores: Object.fromEntries(
      Object.entries(domains).map(([name, value]) => [
        name,
        {
          earned: value.correct,
          total: value.total,
          percent: value.total > 0 ? Math.round((value.correct / value.total) * 100) : 0,
        },
      ]),
    ),
    review,
  };
}

function explanationFor(n: number): string {
  if (n === 1) return "404 tells the client the resource is missing; 500 would blame the server.";
  if (n === 2) return "<header>, <nav> and <main> carry meaning. <div> is a generic container.";
  if (n === 3) return "Name resolution happens first, then the connection, request, and finally rendering.";
  return "HAVING filters after GROUP BY; WHERE filters individual rows before grouping.";
}
