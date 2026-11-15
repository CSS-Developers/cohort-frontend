import type { ProjectSubmission } from "./api";
import { loadEnrolledUnits } from "./catalogue";

export type ProjectUnit = {
  unitId: string;
  title: string;
  trackSlug: string;
  trackName: string;
  moduleSlug: string;
  moduleTitle: string;
  enrollmentId: string;
  objectives: string[];
};

export type RubricCriterion = { id: string; description: string; min_score: number };

export type ProjectRubric = {
  score_min?: number;
  score_max?: number;
  criteria: RubricCriterion[];
  minimum_total: number;
};

export type ProjectBlock = { type: string; text?: string; language?: string };

export type ProjectBrief = ProjectUnit & {
  instructions: string;
  blocks: ProjectBlock[];
  rubric?: ProjectRubric;
};

export async function loadProjectUnits(): Promise<ProjectUnit[]> {
  const units = await loadEnrolledUnits("project");
  return units
    .map<ProjectUnit>(entry => ({
      unitId: entry.unit.id,
      title: entry.unit.title,
      trackSlug: entry.track.slug,
      trackName: entry.track.name,
      moduleSlug: entry.module.id,
      moduleTitle: entry.module.title,
      enrollmentId: entry.enrollmentId,
      objectives: entry.unit.objective_codes ?? [],
    }))
    .sort(
      (a, b) =>
        a.trackName.localeCompare(b.trackName) ||
        a.moduleTitle.localeCompare(b.moduleTitle) ||
        a.title.localeCompare(b.title),
    );
}

export function projectStatusLabel(status: ProjectSubmission["status"]): string {
  if (status === "in_review") return "In mentor review";
  if (status === "changes_requested") return "Changes requested";
  if (status === "approved") return "Approved";
  return "Submitted";
}

export function projectStatusTone(status: ProjectSubmission["status"]): string {
  if (status === "approved") return "is-approved";
  if (status === "changes_requested") return "is-changes";
  if (status === "in_review") return "is-review";
  return "is-submitted";
}

export function validationLabel(status: ProjectSubmission["validation_status"]): string {
  if (status === "accepted") return "Repository accepted";
  if (status === "pending") return "Checking repository";
  if (status === "failed") return "Repository check failed";
  return "Not checked automatically";
}

export function validationMessage(check: ProjectSubmission["repository_checks"][number] | undefined): string | null {
  if (!check) return null;
  if (check.status === "pending") return "We are checking that the repo is public and has a README.";
  if (check.status === "passed" || check.status === "accepted") {
    const commit = check.commit_sha ? ` at ${check.commit_sha.slice(0, 7)}` : "";
    return `Public repository${commit} with a README.`;
  }
  const errors: Record<string, string> = {
    REPO_NOT_PUBLIC: "The repository is private. Make it public, then submit a new attempt.",
    REPO_NOT_FOUND: "That repository could not be found. Check the URL.",
    README_MISSING: "The repository needs a README at its root.",
    PROVIDER_UNAVAILABLE: "GitHub did not respond. The check stays pending and retries automatically.",
    MANIFEST_INVALID: "The repository URL is not valid.",
  };
  return errors[check.error_code] ?? (check.error_code ? `Check failed: ${check.error_code}.` : "The repository check failed.");
}

export function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export function latestSubmission(
  submissions: ProjectSubmission[],
  unitId: string,
): ProjectSubmission | null {
  const matches = submissions.filter(submission => submission.unit_id === unitId);
  if (matches.length === 0) return null;
  return matches.reduce((best, item) => (item.attempt > best.attempt ? item : best));
}

export function canResubmit(submission: ProjectSubmission | null): boolean {
  if (!submission) return true;
  if (submission.status === "changes_requested") return submission.attempt < 4;
  return false;
}

export function projectHref(unitId: string, enrollmentId?: string): string {
  return enrollmentId
    ? `/projects/${unitId}?enrollment=${encodeURIComponent(enrollmentId)}`
    : `/projects/${unitId}`;
}

function shortHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function projectIdempotencyKey(unitId: string, payload: string): string {
  const cacheKey = `cohort_project_key_${unitId}`;
  const hash = shortHash(payload);
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage.getItem(cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored) as { hash?: string; key?: string };
        if (parsed.hash === hash && parsed.key) return parsed.key;
      }
      const key =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      window.sessionStorage.setItem(cacheKey, JSON.stringify({ hash, key }));
      return key;
    } catch {
      // Fall through to a one-off key.
    }
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export const demoProjectUnits: Array<ProjectUnit & { instructions: string }> = [
  {
    unitId: "demo-project-portfolio",
    title: "Ship a personal portfolio site",
    trackSlug: "software-engineering",
    trackName: "Software engineering",
    moduleSlug: "web-foundations",
    moduleTitle: "Web foundations",
    enrollmentId: "demo",
    objectives: ["SY0-701 2.3"],
    instructions:
      "Build and deploy a small portfolio site with a home page, one case study and a contact route. The repository must be public and carry a README that explains how to run it.",
  },
  {
    unitId: "demo-project-api",
    title: "Build a records API with tests",
    trackSlug: "software-engineering",
    trackName: "Software engineering",
    moduleSlug: "apis-and-databases",
    moduleTitle: "APIs and databases",
    enrollmentId: "demo",
    objectives: ["SY0-701 3.1"],
    instructions:
      "Expose a REST API for one resource with create, read, update and delete. Include pagination, validation errors and an automated test suite that runs with one command.",
  },
  {
    unitId: "demo-project-capstone",
    title: "Capstone: full-stack product",
    trackSlug: "software-engineering",
    trackName: "Software engineering",
    moduleSlug: "testing-and-delivery",
    moduleTitle: "Testing and delivery",
    enrollmentId: "demo",
    objectives: ["SY0-701 4.2", "SY0-701 4.5"],
    instructions:
      "Ship a small full-stack product with authentication, one core workflow and a deployed link. Write a short retrospective covering what you would change next time.",
  },
];

export const demoProjectBriefs: Record<string, ProjectBrief> = {
  "demo-project-portfolio": {
    ...demoProjectUnits[0],
    instructions: demoProjectUnits[0].instructions,
    blocks: [
      { type: "heading", text: "What to build" },
      { type: "text", text: "One page for you, one case study, and a way to get in touch. Keep it static if that is all you need." },
      { type: "heading", text: "Definition of done" },
      { type: "text", text: "Public repository, README with run instructions, deployed link, and a write-up of the decisions you made." },
      { type: "callout", text: "Approved projects appear on your portfolio page. Remove anything you do not want public before submitting." },
    ],
    rubric: {
      score_min: 1,
      score_max: 4,
      minimum_total: 10,
      criteria: [
        { id: "structure", description: "Pages have a clear structure and working navigation.", min_score: 2 },
        { id: "semantics", description: "Markup uses meaningful landmarks and headings.", min_score: 2 },
        { id: "responsive", description: "The layout holds up on a phone and a desktop.", min_score: 2 },
        { id: "accessibility", description: "Keyboard use, contrast and alt text are considered.", min_score: 2 },
        { id: "readme", description: "The README explains how to run and deploy the project.", min_score: 2 },
      ],
    },
  },
  "demo-project-api": {
    ...demoProjectUnits[1],
    instructions: demoProjectUnits[1].instructions,
    blocks: [
      { type: "heading", text: "What to build" },
      { type: "text", text: "One resource, four endpoints, real validation. Use the database you set up in the module." },
      { type: "heading", text: "Definition of done" },
      { type: "text", text: "Public repository, README, passing tests, and evidence of the endpoints answering real requests." },
      { type: "code", language: "bash", text: "pnpm test\ncurl -s localhost:8000/api/records | jq" },
    ],
    rubric: {
      score_min: 1,
      score_max: 4,
      minimum_total: 10,
      criteria: [
        { id: "endpoints", description: "All four endpoints behave as specified.", min_score: 2 },
        { id: "validation", description: "Bad input returns useful errors, not stack traces.", min_score: 2 },
        { id: "tests", description: "Tests cover the happy path and at least one failure.", min_score: 2 },
        { id: "data", description: "The schema and queries are sensible for the data.", min_score: 2 },
        { id: "readme", description: "The README explains setup and the API surface.", min_score: 2 },
      ],
    },
  },
  "demo-project-capstone": {
    ...demoProjectUnits[2],
    instructions: demoProjectUnits[2].instructions,
    blocks: [
      { type: "heading", text: "What to build" },
      { type: "text", text: "A product someone else can use end to end. Authentication, one core workflow, and a deployed environment." },
      { type: "heading", text: "Definition of done" },
      { type: "text", text: "Public repository, README, deployed link, and a retrospective covering trade-offs and next steps." },
      { type: "callout", text: "Capstones are reviewed by two mentors. Expect feedback within five working days." },
    ],
    rubric: {
      score_min: 1,
      score_max: 4,
      minimum_total: 12,
      criteria: [
        { id: "scope", description: "The product does one job completely.", min_score: 2 },
        { id: "auth", description: "Authentication and permissions are enforced.", min_score: 2 },
        { id: "quality", description: "The code is readable and tested where it matters.", min_score: 2 },
        { id: "delivery", description: "The deployed app works from a clean browser.", min_score: 2 },
        { id: "retro", description: "The retrospective is specific and honest.", min_score: 2 },
        { id: "evidence", description: "Screenshots or a short walkthrough show the workflow.", min_score: 2 },
      ],
    },
  },
};

const portfolioSubmission: ProjectSubmission = {
  id: "demo-sub-portfolio",
  enrollment_id: "demo",
  unit_id: "demo-project-portfolio",
  repo_url: "https://github.com/ama-mensah/portfolio",
  live_url: "https://ama.dev",
  writeup:
    "I rebuilt the portfolio as static pages so it loads quickly on mobile data. The case study walks through the records API from the previous module. Next time I would add a proper image pipeline instead of hand-compressing screenshots.",
  attempt: 1,
  status: "approved",
  unit_version_id: null,
  validation_status: "accepted",
  repository_commit: "9f2c1ab7c3d4e5f60718293a4b5c6d7e8f901234",
  repository_checked_at: "2026-10-02T09:12:00Z",
  created_at: "2026-10-01T18:40:00Z",
  second_review_required: false,
  disagreement: false,
  approval_id: "demo-approval-1",
  repository_checks: [
    {
      id: "demo-check-1",
      status: "accepted",
      error_code: "",
      commit_sha: "9f2c1ab7c3d4e5f60718293a4b5c6d7e8f901234",
      readme_path: "README.md",
      checked_at: "2026-10-02T09:12:00Z",
      created_at: "2026-10-01T18:40:00Z",
    },
  ],
  reviews: [
    {
      id: "demo-review-1",
      submission_id: "demo-sub-portfolio",
      outcome: "approved",
      feedback:
        "Clear structure and a README that actually explains the deploy. The case study is strong. Small note: the contact form needs a visible focus style.",
      rubric_scores: { structure: 4, semantics: 3, responsive: 4, accessibility: 3, readme: 4 },
      is_second_review: false,
      updated_at: "2026-10-03T11:05:00Z",
    },
  ],
};

const apiSubmission: ProjectSubmission = {
  id: "demo-sub-api",
  enrollment_id: "demo",
  unit_id: "demo-project-api",
  repo_url: "https://github.com/kofi-boateng/records-api",
  live_url: "",
  writeup:
    "The API uses Django REST Framework with cursor pagination. Tests cover create, list and validation failures. I did not finish the update endpoint before submitting.",
  attempt: 1,
  status: "changes_requested",
  unit_version_id: null,
  validation_status: "accepted",
  repository_commit: "4b5c6d7e8f9012349f2c1ab7c3d4e5f60718293a",
  repository_checked_at: "2026-11-02T14:20:00Z",
  created_at: "2026-11-01T21:10:00Z",
  second_review_required: false,
  disagreement: false,
  approval_id: null,
  repository_checks: [
    {
      id: "demo-check-2",
      status: "accepted",
      error_code: "",
      commit_sha: "4b5c6d7e8f9012349f2c1ab7c3d4e5f60718293a",
      readme_path: "README.md",
      checked_at: "2026-11-02T14:20:00Z",
      created_at: "2026-11-01T21:10:00Z",
    },
  ],
  reviews: [
    {
      id: "demo-review-2",
      submission_id: "demo-sub-api",
      outcome: "changes_requested",
      feedback:
        "Good start: validation errors are useful and the tests are easy to run. Finish the update endpoint and add a test for the 404 path, then resubmit. No need to rewrite the rest.",
      rubric_scores: { endpoints: 2, validation: 3, tests: 2, data: 3, readme: 3 },
      is_second_review: false,
      updated_at: "2026-11-04T10:30:00Z",
    },
  ],
};

export const demoProjectSubmissions: ProjectSubmission[] = [portfolioSubmission, apiSubmission];

export function demoSubmitProject(
  unitId: string,
  input: {
    repo_url: string;
    live_url?: string;
    writeup?: string;
    attempt: number;
  },
): ProjectSubmission {
  return {
    id: `demo-sub-${Date.now()}`,
    enrollment_id: "demo",
    unit_id: unitId,
    repo_url: input.repo_url,
    live_url: input.live_url ?? "",
    writeup: input.writeup ?? "",
    attempt: input.attempt,
    status: "submitted",
    unit_version_id: null,
    validation_status: "accepted",
    repository_commit: "demo0000000000000000000000000000000000000",
    repository_checked_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    second_review_required: false,
    disagreement: false,
    approval_id: null,
    repository_checks: [
      {
        id: `demo-check-${Date.now()}`,
        status: "accepted",
        error_code: "",
        commit_sha: "demo0000000000000000000000000000000000000",
        readme_path: "README.md",
        checked_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
    ],
    reviews: [],
  };
}
