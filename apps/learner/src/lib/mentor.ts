import type { ProjectRepositoryCheck, ProjectReview } from "./api";

export type MentorRubricCriterion = {
  id: string;
  description: string;
  min_score: number;
};

export type MentorRubric = {
  score_min?: number;
  score_max?: number;
  criteria: MentorRubricCriterion[];
  minimum_total: number;
};

export type MentorQueueItem = {
  id: string;
  enrollment_id: string;
  unit_id: string;
  repo_url: string;
  live_url: string;
  writeup: string;
  attempt: number;
  status: string;
  unit_version_id: string | null;
  validation_status: string;
  repository_commit: string;
  repository_checked_at: string | null;
  repository_checks: ProjectRepositoryCheck[];
  created_at: string;
  second_review_required: boolean | null;
  disagreement: boolean;
  reviews: ProjectReview[];
  approval_id: string | null;
  brief: string;
  rubric: MentorRubric;
  waiting_over_five_days: boolean;
  review_stage: string;
};

export type MentorQueuePage = {
  next: string | null;
  previous: string | null;
  results: MentorQueueItem[];
};

export type MentorScores = Record<string, number | null>;

const DEFAULT_LOW = 1;
const DEFAULT_HIGH = 4;

/**
 * Mirrors the backend `project_rubric` selector: bounds are project-configured,
 * a criterion floors at its own `min_score`, and the total must clear
 * `minimum_total`.
 */
export function rubricBounds(rubric: MentorRubric | null | undefined) {
  const low = typeof rubric?.score_min === "number" ? rubric.score_min : DEFAULT_LOW;
  const high = typeof rubric?.score_max === "number" ? rubric.score_max : DEFAULT_HIGH;
  return { low, high };
}

export function scoreScale(rubric: MentorRubric | null | undefined): number[] {
  const { low, high } = rubricBounds(rubric);
  const scale: number[] = [];
  for (let value = low; value <= high; value += 1) scale.push(value);
  return scale;
}

export function emptyScores(rubric: MentorRubric | null | undefined): MentorScores {
  const scores: MentorScores = {};
  for (const criterion of rubric?.criteria ?? []) scores[criterion.id] = null;
  return scores;
}

export type RubricCheck = { key: string; label: string; met: boolean; hard: boolean };

export type RubricResult = {
  scored: number;
  total: number;
  maximum: number;
  average: number;
  passed: boolean;
  checks: RubricCheck[];
  failing: string[];
};

export function scoreReview(
  rubric: MentorRubric | null | undefined,
  scores: MentorScores,
): RubricResult {
  const criteria = rubric?.criteria ?? [];
  const { low, high } = rubricBounds(rubric);
  const values = criteria.map(criterion => scores[criterion.id]);
  const complete = values.every(value => typeof value === "number");
  const withinBounds = values.every(
    value => typeof value !== "number" || (value >= low && value <= high),
  );
  const total = values.reduce<number>((sum, value) => sum + (typeof value === "number" ? value : 0), 0);
  const maximum = criteria.length * high;
  const minimumTotal = typeof rubric?.minimum_total === "number" ? rubric.minimum_total : 0;

  const checks: RubricCheck[] = [
    {
      key: "complete",
      label: criteria.length === 0 ? "Rubric has criteria" : "Every criterion scored",
      met: criteria.length > 0 && complete,
      hard: true,
    },
    {
      key: "bounds",
      label: `Scores between ${low} and ${high}`,
      met: withinBounds,
      hard: true,
    },
    {
      key: "total",
      label: `Total at least ${minimumTotal} of ${maximum}`,
      met: complete && total >= minimumTotal,
      hard: true,
    },
  ];

  const failing: string[] = [];
  for (const criterion of criteria) {
    const value = scores[criterion.id];
    const floor = typeof criterion.min_score === "number" ? criterion.min_score : low;
    const met = typeof value === "number" && value >= floor;
    checks.push({
      key: `criterion-${criterion.id}`,
      label: `${criterion.description} at least ${floor}`,
      met,
      hard: true,
    });
    if (!met) failing.push(criterion.id);
  }

  const passed = checks.every(check => check.met);
  return {
    scored: values.filter(value => typeof value === "number").length,
    total,
    maximum,
    average: criteria.length === 0 ? 0 : total / criteria.length,
    passed,
    checks,
    failing,
  };
}

export function waitingDays(createdAt: string, now: number = Date.now()): number {
  const then = new Date(createdAt).getTime();
  if (Number.isNaN(then)) return 0;
  return Math.max(0, Math.floor((now - then) / 86_400_000));
}

export type SlaTone = "is-overdue" | "is-due" | "is-new";

export function sla(
  item: { created_at: string; waiting_over_five_days?: boolean },
  now: number = Date.now(),
): {
  days: number;
  tone: SlaTone;
  label: string;
  note: string;
} {
  const days = waitingDays(item.created_at, now);
  const overdue = Boolean(item.waiting_over_five_days) || days >= 5;
  if (overdue) {
    return {
      days,
      tone: "is-overdue",
      label: `Waiting ${days} days`,
      note: "Past the five-day service level. Review this first.",
    };
  }
  if (days >= 3) {
    return {
      days,
      tone: "is-due",
      label: `Waiting ${days} days`,
      note: "Due within two days to stay inside the service level.",
    };
  }
  return {
    days,
    tone: "is-new",
    label: days === 0 ? "Waiting since today" : `Waiting ${days} day${days === 1 ? "" : "s"}`,
    note: "Inside the five-day service level.",
  };
}

export function stageLabel(item: Pick<MentorQueueItem, "review_stage" | "second_review_required">) {
  if (item.review_stage === "second") return "Second review";
  if (item.review_stage === "primary") return "Primary review";
  return item.second_review_required ? "Second review" : "Primary review";
}

export function attemptLabel(attempt: number): string {
  if (attempt <= 1) return "First submission";
  if (attempt >= 4) return `Resubmission ${attempt} of 4 — final attempt`;
  return `Resubmission ${attempt} of 4`;
}

export function repositoryFacts(item: MentorQueueItem): Array<{ label: string; ok: boolean }> {
  const readme = item.repository_checks.some(
    check => check.status === "passed" || check.status === "accepted",
  );
  return [
    { label: "Repository reachable", ok: item.validation_status === "accepted" },
    { label: "README detected", ok: readme },
    { label: "Commit pinned", ok: Boolean(item.repository_commit) },
    { label: "Deployed link supplied", ok: Boolean(item.live_url) },
  ];
}

const DEMO_BRIEF = `Build a small portfolio site with an "About", "Work" and "Contact" section. It must work on a 360px phone, every image needs alt text, and the contact form has to explain what happens after submit.`;

const DEMO_RUBRIC: MentorRubric = {
  score_min: 1,
  score_max: 4,
  minimum_total: 15,
  criteria: [
    { id: "structure", description: "Semantic structure and landmarks", min_score: 2 },
    { id: "responsive", description: "Works at 360px without horizontal scroll", min_score: 2 },
    { id: "accessibility", description: "Contrast, alt text and keyboard access", min_score: 2 },
    { id: "code_quality", description: "Readable components and styles", min_score: 1 },
    { id: "writeup", description: "Write-up explains the trade-offs", min_score: 1 },
  ],
};

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function demoItem(overrides: Partial<MentorQueueItem> & Pick<MentorQueueItem, "id">): MentorQueueItem {
  return {
    enrollment_id: "demo-enrollment-1",
    unit_id: "demo-project-unit-1",
    repo_url: "https://github.com/ama-mensah/portfolio",
    live_url: "https://ama-portfolio.example.dev",
    writeup:
      "I built the site with plain HTML and CSS first, then moved the repeated card markup into a small component. The contact form posts to a serverless function that emails me, so there is no database to maintain.",
    attempt: 1,
    status: "in_review",
    unit_version_id: "demo-version-1",
    validation_status: "accepted",
    repository_commit: "9f2c1ab",
    repository_checked_at: daysAgo(2),
    repository_checks: [
      {
        id: "check-1",
        status: "passed",
        error_code: "",
        commit_sha: "9f2c1ab",
        readme_path: "README.md",
        checked_at: daysAgo(2),
        created_at: daysAgo(2),
      },
    ],
    created_at: daysAgo(5.4),
    second_review_required: false,
    disagreement: false,
    reviews: [],
    approval_id: null,
    brief: DEMO_BRIEF,
    rubric: DEMO_RUBRIC,
    waiting_over_five_days: true,
    review_stage: "primary",
    ...overrides,
  };
}

export const demoMentorQueue: MentorQueueItem[] = [
  demoItem({
    id: "demo-submission-1",
    repo_url: "https://github.com/ama-mensah/portfolio",
    live_url: "https://ama-portfolio.example.dev",
    writeup:
      "I built the site with plain HTML and CSS first, then moved the repeated card markup into a small component. The contact form posts to a serverless function that emails me, so there is no database to maintain.",
    created_at: daysAgo(5.4),
    waiting_over_five_days: true,
  }),
  demoItem({
    id: "demo-submission-2",
    unit_id: "demo-project-unit-2",
    repo_url: "https://github.com/kofi-osei/expenses",
    live_url: "https://kofi-expenses.example.dev",
    writeup:
      "An expense tracker with local storage only. I wrote the totals twice, once with a loop and once with reduce, and kept reduce because it reads better and is one pass over the list.",
    attempt: 2,
    created_at: daysAgo(3.2),
    waiting_over_five_days: false,
    second_review_required: true,
    review_stage: "second",
    reviews: [
      {
        id: "demo-review-0",
        submission_id: "demo-submission-2",
        outcome: "approved",
        feedback: "Clear structure and the write-up explains the refactor. Ship it.",
        rubric_scores: { structure: 3, responsive: 3, accessibility: 3, code_quality: 3, writeup: 3 },
        is_second_review: false,
        updated_at: daysAgo(3.1),
      },
    ],
  }),
  demoItem({
    id: "demo-submission-3",
    repo_url: "https://github.com/yaw-boateng/reading-list",
    live_url: "",
    writeup:
      "A reading list that keeps books in localStorage. I ran out of time before adding the contact form, so the submit button only logs to the console for now.",
    attempt: 1,
    created_at: daysAgo(1.1),
    waiting_over_five_days: false,
    review_stage: "primary",
  }),
];
