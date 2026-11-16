/**
 * Content authoring (spec §9.1) domain model: structured lesson blocks, the
 * draft → in review → approved → published workflow, the builder validation
 * rules that gate publishing, the objective coverage grid and the CSV bulk
 * import preview. Pure functions only, so the same rules are testable and the
 * UI never has to guess whether a draft may be published.
 */

export type BlockType = "heading" | "text" | "code" | "image" | "callout" | "diagram" | "video";

export type ContentBlock = {
  id: string;
  type: BlockType;
  text?: string;
  language?: string;
  url?: string;
  alt?: string;
  transcript?: string;
};

export type ContentStatus = "draft" | "in_review" | "approved" | "published";

export type ContentKind = "lesson" | "practice" | "lab";

export type ContentDraft = {
  id: string;
  unitId: string;
  unitTitle: string;
  kind: ContentKind;
  title: string;
  status: ContentStatus;
  version: number;
  revision: number;
  authorId: string;
  authorName: string;
  approvedBy?: string;
  approvedByName?: string;
  approvedRevision?: number;
  publishedVersion?: number;
  updatedAt: string;
  objectiveCodes: string[];
  blocks: ContentBlock[];
  pinnedEnrollments: number;
};

export const blockLabels: Record<BlockType, string> = {
  heading: "Heading",
  text: "Text",
  code: "Code block",
  image: "Image",
  callout: "Callout",
  diagram: "Diagram",
  video: "Video",
};

export const blockHint: Record<BlockType, string> = {
  heading: "Breaks the lesson into scannable sections. Text is the heading itself.",
  text: "A paragraph of prose. Stored as JSON text, never raw HTML.",
  code: "A syntax-highlighted block. Pick the language so highlighting and copy work.",
  image: "A diagram or screenshot with alt text for screen readers.",
  callout: "A short aside: warning, tip or definition.",
  diagram: "An embedded diagram reference, rendered from the asset URL.",
  video: "A video with a transcript. Transcripts are always available, data saver or not.",
};

const blockTypes: BlockType[] = [
  "heading",
  "text",
  "code",
  "image",
  "callout",
  "diagram",
  "video",
];

export function isBlockType(value: string): value is BlockType {
  return (blockTypes as string[]).includes(value);
}

/** Why a single block cannot be saved, or null when it is complete. */
export function blockProblem(block: Omit<ContentBlock, "id">): string | null {
  const text = (block.text ?? "").trim();
  switch (block.type) {
    case "heading":
      return text.length === 0 ? "A heading needs its text." : null;
    case "text":
      return text.length === 0 ? "A text block needs its paragraph." : null;
    case "callout":
      return text.length === 0 ? "A callout needs its message." : null;
    case "code":
      if (!block.language) return "Choose the language for the code block.";
      return text.length === 0 ? "A code block needs its code." : null;
    case "image":
      if (!block.url) return "An image needs its URL.";
      return (block.alt ?? "").trim().length === 0 ? "An image needs alt text." : null;
    case "diagram":
      return block.url ? null : "A diagram needs its asset URL.";
    case "video":
      if (!block.url) return "A video needs its URL.";
      return (block.transcript ?? "").trim().length === 0
        ? "A video needs a transcript before learners meet it."
        : null;
    default:
      return null;
  }
}

export type LessonProblem = { blockId: string | null; message: string };

/** Structural problems with a whole lesson body. */
export function lessonProblems(blocks: readonly ContentBlock[]): LessonProblem[] {
  const problems: LessonProblem[] = [];
  if (blocks.length === 0) {
    problems.push({ blockId: null, message: "Add at least one block before saving." });
    return problems;
  }
  if (!blocks.some(block => block.type === "heading")) {
    problems.push({ blockId: null, message: "Start the lesson with a heading block." });
  }
  for (const block of blocks) {
    const problem = blockProblem(block);
    if (problem) problems.push({ blockId: block.id, message: problem });
  }
  return problems;
}

/** The backend stores 1–2 check questions per lesson. */
export function checkQuestionProblem(count: number): string | null {
  if (count < 1) return "A lesson needs at least one check question.";
  if (count > 2) return "A lesson carries at most two check questions.";
  return null;
}

export type WorkflowStep = {
  key: ContentStatus;
  label: string;
  done: boolean;
  current: boolean;
};

export function workflowSteps(status: ContentStatus): WorkflowStep[] {
  const order: ContentStatus[] = ["draft", "in_review", "approved", "published"];
  const index = order.indexOf(status);
  return order.map((key, position) => ({
    key,
    label: statusLabels[key],
    done: position < index,
    current: position === index,
  }));
}

export const statusLabels: Record<ContentStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  published: "Published",
};

export const statusTone: Record<ContentStatus, string> = {
  draft: "neutral",
  in_review: "warning",
  approved: "info",
  published: "success",
};

export function nextAction(draft: ContentDraft): { label: string; to: ContentStatus } | null {
  switch (draft.status) {
    case "draft":
      return { label: "Send to review", to: "in_review" };
    case "in_review":
      return { label: "Approve", to: "approved" };
    case "approved":
      return { label: "Publish", to: "published" };
    default:
      return null;
  }
}

export type Author = { id: string; name: string };

export function sameAuthor(left: Author, right: Author): boolean {
  return left.id === right.id;
}

/**
 * A second author must approve before publishing. The author of the current
 * revision can never approve it, and an approval only covers the revision it
 * was made against.
 */
export function canApprove(draft: ContentDraft, actor: Author): { ok: boolean; reason?: string } {
  if (draft.status !== "in_review") {
    return { ok: false, reason: "Only a draft in review can be approved." };
  }
  if (sameAuthor({ id: draft.authorId, name: draft.authorName }, actor)) {
    return { ok: false, reason: "A second author must approve. You wrote this revision." };
  }
  if (draft.approvedRevision === draft.revision) {
    return { ok: false, reason: "This revision is already approved." };
  }
  return { ok: true };
}

export function canEdit(draft: ContentDraft): boolean {
  return draft.status === "draft" || draft.status === "in_review";
}

/** Any edit bumps the revision and invalidates a previous approval. */
export function editDraft(draft: ContentDraft, patch: Partial<ContentDraft>): ContentDraft {
  if (!canEdit(draft)) return draft;
  const contentChanged =
    patch.blocks !== undefined ||
    patch.objectiveCodes !== undefined ||
    patch.title !== undefined;
  return {
    ...draft,
    ...patch,
    revision: contentChanged ? draft.revision + 1 : draft.revision,
    status: draft.status === "in_review" && contentChanged ? "draft" : draft.status,
    approvedBy: contentChanged ? undefined : patch.approvedBy ?? draft.approvedBy,
    approvedRevision: contentChanged ? undefined : patch.approvedRevision ?? draft.approvedRevision,
  };
}

export type PublishBlocker = { key: string; message: string };

export function publishBlockers(
  draft: ContentDraft,
  options: { checkQuestions?: number; practice?: PracticeDraft; lab?: LabDraft } = {},
): PublishBlocker[] {
  const blockers: PublishBlocker[] = [];
  if (draft.status !== "approved") {
    blockers.push({ key: "status", message: "The draft must be approved first." });
  }
  if (draft.approvedRevision !== draft.revision) {
    blockers.push({
      key: "revision",
      message: "The approval is for an older revision. Send the current revision to review again.",
    });
  }
  if (draft.approvedBy && draft.approvedBy === draft.authorId) {
    blockers.push({ key: "self", message: "The approving author cannot be the author." });
  }
  for (const problem of lessonProblems(draft.blocks)) {
    blockers.push({ key: `block:${problem.blockId ?? "lesson"}`, message: problem.message });
  }
  if (draft.kind === "lesson" && options.checkQuestions !== undefined) {
    const problem = checkQuestionProblem(options.checkQuestions);
    if (problem) blockers.push({ key: "checks", message: problem });
  }
  if (draft.kind === "practice" && options.practice) {
    for (const problem of practiceProblems(options.practice)) {
      blockers.push({ key: `practice:${problem.key}`, message: problem.message });
    }
  }
  if (draft.kind === "lab" && options.lab) {
    for (const problem of labProblems(options.lab)) {
      blockers.push({ key: `lab:${problem.key}`, message: problem.message });
    }
  }
  return blockers;
}

// ---------------------------------------------------------------- practice tasks

export type PracticeTest = { id: string; input: string; expected: string };

export type PracticeDraft = {
  language: string;
  instructions: string;
  starterCode: Record<string, string>;
  solution: string;
  sampleTests: PracticeTest[];
  hiddenTests: PracticeTest[];
  hints: string[];
  cpuSeconds: number;
  memoryMb: number;
  objectiveCodes: string[];
  solutionValidated: boolean;
  validatedAt?: string;
};

export const practiceLanguages = [
  "python",
  "javascript",
  "sql",
  "bash",
  "cpp",
  "html_css",
] as const;

export const PRACTICE_LIMITS = { maxCpuSeconds: 2, maxMemoryMb: 256, maxHints: 3 };

/** Mirrors the backend builder bounds and the publish gate. */
export function practiceProblems(practice: PracticeDraft): PublishBlocker[] {
  const problems: PublishBlocker[] = [];
  if (practice.instructions.trim().length === 0) {
    problems.push({ key: "instructions", message: "Practice tasks need instructions." });
  }
  if (practice.sampleTests.length === 0) {
    problems.push({ key: "samples", message: "Add at least one visible sample test." });
  }
  if (practice.hiddenTests.length === 0) {
    problems.push({ key: "hidden", message: "Add at least one hidden test." });
  }
  if (practice.hints.length > PRACTICE_LIMITS.maxHints) {
    problems.push({ key: "hints", message: "At most three hints." });
  }
  if (practice.cpuSeconds <= 0 || practice.cpuSeconds > PRACTICE_LIMITS.maxCpuSeconds) {
    problems.push({
      key: "cpu",
      message: `The CPU limit must be between 0 and ${PRACTICE_LIMITS.maxCpuSeconds} seconds.`,
    });
  }
  if (practice.memoryMb < 1 || practice.memoryMb > PRACTICE_LIMITS.maxMemoryMb) {
    problems.push({
      key: "memory",
      message: `The memory limit must be between 1 and ${PRACTICE_LIMITS.maxMemoryMb} MB.`,
    });
  }
  if (!practice.solutionValidated) {
    problems.push({
      key: "solution",
      message: "Run the solution against the tests. It must pass before publishing.",
    });
  }
  return problems;
}

export type SolutionRun = {
  passed: number;
  failed: number;
  failures: Array<{ testId: string; message: string }>;
  durationMs: number;
};

export function recordSolutionRun(practice: PracticeDraft, run: SolutionRun): PracticeDraft {
  const clean = run.failed === 0 && run.passed >= practice.sampleTests.length + practice.hiddenTests.length;
  return {
    ...practice,
    solutionValidated: clean,
    validatedAt: clean ? new Date().toISOString() : undefined,
  };
}

// -------------------------------------------------------------------- lab builder

export type LabDraft = {
  image: string;
  instructions: string;
  setupScript: string;
  checkerScript: string;
  timeLimitSeconds: number;
  objectiveCodes: string[];
};

export const LAB_LIMITS = { maxTimeLimitSeconds: 86400 };

export function labProblems(lab: LabDraft): PublishBlocker[] {
  const problems: PublishBlocker[] = [];
  if (lab.image.trim().length === 0) problems.push({ key: "image", message: "Choose an environment image." });
  if (lab.instructions.trim().length === 0) {
    problems.push({ key: "instructions", message: "The lab needs learner instructions." });
  }
  if (lab.checkerScript.trim().length === 0) {
    problems.push({ key: "checker", message: "A lab needs a checker script to grade it." });
  }
  if (lab.timeLimitSeconds < 1 || lab.timeLimitSeconds > LAB_LIMITS.maxTimeLimitSeconds) {
    problems.push({ key: "time", message: "The time limit must be between 1 second and 24 hours." });
  }
  return problems;
}

// ------------------------------------------------------------------ question bank

export type QuestionType =
  | "single"
  | "multi"
  | "ordering"
  | "fill"
  | "code"
  | "pbq"
  | "scenario";

export const questionTypeLabels: Record<QuestionType, string> = {
  single: "Single choice",
  multi: "Multiple select",
  ordering: "Drag and drop / ordering",
  fill: "Fill in the blank",
  code: "Code question",
  pbq: "Performance-based (PBQ)",
  scenario: "Scenario set",
};

export type Difficulty = "easy" | "medium" | "hard";

export const difficulties: Difficulty[] = ["easy", "medium", "hard"];

export type QuestionOption = {
  id: string;
  text: string;
  correct: boolean;
  explanation: string;
};

export type QuestionDraft = {
  id: string;
  type: QuestionType;
  stem: string;
  scenario: string;
  options: QuestionOption[];
  answer: string;
  explanation: string;
  tags: string[];
  difficulty: Difficulty;
  objectiveCode: string;
  original: boolean;
  flagged: boolean;
};

export function questionProblems(question: QuestionDraft): string[] {
  const problems: string[] = [];
  if (question.stem.trim().length === 0) problems.push("The question needs a stem.");
  if (question.objectiveCode.trim().length === 0) {
    problems.push("Tag the question to an objective so coverage can count it.");
  }
  if (!question.original) {
    problems.push("Confirm this is an original question before it can be published.");
  }
  if (question.type === "single") {
    if (question.options.length !== 4) problems.push("Single choice needs exactly four options.");
    if (question.options.filter(option => option.correct).length !== 1) {
      problems.push("Single choice needs exactly one correct option.");
    }
  }
  if (question.type === "multi") {
    if (question.options.length < 2) problems.push("Multiple select needs at least two options.");
    if (question.options.filter(option => option.correct).length < 1) {
      problems.push("Mark at least one correct option.");
    }
  }
  if (question.type === "ordering" && question.options.length < 3) {
    problems.push("Ordering questions need at least three steps.");
  }
  if ((question.type === "fill" || question.type === "code") && question.answer.trim().length === 0) {
    problems.push("Give the expected answer or test reference.");
  }
  if (question.type === "scenario" && question.scenario.trim().length === 0) {
    problems.push("A scenario set needs its scenario text.");
  }
  if (question.options.some(option => option.text.trim().length === 0)) {
    problems.push("Every option needs text.");
  }
  if (question.options.some(option => option.explanation.trim().length === 0)) {
    problems.push("Explain every option, right or wrong. That is how learners learn.");
  }
  return problems;
}

// ------------------------------------------------------------------ CSV bulk import

export const csvTemplateHeaders = [
  "type",
  "stem",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "correct",
  "difficulty",
  "tags",
  "explanation",
  "original",
  "objective_code",
  "scenario",
] as const;

export const csvTemplate = `${csvTemplateHeaders.join(",")}
single,"Which status code means Not Found?",200 OK,302 Found,404 Not Found,500 Error,C,medium,"http,status-codes","404 is the client error for a missing resource.",yes,HTTP-01,
multi,"Which of these are semantic elements?",<header>,<div>,<nav>,<main>,"A,C",easy,"html,semantics","header and nav describe structure; div is generic.",yes,HTML-02,
ordering,"Order the page load steps",Resolve DNS,Open a connection,Send the request,Render the response,"A,B,C,D",easy,"http,performance","DNS first, then connect, request, render.",yes,HTTP-03,
fill,"Which SQL clause filters grouped rows?",,,,,"HAVING",hard,"sql,aggregation","WHERE filters rows; HAVING filters groups.",yes,SQL-04,
`;

export type CsvError = { line: number; message: string };
export type CsvRow = { line: number; question: QuestionDraft };
export type CsvParseResult = {
  rows: CsvRow[];
  errors: CsvError[];
  warnings: CsvError[];
  total: number;
};

/** Minimal RFC-4180 reader: quoted fields, doubled quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(cells => cells.some(cell => cell.trim().length > 0));
}

const letters = "ABCDEFGH";

function parseType(value: string): QuestionType | null {
  const key = value.trim().toLowerCase();
  const match = (Object.keys(questionTypeLabels) as QuestionType[]).find(
    type => type === key || questionTypeLabels[type].toLowerCase() === key,
  );
  return match ?? null;
}

export function parseQuestionCsv(text: string): CsvParseResult {
  const table = parseCsv(text);
  const errors: CsvError[] = [];
  const warnings: CsvError[] = [];
  const rows: CsvRow[] = [];
  if (table.length === 0) {
    return { rows, errors: [{ line: 1, message: "The file is empty." }], warnings, total: 0 };
  }
  const header = table[0].map(cell => cell.trim().toLowerCase());
  const missing = csvTemplateHeaders.filter(name => !header.includes(name));
  if (missing.length > 0) {
    return {
      rows,
      errors: [{ line: 1, message: `Missing column(s): ${missing.join(", ")}.` }],
      warnings,
      total: 0,
    };
  }
  const at = (cells: string[], name: string) => (cells[header.indexOf(name)] ?? "").trim();

  table.slice(1).forEach((cells, offset) => {
    const line = offset + 2;
    const type = parseType(at(cells, "type"));
    if (!type) {
      errors.push({ line, message: `Unknown question type "${at(cells, "type")}".` });
      return;
    }
    const options: QuestionOption[] = (["option_a", "option_b", "option_c", "option_d"] as const)
      .map((column, index) => ({
        id: letters[index],
        text: at(cells, column),
        correct: false,
        explanation: at(cells, "explanation"),
      }))
      .filter(option => option.text.length > 0);
    const correctCells = at(cells, "correct")
      .toUpperCase()
      .split(/[\s,;|]+/)
      .filter(Boolean);
    for (const letter of correctCells) {
      const option = options.find(entry => entry.id === letter);
      if (option) option.correct = true;
      else if (/^[A-H]$/.test(letter)) {
        errors.push({ line, message: `Correct answer "${letter}" has no matching option.` });
      }
    }
    const difficultyValue = at(cells, "difficulty").toLowerCase();
    const difficulty = (difficulties as string[]).includes(difficultyValue)
      ? (difficultyValue as Difficulty)
      : null;
    if (!difficulty) {
      errors.push({ line, message: "Difficulty must be easy, medium or hard." });
      return;
    }
    const original = /^(yes|y|true|1)$/i.test(at(cells, "original"));
    if (!original) {
      warnings.push({ line, message: "Original-question confirmation is not set; it cannot publish." });
    }
    const question: QuestionDraft = {
      id: `import-${line}`,
      type,
      stem: at(cells, "stem"),
      scenario: at(cells, "scenario"),
      options,
      answer: at(cells, "correct"),
      explanation: at(cells, "explanation"),
      tags: at(cells, "tags")
        .split(/[,;|]/)
        .map(tag => tag.trim())
        .filter(Boolean),
      difficulty,
      objectiveCode: at(cells, "objective_code"),
      original,
      flagged: false,
    };
    const problems = questionProblems(question);
    for (const problem of problems) errors.push({ line, message: problem });
    if (problems.length === 0) rows.push({ line, question });
  });

  const seen = new Map<string, number>();
  for (const row of rows) {
    const key = row.question.stem.trim().toLowerCase();
    const first = seen.get(key);
    if (first) warnings.push({ line: row.line, message: `Same stem as line ${first}.` });
    else seen.set(key, row.line);
  }

  return { rows, errors, warnings, total: table.length - 1 };
}

// ------------------------------------------------------------------ coverage grid

export type CoverageRow = {
  objectiveCode: string;
  lessons: number;
  tasks: number;
  questions: number;
  labs: number;
  projects: number;
  otherUnits: number;
  totalContent: number;
  gap: boolean;
  warnings: string[];
};

export type CoverageSummary = {
  objectives: number;
  gaps: number;
  withWarnings: number;
  totals: { lessons: number; tasks: number; questions: number; labs: number; projects: number };
  weakest: CoverageRow[];
};

export function coverageSummary(rows: readonly CoverageRow[]): CoverageSummary {
  const totals = rows.reduce(
    (sum, row) => ({
      lessons: sum.lessons + row.lessons,
      tasks: sum.tasks + row.tasks,
      questions: sum.questions + row.questions,
      labs: sum.labs + row.labs,
      projects: sum.projects + row.projects,
    }),
    { lessons: 0, tasks: 0, questions: 0, labs: 0, projects: 0 },
  );
  return {
    objectives: rows.length,
    gaps: rows.filter(row => row.gap).length,
    withWarnings: rows.filter(row => row.warnings.length > 0).length,
    totals,
    weakest: [...rows]
      .sort((left, right) => left.totalContent - right.totalContent)
      .filter(row => row.gap || row.warnings.length > 0)
      .slice(0, 5),
  };
}

export function coverageTone(row: CoverageRow): "gap" | "warning" | "ok" {
  if (row.gap) return "gap";
  if (row.warnings.length > 0) return "warning";
  return "ok";
}

export const coverageCategories: Array<{ key: keyof CoverageSummary["totals"]; label: string }> = [
  { key: "lessons", label: "Lessons" },
  { key: "tasks", label: "Practice" },
  { key: "questions", label: "Questions" },
  { key: "labs", label: "Labs" },
  { key: "projects", label: "Projects" },
];

// -------------------------------------------------------------------- demo data

const demoBlock = (id: string, block: Omit<ContentBlock, "id">): ContentBlock => ({ id, ...block });

export const demoDrafts: ContentDraft[] = [
  {
    id: "draft-html-semantics",
    unitId: "unit-html-semantics",
    unitTitle: "Semantic HTML",
    kind: "lesson",
    title: "Semantic HTML: structure you can read",
    status: "in_review",
    version: 4,
    revision: 7,
    authorId: "author-ama",
    authorName: "Ama Mensah",
    updatedAt: "2026-11-15T16:40:00Z",
    objectiveCodes: ["HTML-02", "HTML-03"],
    pinnedEnrollments: 0,
    blocks: [
      demoBlock("b1", { type: "heading", text: "Landmarks describe the page" }),
      demoBlock("b2", {
        type: "text",
        text: "A landmark element says what a region is for, before any styling is applied. Screen readers and search engines both read them.",
      }),
      demoBlock("b3", { type: "code", language: "html", text: "<header>…</header>\n<main>…</main>\n<nav>…</nav>" }),
      demoBlock("b4", {
        type: "callout",
        text: "A div is not a landmark. If the page has a header, say so with <header>.",
      }),
    ],
  },
  {
    id: "draft-fetch",
    unitId: "unit-fetch-api",
    unitTitle: "Fetching data",
    kind: "practice",
    title: "Fetch and render a list",
    status: "draft",
    version: 2,
    revision: 3,
    authorId: "author-kofi",
    authorName: "Kofi Boateng",
    updatedAt: "2026-11-16T08:12:00Z",
    objectiveCodes: ["JS-04"],
    pinnedEnrollments: 0,
    blocks: [
      demoBlock("f1", { type: "heading", text: "Render what the API returns" }),
      demoBlock("f2", { type: "text", text: "Fetch /api/items and render each name in a list." }),
    ],
  },
  {
    id: "draft-sql-window",
    unitId: "unit-sql-window",
    unitTitle: "Window functions",
    kind: "lab",
    title: "Rank orders inside each region",
    status: "approved",
    version: 6,
    revision: 9,
    authorId: "author-ama",
    authorName: "Ama Mensah",
    approvedBy: "author-kofi",
    approvedByName: "Kofi Boateng",
    approvedRevision: 9,
    updatedAt: "2026-11-14T11:05:00Z",
    objectiveCodes: ["SQL-07"],
    pinnedEnrollments: 38,
    blocks: [
      demoBlock("s1", { type: "heading", text: "Rank without losing the detail rows" }),
      demoBlock("s2", {
        type: "text",
        text: "Use ROW_NUMBER() partitioned by region, ordered by total, and keep every order row.",
      }),
    ],
  },
  {
    id: "draft-http-caching",
    unitId: "unit-http-cache",
    unitTitle: "HTTP caching",
    kind: "lesson",
    title: "Cache headers that do not lie",
    status: "published",
    version: 3,
    revision: 5,
    authorId: "author-yaa",
    authorName: "Yaa Asantewaa",
    approvedBy: "author-ama",
    approvedByName: "Ama Mensah",
    approvedRevision: 5,
    publishedVersion: 3,
    updatedAt: "2026-11-10T09:30:00Z",
    objectiveCodes: ["HTTP-05"],
    pinnedEnrollments: 0,
    blocks: [
      demoBlock("c1", { type: "heading", text: "Freshness is a promise" }),
      demoBlock("c2", {
        type: "text",
        text: "Cache-Control tells every proxy how long it may reuse the response. A wrong max-age is a wrong promise.",
      }),
      demoBlock("c3", { type: "video", url: "https://cdn.cohort.learn/http-cache.mp4", transcript: "Transcript: freshness, validators, and the difference between no-cache and no-store." }),
    ],
  },
];

export const demoPractice: PracticeDraft = {
  language: "javascript",
  instructions:
    "Fetch /api/items, then render one <li> per item name inside #items. Handle a failed request by showing #error.",
  starterCode: {
    javascript:
      "const list = document.querySelector('#items');\nconst error = document.querySelector('#error');\n// fetch and render\n",
  },
  solution:
    "const list = document.querySelector('#items');\nconst error = document.querySelector('#error');\nfetch('/api/items')\n  .then(r => r.ok ? r.json() : Promise.reject(r.status))\n  .then(items => { list.innerHTML = items.map(i => `<li>${i.name}</li>`).join(''); })\n  .catch(() => { error.hidden = false; });\n",
  sampleTests: [
    { id: "t1", input: "two items", expected: "<li>Ada</li><li>Kofi</li>" },
    { id: "t2", input: "server error", expected: "#error visible" },
  ],
  hiddenTests: [
    { id: "t3", input: "empty list", expected: "no <li> elements" },
    { id: "t4", input: "slow response", expected: "no flash of empty state" },
  ],
  hints: [
    "Check response.ok before parsing JSON.",
    "map() returns a string you can join.",
    "Set hidden = false on the error node; do not throw inside catch.",
  ],
  cpuSeconds: 1,
  memoryMb: 128,
  objectiveCodes: ["JS-04"],
  solutionValidated: false,
};

export const demoLab: LabDraft = {
  image: "cohort/postgres-16:latest",
  instructions:
    "Open psql, then write a query that ranks orders inside each region by total descending. Save it as /work/answer.sql.",
  setupScript: "psql -f /opt/setup/orders.sql",
  checkerScript: "psql -f /opt/check/answer.sql -v ON_ERROR_STOP=1",
  timeLimitSeconds: 2700,
  objectiveCodes: ["SQL-07"],
};

export const demoQuestions: QuestionDraft[] = [
  {
    id: "q-http-404",
    type: "single",
    stem: "A browser requests /pricing and the resource does not exist. Which status code should the server return?",
    scenario: "",
    options: [
      { id: "A", text: "200 OK", correct: false, explanation: "200 says the request succeeded; nothing was found." },
      { id: "B", text: "302 Found", correct: false, explanation: "302 is a redirect, not a missing resource." },
      { id: "C", text: "404 Not Found", correct: true, explanation: "404 is the client error for a resource the server cannot find." },
      { id: "D", text: "500 Internal Server Error", correct: false, explanation: "500 is a server fault, not a missing page." },
    ],
    answer: "C",
    explanation: "404 tells the client the resource is not there.",
    tags: ["http", "status-codes"],
    difficulty: "medium",
    objectiveCode: "HTTP-01",
    original: true,
    flagged: false,
  },
  {
    id: "q-semantic",
    type: "multi",
    stem: "Which elements describe page structure rather than appearance? Choose all that apply.",
    scenario: "",
    options: [
      { id: "A", text: "<header>", correct: true, explanation: "header is a landmark." },
      { id: "B", text: "<div>", correct: false, explanation: "div carries no meaning at all." },
      { id: "C", text: "<nav>", correct: true, explanation: "nav is a landmark for navigation." },
      { id: "D", text: "<main>", correct: true, explanation: "main is a landmark for the primary content." },
    ],
    answer: "A,C,D",
    explanation: "Landmarks describe structure; div is generic.",
    tags: ["html", "semantics"],
    difficulty: "easy",
    objectiveCode: "HTML-02",
    original: true,
    flagged: false,
  },
  {
    id: "q-having",
    type: "fill",
    stem: "Which SQL clause filters grouped rows after aggregation?",
    scenario: "",
    options: [],
    answer: "HAVING",
    explanation: "WHERE filters rows; HAVING filters groups.",
    tags: ["sql", "aggregation"],
    difficulty: "hard",
    objectiveCode: "SQL-04",
    original: true,
    flagged: true,
  },
];

export const demoCoverage: CoverageRow[] = [
  { objectiveCode: "HTML-01", lessons: 3, tasks: 2, questions: 6, labs: 1, projects: 1, otherUnits: 0, totalContent: 13, gap: false, warnings: [] },
  { objectiveCode: "HTML-02", lessons: 2, tasks: 1, questions: 4, labs: 0, projects: 1, otherUnits: 0, totalContent: 8, gap: false, warnings: ["No lab covers this objective."] },
  { objectiveCode: "HTML-03", lessons: 1, tasks: 0, questions: 2, labs: 0, projects: 0, otherUnits: 0, totalContent: 3, gap: false, warnings: ["No practice task covers this objective."] },
  { objectiveCode: "CSS-01", lessons: 2, tasks: 2, questions: 5, labs: 1, projects: 1, otherUnits: 0, totalContent: 11, gap: false, warnings: [] },
  { objectiveCode: "JS-04", lessons: 1, tasks: 3, questions: 7, labs: 1, projects: 2, otherUnits: 0, totalContent: 14, gap: false, warnings: [] },
  { objectiveCode: "JS-07", lessons: 0, tasks: 0, questions: 0, labs: 0, projects: 0, otherUnits: 0, totalContent: 0, gap: true, warnings: ["No published content."] },
  { objectiveCode: "SQL-04", lessons: 2, tasks: 1, questions: 3, labs: 1, projects: 0, otherUnits: 0, totalContent: 7, gap: false, warnings: ["No project covers this objective."] },
  { objectiveCode: "SQL-07", lessons: 1, tasks: 1, questions: 2, labs: 2, projects: 1, otherUnits: 0, totalContent: 7, gap: false, warnings: [] },
  { objectiveCode: "NET-02", lessons: 0, tasks: 1, questions: 1, labs: 0, projects: 0, otherUnits: 0, totalContent: 2, gap: false, warnings: ["No lesson covers this objective."] },
  { objectiveCode: "SEC-05", lessons: 0, tasks: 0, questions: 0, labs: 0, projects: 0, otherUnits: 0, totalContent: 0, gap: true, warnings: ["No published content."] },
];
