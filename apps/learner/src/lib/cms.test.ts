import { expect, test } from "vitest";
import {
  blockProblem,
  canApprove,
  canEdit,
  checkQuestionProblem,
  coverageSummary,
  csvTemplate,
  demoCoverage,
  demoDrafts,
  editDraft,
  labProblems,
  lessonProblems,
  parseCsv,
  parseQuestionCsv,
  practiceProblems,
  publishBlockers,
  questionProblems,
  recordSolutionRun,
  workflowSteps,
  type ContentBlock,
  type ContentDraft,
  type LabDraft,
  type PracticeDraft,
  type QuestionDraft,
} from "./cms";

const draft: ContentDraft = demoDrafts[0];

test("every block type declares what it needs before it can save", () => {
  expect(blockProblem({ type: "heading", text: "" })).toContain("heading");
  expect(blockProblem({ type: "heading", text: "Landmarks" })).toBeNull();
  expect(blockProblem({ type: "code", text: "x = 1" })).toContain("language");
  expect(blockProblem({ type: "code", language: "python", text: "x = 1" })).toBeNull();
  expect(blockProblem({ type: "image", url: "https://x.test/a.png" })).toContain("alt");
  expect(blockProblem({ type: "image", url: "https://x.test/a.png", alt: "A diagram" })).toBeNull();
  expect(blockProblem({ type: "video", url: "https://x.test/v.mp4" })).toContain("transcript");
  expect(
    blockProblem({ type: "video", url: "https://x.test/v.mp4", transcript: "Spoken words." }),
  ).toBeNull();
  expect(blockProblem({ type: "diagram" })).toContain("asset URL");
});

test("a lesson needs a heading and complete blocks, and 1–2 check questions", () => {
  const blocks: ContentBlock[] = [
    { id: "b1", type: "text", text: "No heading here." },
    { id: "b2", type: "image", url: "" },
  ];
  const problems = lessonProblems(blocks);
  expect(problems.map(problem => problem.blockId)).toEqual([null, "b2"]);
  expect(lessonProblems([])[0].blockId).toBeNull();
  expect(checkQuestionProblem(0)).toContain("at least one");
  expect(checkQuestionProblem(1)).toBeNull();
  expect(checkQuestionProblem(2)).toBeNull();
  expect(checkQuestionProblem(3)).toContain("at most two");
});

test("workflow shows the four stages and marks the current one", () => {
  const steps = workflowSteps("approved");
  expect(steps.map(step => step.key)).toEqual(["draft", "in_review", "approved", "published"]);
  expect(steps.filter(step => step.done).map(step => step.key)).toEqual(["draft", "in_review"]);
  expect(steps[2].current).toBe(true);
  const published = workflowSteps("published");
  expect(published.slice(0, 3).every(step => step.done)).toBe(true);
  expect(published[3].current).toBe(true);
});

test("a second author must approve, and self-approval is refused", () => {
  expect(canApprove(draft, { id: draft.authorId, name: draft.authorName }).ok).toBe(false);
  expect(canApprove(draft, { id: "author-kofi", name: "Kofi Boateng" })).toEqual({ ok: true });
  expect(canApprove({ ...draft, status: "draft" }, { id: "x", name: "X" }).ok).toBe(false);
  expect(
    canApprove({ ...draft, approvedRevision: draft.revision }, { id: "x", name: "X" }).ok,
  ).toBe(false);
});

test("editing bumps the revision, drops the approval and returns to draft", () => {
  const approved: ContentDraft = {
    ...draft,
    status: "approved",
    approvedBy: "author-kofi",
    approvedRevision: draft.revision,
  };
  expect(canEdit(approved)).toBe(false);
  const edited = editDraft(draft, { title: "A new title" });
  expect(edited.revision).toBe(draft.revision + 1);
  expect(edited.status).toBe("draft");
  expect(edited.approvedBy).toBeUndefined();
  expect(editDraft({ ...draft, status: "published" }, { title: "Nope" }).title).toBe(draft.title);
});

test("publishing is blocked until the current revision is approved by someone else", () => {
  const approved: ContentDraft = {
    ...draft,
    status: "approved",
    approvedBy: "author-kofi",
    approvedRevision: draft.revision,
  };
  expect(publishBlockers(approved, { checkQuestions: 2 })).toEqual([]);
  const stale = publishBlockers({ ...approved, revision: approved.revision + 1 }, { checkQuestions: 2 });
  expect(stale.map(blocker => blocker.key)).toContain("revision");
  const self = publishBlockers(
    { ...approved, approvedBy: approved.authorId },
    { checkQuestions: 2 },
  );
  expect(self.map(blocker => blocker.key)).toContain("self");
  const missingChecks = publishBlockers(approved, { checkQuestions: 0 });
  expect(missingChecks.map(blocker => blocker.key)).toContain("checks");
  expect(publishBlockers(draft).map(blocker => blocker.key)).toContain("status");
});

const practice: PracticeDraft = {
  language: "python",
  instructions: "Return the sum.",
  starterCode: { python: "def add(a, b):\n    pass\n" },
  solution: "def add(a, b):\n    return a + b\n",
  sampleTests: [{ id: "s1", input: "1 2", expected: "3" }],
  hiddenTests: [{ id: "h1", input: "-1 1", expected: "0" }],
  hints: ["Add the two arguments."],
  cpuSeconds: 1,
  memoryMb: 128,
  objectiveCodes: ["PY-01"],
  solutionValidated: false,
};

test("the practice builder enforces tests, limits and the run-the-solution gate", () => {
  const keys = practiceProblems(practice).map(problem => problem.key);
  expect(keys).toEqual(["solution"]);
  expect(
    practiceProblems({ ...practice, solutionValidated: true, cpuSeconds: 5 }).map(problem => problem.key),
  ).toContain("cpu");
  expect(
    practiceProblems({ ...practice, solutionValidated: true, memoryMb: 1024 }).map(problem => problem.key),
  ).toContain("memory");
  expect(
    practiceProblems({ ...practice, solutionValidated: true, hints: ["a", "b", "c", "d"] }).map(
      problem => problem.key,
    ),
  ).toContain("hints");
  expect(
    practiceProblems({ ...practice, solutionValidated: true, sampleTests: [] }).map(problem => problem.key),
  ).toContain("samples");
});

test("a failed run does not unlock publishing, a clean run does", () => {
  const failed = recordSolutionRun(practice, {
    passed: 1,
    failed: 1,
    failures: [{ testId: "h1", message: "expected 0, got 1" }],
    durationMs: 90,
  });
  expect(failed.solutionValidated).toBe(false);
  const clean = recordSolutionRun(practice, {
    passed: 2,
    failed: 0,
    failures: [],
    durationMs: 74,
  });
  expect(clean.solutionValidated).toBe(true);
  expect(clean.validatedAt).toBeTruthy();
  expect(
    recordSolutionRun(practice, { passed: 1, failed: 0, failures: [], durationMs: 10 }).solutionValidated,
  ).toBe(false);
});

test("a lab needs an image, instructions, a checker and a sane time limit", () => {
  const lab: LabDraft = {
    image: "cohort/postgres-16:latest",
    instructions: "Rank the orders.",
    setupScript: "",
    checkerScript: "psql -f check.sql",
    timeLimitSeconds: 1800,
    objectiveCodes: ["SQL-07"],
  };
  expect(labProblems(lab)).toEqual([]);
  expect(labProblems({ ...lab, checkerScript: "" }).map(problem => problem.key)).toEqual(["checker"]);
  expect(labProblems({ ...lab, timeLimitSeconds: 0 }).map(problem => problem.key)).toEqual(["time"]);
  expect(labProblems({ ...lab, image: "" }).map(problem => problem.key)).toEqual(["image"]);
});

const question: QuestionDraft = {
  id: "q1",
  type: "single",
  stem: "Which status code means Not Found?",
  scenario: "",
  options: [
    { id: "A", text: "200", correct: false, explanation: "Success." },
    { id: "B", text: "302", correct: false, explanation: "Redirect." },
    { id: "C", text: "404", correct: true, explanation: "Missing resource." },
    { id: "D", text: "500", correct: false, explanation: "Server fault." },
  ],
  answer: "C",
  explanation: "404 is missing.",
  tags: ["http"],
  difficulty: "easy",
  objectiveCode: "HTTP-01",
  original: true,
  flagged: false,
};

test("question validation covers item type, explanations and the originality checkbox", () => {
  expect(questionProblems(question)).toEqual([]);
  expect(questionProblems({ ...question, original: false })).toContain(
    "Confirm this is an original question before it can be published.",
  );
  expect(questionProblems({ ...question, options: question.options.slice(0, 3) })).toContain(
    "Single choice needs exactly four options.",
  );
  expect(
    questionProblems({
      ...question,
      options: question.options.map(option => ({ ...option, explanation: "" })),
    }),
  ).toContain("Explain every option, right or wrong. That is how learners learn.");
  expect(questionProblems({ ...question, objectiveCode: "" })).toContain(
    "Tag the question to an objective so coverage can count it.",
  );
  expect(
    questionProblems({ ...question, type: "ordering", options: question.options.slice(0, 2) }),
  ).toContain("Ordering questions need at least three steps.");
});

test("the CSV reader handles quoted commas, doubled quotes and CRLF", () => {
  const rows = parseCsv('a,b\r\n"one, two","say ""hi"""\r\n');
  expect(rows).toEqual([
    ["a", "b"],
    ["one, two", 'say "hi"'],
  ]);
});

test("the bulk import parses the template and reports every bad row by line", () => {
  const clean = parseQuestionCsv(csvTemplate);
  expect(clean.errors).toEqual([]);
  expect(clean.rows).toHaveLength(4);
  expect(clean.rows[0].question.type).toBe("single");
  expect(clean.rows[0].question.options.filter(option => option.correct)).toHaveLength(1);
  expect(clean.rows[1].question.options.filter(option => option.correct).map(option => option.id)).toEqual([
    "A",
    "C",
  ]);
  expect(clean.rows[3].question.type).toBe("fill");

  const broken = parseQuestionCsv(
    [
      "type,stem,option_a,option_b,option_c,option_d,correct,difficulty,tags,explanation,original,objective_code,scenario",
      "essay,Write a lot,,,,,,easy,,,yes,OBJ-1,",
      "single,Missing options,,C,medium,,,,yes,OBJ-1,",
      "single,No confirmation,A,B,C,D,C,easy,,,,OBJ-1,",
    ].join("\n"),
  );
  expect(broken.rows).toHaveLength(0);
  const messages = broken.errors.map(error => `${error.line}:${error.message}`);
  expect(messages.some(message => message.startsWith("2:Unknown question type"))).toBe(true);
  expect(messages.some(message => message.startsWith("3:Difficulty must be"))).toBe(true);
  expect(messages.some(message => message.startsWith("4:"))).toBe(true);
  expect(broken.warnings.some(warning => warning.line === 4 && warning.message.includes("Original"))).toBe(true);
});

test("a CSV with a missing column is refused before any row is read", () => {
  const result = parseQuestionCsv("type,stem,correct\nsingle,Hello,C\n");
  expect(result.rows).toEqual([]);
  expect(result.errors[0].message).toContain("Missing column(s)");
  expect(result.errors[0].message).toContain("option_a");
});

test("the coverage grid counts gaps and warns on missing content categories", () => {
  const summary = coverageSummary(demoCoverage);
  expect(summary.objectives).toBe(demoCoverage.length);
  expect(summary.gaps).toBe(2);
  expect(summary.withWarnings).toBeGreaterThan(0);
  expect(summary.totals.questions).toBeGreaterThan(0);
  expect(summary.weakest[0].totalContent).toBe(0);
  expect(coverageSummary([])).toEqual({
    objectives: 0,
    gaps: 0,
    withWarnings: 0,
    totals: { lessons: 0, tasks: 0, questions: 0, labs: 0, projects: 0 },
    weakest: [],
  });
});
