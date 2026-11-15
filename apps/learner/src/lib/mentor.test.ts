import { expect, test } from "vitest";
import {
  attemptLabel,
  demoMentorQueue,
  emptyScores,
  repositoryFacts,
  rubricBounds,
  scoreReview,
  scoreScale,
  sla,
  stageLabel,
  type MentorQueueItem,
  type MentorRubric,
} from "./mentor";

const rubric: MentorRubric = {
  score_min: 1,
  score_max: 4,
  minimum_total: 15,
  criteria: [
    { id: "structure", description: "Semantic structure", min_score: 2 },
    { id: "responsive", description: "Works at 360px", min_score: 2 },
    { id: "accessibility", description: "Contrast and alt text", min_score: 2 },
    { id: "writeup", description: "Explains trade-offs", min_score: 1 },
  ],
};

test("bounds fall back to the 1-4 scale and follow the project configuration", () => {
  expect(rubricBounds(rubric)).toEqual({ low: 1, high: 4 });
  expect(rubricBounds(null)).toEqual({ low: 1, high: 4 });
  expect(rubricBounds({ ...rubric, score_min: 0, score_max: 5 })).toEqual({ low: 0, high: 5 });
  expect(scoreScale(rubric)).toEqual([1, 2, 3, 4]);
  expect(scoreScale({ ...rubric, score_min: 2, score_max: 3 })).toEqual([2, 3]);
});

test("empty scores start unscored for every criterion", () => {
  expect(emptyScores(rubric)).toEqual({
    structure: null,
    responsive: null,
    accessibility: null,
    writeup: null,
  });
});

test("an incomplete rubric never passes", () => {
  const result = scoreReview(rubric, { structure: 4, responsive: 4, accessibility: 4, writeup: null });
  expect(result.passed).toBe(false);
  expect(result.scored).toBe(3);
  expect(result.total).toBe(12);
  expect(result.maximum).toBe(16);
  expect(result.checks.find(check => check.key === "complete")?.met).toBe(false);
});

test("approval needs the total and every criterion floor", () => {
  const lowTotal = scoreReview(rubric, { structure: 4, responsive: 4, accessibility: 4, writeup: 1 });
  expect(lowTotal.total).toBe(13);
  expect(lowTotal.passed).toBe(false);
  expect(lowTotal.failing).toEqual([]);
  expect(lowTotal.checks.find(check => check.key === "total")?.met).toBe(false);

  const passing = scoreReview({ ...rubric, minimum_total: 12 }, {
    structure: 4,
    responsive: 4,
    accessibility: 4,
    writeup: 3,
  });
  expect(passing.total).toBe(15);
  expect(passing.passed).toBe(true);
  expect(passing.failing).toEqual([]);
  expect(passing.average).toBeCloseTo(3.75);
});

test("a criterion below its own floor blocks approval even when the total clears", () => {
  const result = scoreReview({ ...rubric, minimum_total: 12 }, {
    structure: 1,
    responsive: 4,
    accessibility: 4,
    writeup: 4,
  });
  expect(result.total).toBe(13);
  expect(result.passed).toBe(false);
  expect(result.failing).toEqual(["structure"]);
  expect(result.checks.find(check => check.key === "criterion-structure")?.met).toBe(false);
});

test("out-of-bounds scores are reported, not silently clamped", () => {
  const result = scoreReview(rubric, { structure: 9, responsive: 4, accessibility: 4, writeup: 4 });
  expect(result.checks.find(check => check.key === "bounds")?.met).toBe(false);
  expect(result.passed).toBe(false);
});

test("waiting days and the five-day service level", () => {
  const now = Date.parse("2026-03-10T12:00:00Z");
  expect(sla({ created_at: "2026-03-10T09:00:00Z" }, now).tone).toBe("is-new");
  expect(sla({ created_at: "2026-03-07T12:00:00Z" }, now).tone).toBe("is-due");
  const overdue = sla({ created_at: "2026-03-04T12:00:00Z" }, now);
  expect(overdue.tone).toBe("is-overdue");
  expect(overdue.label).toBe("Waiting 6 days");
  expect(overdue.note).toContain("five-day");
  expect(sla({ created_at: "not a date" }, now).days).toBe(0);
});

test("the backend flag wins even if the timestamps look recent", () => {
  const now = Date.parse("2026-03-10T12:00:00Z");
  expect(sla({ created_at: "2026-03-10T09:00:00Z", waiting_over_five_days: true }, now).tone).toBe(
    "is-overdue",
  );
});

test("stage and attempt labels read like the spec", () => {
  expect(stageLabel({ review_stage: "second", second_review_required: true })).toBe("Second review");
  expect(stageLabel({ review_stage: "primary", second_review_required: false })).toBe("Primary review");
  expect(stageLabel({ review_stage: "", second_review_required: true })).toBe("Second review");
  expect(attemptLabel(1)).toBe("First submission");
  expect(attemptLabel(3)).toBe("Resubmission 3 of 4");
  expect(attemptLabel(4)).toContain("final attempt");
});

const item = (overrides: Partial<MentorQueueItem> = {}): MentorQueueItem =>
  ({ ...demoMentorQueue[0], ...overrides }) as MentorQueueItem;

test("repository facts reflect the validation state", () => {
  const ok = repositoryFacts(item());
  expect(ok.every(fact => fact.ok)).toBe(true);

  const missing = repositoryFacts(
    item({
      validation_status: "failed",
      repository_commit: "",
      live_url: "",
      repository_checks: [],
    }),
  );
  expect(missing.filter(fact => !fact.ok).map(fact => fact.label)).toEqual([
    "Repository reachable",
    "README detected",
    "Commit pinned",
    "Deployed link supplied",
  ]);
});

test("the sample queue opens on the overdue submission", () => {
  expect(demoMentorQueue.length).toBeGreaterThan(1);
  expect(demoMentorQueue[0].waiting_over_five_days).toBe(true);
  expect(demoMentorQueue[0].rubric.criteria.length).toBeGreaterThanOrEqual(4);
  expect(demoMentorQueue[0].rubric.criteria.length).toBeLessThanOrEqual(6);
  expect(demoMentorQueue.some(entry => entry.review_stage === "second")).toBe(true);
});
