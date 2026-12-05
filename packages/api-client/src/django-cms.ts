/*
 * CMS (§9.1) on the Django API. The staff app edits one ContentItem shape; the backend keeps four
 * builders with their own routes and concurrency tokens:
 *   lessons, practice tasks, labs: /cms/units, /cms/practice-tasks, /cms/labs (exact `revision`)
 *   questions:                     /cms/questions (exact `version_id`)
 * so a screen id carries its builder: "lesson.<uuid>", "question.<uuid>". New content is not sent
 * until its first save, because the builders only accept complete content: the id is then
 * "new.<kind>.<unit or track uuid>" and the first save swaps it for the real one.
 *
 * Answers, solutions, hidden tests and lab scripts are write-only on the backend. Reads leave them
 * empty (`secrets_hidden`) and saves leave out any the author didn't fill in, which the backend
 * reads as "keep the saved one".
 *
 * Wire shapes follow the generated schema; fields added in the backend's CMS catalogue change
 * (catalogue, updated_at, coverage domain/description, question objective) are typed here until
 * the schema is regenerated.
 */
import type { components } from "./generated/schema";
import { ApiRequestError, type Transport } from "./transport";
import type {
  Block,
  CmsCatalogue,
  CmsTarget,
  ContentItem,
  ContentKind,
  ContentStatus,
  CoverageReport,
  CsvImportResult,
  LabDraft,
  Language,
  LessonDraft,
  PracticeDraft,
  QuestionDraft,
  QuestionType,
  SampleTest,
  SolutionCheck,
} from "./types";

type W = components["schemas"];
type Stamp = { updated_at?: string };
type LessonOut = W["LessonAuthorOutput"] & Stamp;
type PracticeOut = W["PracticeBuilderOutput"] & Stamp;
type LabOut = W["LabBuilderOutput"] & Stamp;
type UnitOut = LessonOut | PracticeOut | LabOut;
type QuestionOut = W["CMSQuestionOutput"] & Stamp & { objective?: string | null };
type CoverageOut = W["CoverageOutput"] & { domain?: string; description?: string };
type ImportOut = W["ImportOutput"];

interface CatalogueWire {
  tracks: Array<{
    id: string;
    slug: string;
    name: string;
    status: string;
    flagship_exam_code: string;
    units: Array<{ id: string; type: string; title: string; level: string; module: string; draft_id: string | null }>;
  }>;
  objectives: Array<{ id: string; exam_code: string; code: string; domain: string; description: string }>;
}

type UnitKind = "lesson" | "practice" | "lab";
const ROOT: Record<UnitKind | "question", string> = { lesson: "/cms/units", practice: "/cms/practice-tasks", lab: "/cms/labs", question: "/cms/questions" };
const KINDS: ContentKind[] = ["lesson", "practice", "lab", "question"];

/* ---------- ids ---------- */

const itemId = (kind: ContentKind, id: string) => `${kind}.${id}`;
function parseId(id: string): { kind: ContentKind; id: string; isNew: boolean } {
  const parts = decodeURIComponent(id).split(".");
  const isNew = parts[0] === "new";
  const [kind, raw] = isNew ? [parts[1], parts[2]] : [parts[0], parts[1]];
  if (!KINDS.includes(kind as ContentKind) || !raw) throw new ApiRequestError(404, "NOT_FOUND", "This content doesn't exist.");
  return { kind: kind as ContentKind, id: raw, isNew };
}

/* ---------- small mappers ---------- */

const WIRE_LANG: Record<Language, string> = { python: "python", javascript: "javascript", sql: "sql", bash: "bash", html: "html_css", cpp: "cpp" };
const VIEW_LANG: Record<string, Language> = { python: "python", javascript: "javascript", sql: "sql", bash: "bash", html_css: "html", cpp: "cpp" };

const Q_TO_WIRE: Partial<Record<QuestionType, string>> = { single: "single", multi: "multi", order: "ordering", fill: "fill", code: "code", pbq: "performance", scenario: "scenario" };
const Q_TO_VIEW: Record<string, QuestionType> = { single: "single", multi: "multi", ordering: "order", fill: "fill", code: "code", performance: "pbq", scenario: "scenario" };

const letter = (i: number) => String.fromCharCode(97 + i);
const firstLine = (s: string) => (s.split("\n")[0] ?? "").trim().slice(0, 80);

function toBlock(b: W["ContentBlock"]): Block {
  switch (b.type) {
    case "heading":
      return { type: "heading", level: 2, text: b.text ?? "" };
    case "code":
      return { type: "code", language: b.language ?? "text", code: b.text ?? "" };
    case "image":
      return { type: "image", src: b.url ?? "", alt: b.alt ?? "" };
    case "diagram":
      return { type: "diagram", svg: "", alt: b.alt ?? "" };
    case "callout":
      return { type: "callout", kind: "tip", text: b.text ?? "" };
    case "video":
      return { type: "video", src: b.url ?? "", transcript: b.transcript ?? "", minutes: 0, size_mb: 0 };
    default:
      return { type: "text", text: b.text ?? "" };
  }
}

/** Only what the backend stores: heading levels, callout kinds and inline SVG have no field there. */
function toWireBlock(b: Block): W["ContentBlock"] {
  const url = (src: string) => (src.trim() ? { url: src.trim() } : {});
  switch (b.type) {
    case "heading":
      return { type: "heading", text: b.text };
    case "code":
      return { type: "code", text: b.code, language: b.language || "text" };
    case "image":
      return { type: "image", ...url(b.src), alt: b.alt };
    case "diagram":
      return { type: "diagram", alt: b.alt, text: b.alt };
    case "callout":
      return { type: "callout", text: b.title ? `${b.title}\n${b.text}` : b.text };
    case "video":
      return { type: "video", ...url(b.src), transcript: b.transcript };
    default:
      return { type: "text", text: b.text };
  }
}

function parseTest(raw: unknown, i: number, prefix: string): SampleTest {
  try {
    const t = (typeof raw === "string" ? JSON.parse(raw) : raw) as { name?: string; stdin?: string; expected_output?: string };
    return { id: `${prefix}${i}`, name: t.name ?? "", stdin: t.stdin ?? "", expected: t.expected_output ?? "" };
  } catch {
    return { id: `${prefix}${i}`, name: "", stdin: "", expected: "" };
  }
}
const wireTest = (t: SampleTest) => JSON.stringify({ ...(t.name.trim() ? { name: t.name.trim() } : {}), stdin: t.stdin, expected_output: t.expected });

/** Workflow messages written for developers; say what an author can do instead. */
function friendly(e: unknown): never {
  if (e instanceof ApiRequestError) {
    switch (e.code) {
      case "RUNNER_PROFILE_UNAVAILABLE":
        throw new ApiRequestError(e.status, e.code, "The code runner can't check reference solutions yet, so practice tasks can't be published yet. Your draft and approval are saved.");
      case "LAB_VALIDATION_UNAVAILABLE":
        throw new ApiRequestError(e.status, e.code, "Lab images and checkers can't be validated yet, so labs can't be published yet. Your draft and approval are saved.");
      case "LESSON_CHECKS_INVALID":
        throw new ApiRequestError(e.status, e.code, "Pick the correct answer again for each check question, then save.");
      case "LESSON_REVISION_CONFLICT":
      case "QUESTION_VERSION_CONFLICT":
        throw new ApiRequestError(e.status, e.code, "Someone else changed this since you opened it. Reload the page to get their changes.");
      case "INDEPENDENT_APPROVER_REQUIRED":
        throw new ApiRequestError(e.status, e.code, "Someone who didn't edit this has to approve it.");
      case "LESSON_BAD_TRANSITION":
      case "QUESTION_BAD_TRANSITION":
        throw new ApiRequestError(e.status, e.code, "That step isn't available from this status. Reload the page.");
      case "PRACTICE_TEST_INVALID":
        throw new ApiRequestError(e.status, e.code, "Each test needs an expected output.");
    }
  }
  throw e;
}

/* ---------- adapter ---------- */

export function createCmsAdapter(t: Transport, all: <T>(path: string, max?: number) => Promise<T[]>) {
  let catalogueP: Promise<CatalogueWire> | null = null;
  const catalogue = (fresh = false) => {
    if (fresh) catalogueP = null;
    return (catalogueP ??= t<CatalogueWire>("GET", "/cms/catalogue").catch((e) => {
      catalogueP = null;
      throw e;
    }));
  };
  /** Last raw record per screen id: saves and moves need its revision or version_id. */
  const raw = new Map<string, UnitOut | QuestionOut>();
  /** Titles typed in the "new" dialog, until the first save. */
  const newTitles = new Map<string, string>();

  const unitPlace = (c: CatalogueWire, unitId: string) => {
    for (const tr of c.tracks) {
      const u = tr.units.find((x) => x.id === unitId);
      if (u) return { track: tr, unit: u };
    }
    return null;
  };

  /** "SY0-701 1.2". Saving also accepts a bare "1.2" for the track's own exam. */
  function objectiveTags(c: CatalogueWire, ids: string[]) {
    return ids.map((id) => {
      const o = c.objectives.find((x) => x.id === id);
      return o ? `${o.exam_code} ${o.code}` : id;
    });
  }
  function objectiveIds(c: CatalogueWire, tags: string[], examCode: string) {
    return tags.map((tag) => {
      const [a, b] = tag.trim().split(/\s+/);
      const [exam, code] = b ? [a!, b] : [examCode, a!];
      const o = c.objectives.find((x) => x.exam_code.toLowerCase() === exam.toLowerCase() && x.code === code);
      if (!o) throw new ApiRequestError(400, "OBJECTIVE_NOT_FOUND", `There's no objective "${tag.trim()}"${b ? "" : ` for ${examCode || "this track's exam"}`}. Write it as a code like 1.2, or with its exam like CCST 1.2.`, { field: "objective_tags" });
      return o.id;
    });
  }

  function unitItem(kind: UnitKind, d: UnitOut, c: CatalogueWire): ContentItem {
    const place = unitPlace(c, d.unit_id);
    let body: ContentItem["body"];
    if (kind === "lesson") {
      const l = d as LessonOut;
      body = {
        kind: "lesson",
        blocks: l.blocks.map(toBlock),
        check_questions: l.check_questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options.map((text, i) => ({ id: letter(i), text })), answer: "" })),
      } satisfies LessonDraft;
    } else if (kind === "practice") {
      const p = d as PracticeOut;
      const starter = Object.fromEntries(Object.entries(p.starter_code ?? {}).flatMap(([k, v]) => (VIEW_LANG[k] ? [[VIEW_LANG[k], String(v ?? "")]] : []))) as PracticeDraft["starter"];
      const main = VIEW_LANG[p.language] ?? "python";
      body = {
        kind: "practice",
        instructions: p.instructions,
        languages: [main, ...(Object.keys(starter) as Language[]).filter((l) => l !== main)],
        starter,
        solution: "",
        sample_tests: (p.sample_tests ?? []).map((x, i) => parseTest(x, i, "s")),
        hidden_tests: [],
        cpu_seconds: p.cpu_seconds,
        memory_mb: p.memory_mb,
        hints: (p.hints ?? []).map(String),
      } satisfies PracticeDraft;
    } else {
      const l = d as LabOut;
      body = { kind: "lab", image: l.image, setup_script: "", checker_script: "", time_limit_minutes: Math.round(l.time_limit_seconds / 60), instructions: l.instructions } satisfies LabDraft;
    }
    return {
      id: itemId(kind, d.id),
      kind,
      title: d.title,
      track_slug: place?.track.slug ?? "",
      module_title: place?.unit.module ?? "",
      status: d.status as ContentStatus,
      version: d.revision,
      author: "—",
      reviewer: null,
      updated_at: d.updated_at ?? d.approved_at ?? new Date(0).toISOString(),
      objective_tags: objectiveTags(c, d.objective_ids),
      body,
      secrets_hidden: true,
    };
  }

  function questionStatus(q: QuestionOut): ContentStatus {
    if (q.status === "draft") return "draft";
    if (q.status === "in_review") return q.approved_version_id && q.approved_version_id === q.version_id ? "approved" : "in_review";
    return "published";
  }

  function questionItem(q: QuestionOut, c: CatalogueWire): ContentItem {
    const track = c.tracks.find((x) => x.id === q.track);
    const objective = c.objectives.find((o) => o.id === q.objective);
    const options = (q.options as Array<{ id?: unknown; text?: unknown; explanation?: unknown }>).map((o, i) => ({
      id: String(o.id ?? letter(i)),
      text: String(o.text ?? ""),
      correct: false,
      explanation: String(o.explanation ?? ""),
    }));
    const rule = (q.scoring_rule ?? {}) as { mode?: string };
    return {
      id: itemId("question", q.id),
      kind: "question",
      title: firstLine(q.stem) || "Untitled question",
      track_slug: track?.slug ?? "",
      module_title: q.domain,
      status: questionStatus(q),
      version: q.version ?? 1,
      author: "—",
      reviewer: null,
      updated_at: q.updated_at ?? q.created_at,
      objective_tags: objective ? [`${objective.exam_code} ${objective.code}`] : [],
      body: {
        kind: "question",
        type: Q_TO_VIEW[q.type] ?? "single",
        exam_code: q.exam_code,
        domain: q.domain,
        objective: objective?.code ?? "",
        difficulty: Math.min(5, Math.max(1, q.difficulty)) as QuestionDraft["difficulty"],
        stem: q.stem,
        options,
        scoring: rule.mode === "partial" ? "partial" : "all_or_nothing",
        fill_answer: "",
        fill_is_regex: false,
        original_confirmed: q.original_confirmed,
      },
      secrets_hidden: true,
    };
  }

  /* ----- write bodies ----- */

  /** `blocks`: practice tasks and labs have no block editor here, so keep what's saved. */
  function unitBody(kind: UnitKind, unitId: string, b: Pick<ContentItem, "title" | "objective_tags" | "body">, c: CatalogueWire, blocks: W["ContentBlock"][] = []) {
    const exam = unitPlace(c, unitId)?.track.flagship_exam_code ?? "";
    const base = {
      unit_id: unitId,
      title: b.title.trim(),
      objective_ids: objectiveIds(c, b.objective_tags, exam),
    };
    if (kind === "lesson") {
      const l = b.body as LessonDraft;
      return {
        ...base,
        blocks: l.blocks.map(toWireBlock),
        check_questions: l.check_questions.map((q) => {
          const answer = q.options.find((o) => o.id === q.answer)?.text;
          return { id: q.id, prompt: q.prompt, options: q.options.map((o) => o.text), ...(answer !== undefined ? { correct_answer: [answer] } : {}) };
        }),
      };
    }
    if (kind === "practice") {
      const p = b.body as PracticeDraft;
      const langs = p.languages.length ? p.languages : (["python"] as Language[]);
      return {
        ...base,
        blocks,
        instructions: p.instructions,
        language: WIRE_LANG[langs[0]!],
        starter_code: Object.fromEntries(langs.map((l) => [WIRE_LANG[l], p.starter[l] ?? ""])),
        sample_tests: p.sample_tests.map(wireTest),
        hints: p.hints.map((h) => h.trim()).filter(Boolean),
        cpu_seconds: p.cpu_seconds,
        memory_mb: p.memory_mb,
        ...(p.solution.trim() ? { solution: p.solution } : {}),
        ...(p.hidden_tests.length ? { hidden_tests: p.hidden_tests.map(wireTest) } : {}),
      };
    }
    const l = b.body as LabDraft;
    return {
      ...base,
      blocks,
      instructions: l.instructions,
      image: l.image.trim(),
      time_limit_seconds: Math.round(l.time_limit_minutes * 60),
      ...(l.setup_script.trim() ? { setup_script: l.setup_script } : {}),
      ...(l.checker_script.trim() ? { checker_script: l.checker_script } : {}),
    };
  }

  /** answer_key from the editor, or undefined when the author left it as loaded (keep the saved key). */
  function answerKey(q: QuestionDraft): Record<string, unknown> | undefined {
    const correct = q.options.filter((o) => o.correct).map((o) => o.id);
    switch (q.type) {
      case "single":
        return correct.length ? { correct: correct[0] } : undefined;
      case "multi":
        return correct.length ? { correct } : undefined;
      case "order":
        return { order: q.options.map((o) => o.id) };
      case "fill": {
        const a = (q.fill_answer ?? "").trim();
        return a ? (q.fill_is_regex ? { regex: a } : { accepted: [a] }) : undefined;
      }
      default:
        return undefined;
    }
  }
  const wireOptions = (q: QuestionDraft) =>
    q.type === "fill" ? [] : q.options.map((o) => ({ id: o.id, text: o.text, ...(o.explanation.trim() ? { explanation: o.explanation.trim() } : {}) }));

  /* ----- reads ----- */

  async function getRecord(kind: ContentKind, id: string) {
    const rec = await t<UnitOut | QuestionOut>("GET", `${ROOT[kind]}/${id}`);
    raw.set(itemId(kind, id), rec);
    return rec;
  }
  const toItem = async (kind: ContentKind, rec: UnitOut | QuestionOut) =>
    kind === "question" ? questionItem(rec as QuestionOut, await catalogue()) : unitItem(kind, rec as UnitOut, await catalogue());

  function blankItem(kind: ContentKind, targetId: string, c: CatalogueWire, title: string): ContentItem {
    const place = kind === "question" ? null : unitPlace(c, targetId);
    const track = kind === "question" ? c.tracks.find((x) => x.id === targetId) : place?.track;
    if (!track) throw new ApiRequestError(404, "NOT_FOUND", "That unit or track isn't available to you.");
    const bodies: Record<ContentKind, ContentItem["body"]> = {
      lesson: { kind: "lesson", blocks: [{ type: "text", text: "" }], check_questions: [{ id: "q1", prompt: "", options: [{ id: "a", text: "" }, { id: "b", text: "" }], answer: "a" }] },
      practice: { kind: "practice", instructions: "", languages: ["python"], starter: { python: "" }, solution: "", sample_tests: [{ id: "s0", name: "", stdin: "", expected: "" }], hidden_tests: [], cpu_seconds: 2, memory_mb: 256, hints: [] },
      lab: { kind: "lab", image: "", setup_script: "", checker_script: "", time_limit_minutes: 60, instructions: "" },
      question: {
        kind: "question",
        type: "single",
        exam_code: track.flagship_exam_code,
        domain: "",
        objective: "",
        difficulty: 2,
        stem: title,
        options: [0, 1, 2, 3].map((i) => ({ id: letter(i), text: "", correct: false, explanation: "" })),
        scoring: "all_or_nothing",
        fill_answer: "",
        fill_is_regex: false,
        original_confirmed: false,
      },
    };
    return {
      id: `new.${kind}.${targetId}`,
      kind,
      title: title || place?.unit.title || "",
      track_slug: track.slug,
      module_title: place?.unit.module ?? "",
      status: "draft",
      version: 0,
      author: "—",
      reviewer: null,
      updated_at: new Date().toISOString(),
      objective_tags: [],
      body: bodies[kind],
      unsaved: true,
    };
  }

  /* ----- the CohortApi functions ----- */

  return {
    cmsCatalogue: async (): Promise<CmsCatalogue> => {
      const c = await catalogue(true);
      const exams = new Set<string>();
      c.tracks.forEach((tr) => tr.flagship_exam_code && exams.add(tr.flagship_exam_code));
      c.objectives.forEach((o) => exams.add(o.exam_code));
      return {
        tracks: c.tracks.map((tr) => ({
          id: tr.id,
          slug: tr.slug,
          name: tr.name,
          exam_code: tr.flagship_exam_code,
          units: tr.units
            .filter((u): u is typeof u & { type: UnitKind } => u.type === "lesson" || u.type === "practice" || u.type === "lab")
            .map((u) => ({ id: u.id, kind: u.type, title: u.title, level: u.level, module: u.module, draft_id: u.draft_id ? itemId(u.type, u.draft_id) : null })),
        })),
        exam_codes: [...exams].sort(),
      };
    },

    cmsList: async (kind?: ContentKind): Promise<ContentItem[]> => {
      const c = await catalogue(true);
      const kinds = kind ? [kind] : KINDS;
      const lists = await Promise.all(
        kinds.map(async (k) => {
          const recs = await all<UnitOut | QuestionOut>(ROOT[k], 5);
          return recs.map((r) => {
            raw.set(itemId(k, r.id), r);
            return k === "question" ? questionItem(r as QuestionOut, c) : unitItem(k, r as UnitOut, c);
          });
        }),
      );
      return lists.flat().sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },

    cmsGet: async (id: string): Promise<ContentItem> => {
      const p = parseId(id);
      if (p.isNew) return blankItem(p.kind, p.id, await catalogue(), newTitles.get(id) ?? "");
      return toItem(p.kind, await getRecord(p.kind, p.id));
    },

    cmsCreate: async (kind: ContentKind, title: string, target?: CmsTarget): Promise<ContentItem> => {
      const targetId = kind === "question" ? target?.track_id : target?.unit_id;
      if (!targetId) throw new ApiRequestError(400, "FIELD_REQUIRED", kind === "question" ? "Pick a track." : "Pick a unit.", { field: "target" });
      if (kind === "question" && title.trim() === "") throw new ApiRequestError(400, "FIELD_REQUIRED", "Write the question.", { field: "title" });
      const c = await catalogue(true);
      if (kind !== "question") {
        const existing = unitPlace(c, targetId)?.unit.draft_id;
        if (existing) return toItem(kind, await getRecord(kind, existing));
      }
      const item = blankItem(kind, targetId, c, title.trim());
      newTitles.set(item.id, item.title);
      return item;
    },

    cmsSave: async (id: string, b: Pick<ContentItem, "title" | "objective_tags" | "body">): Promise<ContentItem> => {
      const p = parseId(id);
      const c = await catalogue();
      try {
        if (p.kind === "question") {
          const q = b.body as QuestionDraft;
          const key = answerKey(q);
          if (p.isNew) {
            const wireType = Q_TO_WIRE[q.type];
            if (!wireType) throw new ApiRequestError(400, "QUESTION_TYPE_UNSUPPORTED", "The question bank doesn't support matching questions yet. Pick another type.", { field: "type" });
            const objective = q.objective.trim() ? objectiveIds(c, [`${q.exam_code} ${q.objective.trim()}`], q.exam_code)[0] : null;
            const rec = await t<QuestionOut>("POST", ROOT.question, {
              body: {
                track: p.id,
                type: wireType,
                stem: q.stem,
                options: wireOptions(q),
                ...(key ? { answer_key: key } : {}),
                difficulty: q.difficulty,
                exam_code: q.exam_code.trim(),
                domain: q.domain.trim(),
                objective,
                scoring_rule: q.type === "multi" && q.scoring === "partial" ? { mode: "partial" } : {},
                original_confirmed: q.original_confirmed,
              },
            });
            newTitles.delete(id);
            raw.set(itemId("question", rec.id), rec);
            return questionItem(rec, c);
          }
          const cur = (raw.get(id) as QuestionOut | undefined) ?? ((await getRecord("question", p.id)) as QuestionOut);
          const rec = await t<QuestionOut>("PUT", `${ROOT.question}/${p.id}`, {
            body: { version_id: cur.version_id, stem: q.stem, options: wireOptions(q), ...(key ? { answer_key: key } : {}), difficulty: q.difficulty, original_confirmed: q.original_confirmed },
          });
          raw.set(id, rec);
          return questionItem(rec, c);
        }
        const kind = p.kind as UnitKind;
        if (p.isNew) {
          const rec = await t<UnitOut>("POST", ROOT[kind], { body: unitBody(kind, p.id, b, c) });
          newTitles.delete(id);
          raw.set(itemId(kind, rec.id), rec);
          void catalogue(true).catch(() => undefined);
          return unitItem(kind, rec, c);
        }
        const cur = (raw.get(id) as UnitOut | undefined) ?? ((await getRecord(kind, p.id)) as UnitOut);
        const rec = await t<UnitOut>("PUT", `${ROOT[kind]}/${p.id}`, { body: { ...unitBody(kind, cur.unit_id, b, c, cur.blocks), revision: cur.revision } });
        raw.set(id, rec);
        return unitItem(kind, rec, c);
      } catch (e) {
        return friendly(e);
      }
    },

    cmsTransition: async (id: string, to: "in_review" | "approved" | "published" | "draft"): Promise<ContentItem> => {
      const p = parseId(id);
      if (p.isNew) throw new ApiRequestError(409, "NOT_SAVED", "Save this draft first.");
      const action = { in_review: "review", approved: "approve", published: "publish", draft: null }[to];
      try {
        if (p.kind === "question") {
          const cur = (await getRecord("question", p.id)) as QuestionOut;
          if (!action) {
            // The CMS routes have no "send back"; the question bank's own workflow route does.
            await t("POST", `/question-bank/questions/${p.id}/transition`, { body: { to: "draft", reason: "Sent back from review in the CMS" } });
            return toItem("question", await getRecord("question", p.id));
          }
          const rec = await t<QuestionOut>("POST", `${ROOT.question}/${p.id}/${action}`, { body: { version_id: cur.version_id } });
          raw.set(id, rec);
          return toItem("question", rec);
        }
        const kind = p.kind as UnitKind;
        const cur = (await getRecord(kind, p.id)) as UnitOut;
        if (!action) {
          // Any edit returns a draft to "draft" and clears its approval; save it unchanged.
          const c = await catalogue();
          const item = unitItem(kind, cur, c);
          const rec = await t<UnitOut>("PUT", `${ROOT[kind]}/${p.id}`, { body: { ...unitBody(kind, cur.unit_id, item, c, cur.blocks), revision: cur.revision } });
          raw.set(id, rec);
          return unitItem(kind, rec, c);
        }
        const rec = await t<UnitOut>("POST", `${ROOT[kind]}/${p.id}/${action}`, { body: { revision: cur.revision } });
        raw.set(id, rec);
        return toItem(kind, rec);
      } catch (e) {
        return friendly(e);
      }
    },

    cmsRunSolution: async (id: string): Promise<SolutionCheck> => {
      const p = parseId(id);
      if (p.kind !== "practice") throw new ApiRequestError(400, "NOT_A_TASK", "Only practice tasks have solutions.");
      if (p.isNew) throw new ApiRequestError(409, "NOT_SAVED", "Save this draft first.");
      try {
        const cur = (await getRecord("practice", p.id)) as UnitOut;
        await t("POST", `${ROOT.practice}/${p.id}/validate-solution`, { body: { revision: cur.revision } });
        return { passed: true, tests: [] };
      } catch (e) {
        return friendly(e);
      }
    },

    cmsCoverage: async (examCode: string): Promise<CoverageReport> => {
      const c = await catalogue();
      const track = c.tracks.find((x) => x.flagship_exam_code === examCode) ?? c.tracks[0];
      if (!track) throw new ApiRequestError(403, "PERMISSION_DENIED", "You aren't an author on any track yet.");
      const rows = await all<CoverageOut>(`/cms/coverage/${encodeURIComponent(examCode)}?track_id=${track.id}`, 5);
      return {
        exam_code: examCode,
        rows: rows.map((r) => {
          const o = c.objectives.find((x) => x.exam_code === examCode && x.code === r.objective_code);
          return { objective: r.objective_code, domain: r.domain ?? o?.domain ?? "", description: r.description ?? o?.description ?? "", lessons: r.lessons, tasks: r.tasks, questions: r.questions };
        }),
      };
    },

    cmsImportCsv: async (csv: string, trackId?: string): Promise<CsvImportResult> => {
      const track = trackId ?? (await catalogue()).tracks[0]?.id;
      if (!track) throw new ApiRequestError(400, "FIELD_REQUIRED", "Pick a track.", { field: "track_id" });
      const form = new FormData();
      form.append("track_id", track);
      form.append("csv_file", new Blob([csv], { type: "text/csv" }), "questions.csv");
      const toResult = (r: ImportOut): CsvImportResult => ({
        imported: r.imported,
        errors: r.errors.map((x) => ({ row: x.row, message: x.field && x.field !== "csv_file" ? `${x.field}: ${x.message}` : x.message })),
      });
      try {
        return toResult(await t<ImportOut>("POST", "/cms/questions/import", { form }));
      } catch (e) {
        // Row errors come back as 400 with the normal import result as the body.
        const body = e instanceof ApiRequestError ? (e.details?.body as ImportOut | undefined) : undefined;
        if (body && Array.isArray(body.errors)) return toResult(body);
        throw e;
      }
    },
  };
}
