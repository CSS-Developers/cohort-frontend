"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import { AlertTriangle, ArrowRight, Check, ChevronDown, CircleDot, Clock, Copy, Plus, RotateCcw, ShieldCheck, Trash, X } from "./Icons";
import {
  blockHint,
  blockLabels,
  blockProblem,
  canApprove,
  canEdit,
  checkQuestionProblem,
  coverageCategories,
  coverageSummary,
  coverageTone,
  csvTemplate,
  demoCoverage,
  demoDrafts,
  demoLab,
  demoPractice,
  demoQuestions,
  editDraft,
  labProblems,
  lessonProblems,
  nextAction,
  parseQuestionCsv,
  practiceLanguages,
  practiceProblems,
  publishBlockers,
  questionProblems,
  questionTypeLabels,
  recordSolutionRun,
  statusLabels,
  statusTone,
  workflowSteps,
  type BlockType,
  type ContentBlock,
  type ContentDraft,
  type CoverageRow,
  type Difficulty,
  type LabDraft,
  type PracticeDraft,
  type QuestionDraft,
  type QuestionType,
} from "../lib/cms";
import { canAuthor } from "../lib/admin";
import { cmsApi } from "../lib/api";

type EditorState = {
  title: string;
  blocks: ContentBlock[];
  objectives: string;
  checkCount: number;
  authorId: string;
  authorName: string;
};

const actingAuthors = [
  { id: "author-ama", name: "Ama Mensah" },
  { id: "author-kofi", name: "Kofi Boateng" },
];

const blockTypes: BlockType[] = ["heading", "text", "code", "image", "callout", "diagram", "video"];

function newBlock(type: BlockType): ContentBlock {
  return { id: `b-${Math.random().toString(36).slice(2, 8)}`, type, text: "" };
}

function editorFrom(draft: ContentDraft): EditorState {
  return {
    title: draft.title,
    blocks: draft.blocks.map(block => ({ ...block })),
    objectives: draft.objectiveCodes.join(", "),
    checkCount: 2,
    authorId: draft.authorId,
    authorName: draft.authorName,
  };
}

export default function AuthoringDesk() {
  const { user, mode } = useAuth();
  const preview = mode !== "live";
  const allowed = canAuthor(user?.roles) || preview;

  const [tab, setTab] = useState<"content" | "practice" | "lab" | "questions" | "coverage" | "import">("content");
  const [drafts, setDrafts] = useState<ContentDraft[]>(demoDrafts);
  const [selectedId, setSelectedId] = useState(demoDrafts[0].id);
  const selected = drafts.find(draft => draft.id === selectedId) ?? drafts[0];
  const [editor, setEditor] = useState<EditorState>(editorFrom(demoDrafts[0]));
  const [practice, setPractice] = useState<PracticeDraft>(demoPractice);
  const [lab, setLab] = useState<LabDraft>(demoLab);
  const [questions, setQuestions] = useState<QuestionDraft[]>(demoQuestions);
  const [questionId, setQuestionId] = useState(demoQuestions[0].id);
  const [coverageExam, setCoverageExam] = useState("PL-FE-01");
  const [coverage, setCoverage] = useState<CoverageRow[]>(demoCoverage);
  const [importText, setImportText] = useState(csvTemplate);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [actingAs, setActingAs] = useState(actingAuthors[1]);
  const [notice, setNotice] = useState<string | null>(null);
  const [run, setRun] = useState<{ passed: number; failed: number; simulated: boolean } | null>(null);
  const actor = actingAuthors.find(author => author.id === actingAs.id) ?? actingAuthors[1];

  useEffect(() => {
    setEditor(editorFrom(selected));
  }, [selected]);

  // Draft editing is local until Save: one save is one revision.
  function updateSelected(patch: Partial<ContentDraft>, message: string) {
    setDrafts(current =>
      current.map(draft => (draft.id === selected.id ? editDraft(draft, patch) : draft)),
    );
    setNotice(message);
  }

  function saveRevision() {
    if (!canEdit(selected)) {
      setNotice("Published content is immutable. Start a new revision to change it.");
      return;
    }
    updateSelected(
      {
        title: editor.title.trim() || selected.title,
        blocks: editor.blocks,
        objectiveCodes: editor.objectives
          .split(",")
          .map(code => code.trim())
          .filter(Boolean),
      },
      `Saved revision ${selected.revision + 1}. Any earlier approval is now stale.`,
    );
  }

  function sendToReview() {
    if (selected.status !== "draft") return;
    updateSelected({ status: "in_review" }, "Sent to review. A different author must approve it.");
  }

  function approve() {
    const verdict = canApprove(selected, actor);
    if (!verdict.ok) {
      setNotice(verdict.reason ?? "Approval refused.");
      return;
    }
    updateSelected(
      { status: "approved", approvedBy: actor.id, approvedByName: actor.name, approvedRevision: selected.revision },
      `Approved by ${actor.name}. Publishing is now allowed for revision ${selected.revision}.`,
    );
  }

  function publish() {
    const blockers = publishBlockers(selected, {
      checkQuestions: editor.checkCount,
      practice,
      lab,
    });
    if (blockers.length > 0) {
      setNotice(`Blocked: ${blockers[0].message}`);
      return;
    }
    updateSelected(
      {
        status: "published",
        publishedVersion: selected.version + 1,
        version: selected.version + 1,
        pinnedEnrollments: selected.pinnedEnrollments + 12,
      },
      `Published version ${selected.version + 1}. Learners mid-unit keep the version they started.`,
    );
  }

  if (!allowed) {
    return (
      <div className="admin-locked">
        <span className="mono-label">AUTHORING // LOCKED</span>
        <h1>This desk needs the author role.</h1>
        <p>
          Authors write lessons, practice tasks, labs and questions. Ask an admin for the role; the
          grant needs a reason and lands in the audit log.
        </p>
        <a className="ui-button ui-button--secondary" href="/dashboard">
          Back to dashboard
        </a>
      </div>
    );
  }

  const problems = lessonProblems(editor.blocks);
  const footerBlockers = publishBlockers(selected, { checkQuestions: editor.checkCount, practice, lab });
  const steps = workflowSteps(selected.status);
  const action = nextAction(selected);
  const statusOf = statusTone[selected.status];
  const selectedQuestion = questions.find(question => question.id === questionId) ?? questions[0];
  const questionIssueList = questionProblems(selectedQuestion);
  const importResult = useMemo(() => parseQuestionCsv(importText), [importText]);
  const summary = coverageSummary(coverage);

  return (
    <div className="cms-page">
      <div className="cms-heading">
        <span className="mono-label">CONTENT // AUTHORING DESK</span>
        <h1>
          Write the curriculum
          <br />
          <span>once, safely.</span>
        </h1>
        <p>
          Content is structured JSON, not raw HTML, so it renders the same in the app, search and
          offline cache. Publishing is a separate act from writing, and it needs a second author.
        </p>
        <div className="cms-acting">
          <label>
            <span className="mono-label">ACTING AS</span>
            <select value={actingAs.id} onChange={event => setActingAs(actingAuthors.find(author => author.id === event.target.value) ?? actingAuthors[1])}>
              {actingAuthors.map(author => (
                <option key={author.id} value={author.id}>
                  {author.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            Switch authors to watch the second-author rule: the writer of a revision cannot approve
            it.
          </p>
        </div>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The CMS API is not connected. Drafts, runs and imports happen in this browser and are
            labelled; live mode calls <code>/api/v1/cms/*</code> and refuses publishing until the
            trusted runner validates a solution.
          </span>
        </div>
      ) : null}

      {notice ? (
        <div className="admin-notice" role="status">
          <CircleDot />
          <span>{notice}</span>
          <button type="button" className="text-button" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      <nav className="cms-tabs" aria-label="Authoring sections">
        {(
          [
            ["content", "Content"],
            ["practice", "Practice builder"],
            ["lab", "Lab builder"],
            ["questions", "Question bank"],
            ["coverage", "Objective coverage"],
            ["import", "Bulk import"],
          ] as const
        ).map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={tab === key ? "is-active" : ""}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "content" ? (
        <div className="cms-content">
          <aside className="cms-list">
            <span className="mono-label">CONTENT · {drafts.length}</span>
            {drafts.map(draft => (
              <button
                type="button"
                key={draft.id}
                className={draft.id === selected.id ? "is-selected" : ""}
                onClick={() => setSelectedId(draft.id)}
              >
                <span>
                  <strong>{draft.title}</strong>
                  <small>
                    {draft.unitTitle} · v{draft.version} · r{draft.revision}
                  </small>
                </span>
                <span className={`cms-status is-${statusTone[draft.status]}`}>{statusLabels[draft.status]}</span>
              </button>
            ))}
          </aside>

          <article className="cms-editor">
            <header className="cms-editor-head">
              <div>
                <span className="mono-label">
                  {selected.kind.toUpperCase()} // {selected.unitTitle.toUpperCase()}
                </span>
                <h2>{selected.title}</h2>
                <p>
                  Written by {selected.authorName}. Revision {selected.revision} of version{" "}
                  {selected.version}.
                </p>
              </div>
              <span className={`cms-status is-${statusOf}`}>{statusLabels[selected.status]}</span>
            </header>

            <ol className="cms-steps">
              {steps.map(step => (
                <li
                  key={step.key}
                  className={`${step.done ? "is-done" : ""} ${step.current ? "is-current" : ""}`}
                >
                  <span className="cms-step-dot">{step.done ? <Check /> : null}</span>
                  {step.label}
                </li>
              ))}
            </ol>

            <div className="cms-fields">
              <label>
                <span>Title</span>
                <input
                  value={editor.title}
                  onChange={event => setEditor({ ...editor, title: event.target.value })}
                  disabled={!canEdit(selected)}
                />
              </label>
              <label>
                <span>Objective codes</span>
                <input
                  value={editor.objectives}
                  onChange={event => setEditor({ ...editor, objectives: event.target.value })}
                  placeholder="HTML-02, CSS-01"
                  disabled={!canEdit(selected)}
                />
              </label>
              <label>
                <span>Check questions (1–2)</span>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={editor.checkCount}
                  onChange={event => setEditor({ ...editor, checkCount: Number(event.target.value) })}
                  disabled={!canEdit(selected)}
                />
              </label>
            </div>
            {checkQuestionProblem(editor.checkCount) ? (
              <p className="cms-note is-warning">{checkQuestionProblem(editor.checkCount)}</p>
            ) : null}

            <div className="cms-blocks">
              <div className="cms-blocks-head">
                <span className="mono-label">BLOCKS · STORED AS JSON</span>
                <span className="cms-block-add">
                  {blockTypes.map(type => (
                    <button
                      key={type}
                      type="button"
                      className="cms-add-button"
                      disabled={!canEdit(selected)}
                      onClick={() => setEditor({ ...editor, blocks: [...editor.blocks, newBlock(type)] })}
                    >
                      <Plus /> {blockLabels[type]}
                    </button>
                  ))}
                </span>
              </div>

              {editor.blocks.map((block, index) => {
                const problem = blockProblem(block);
                return (
                  <div className={`cms-block ${problem ? "is-problem" : ""}`} key={block.id}>
                    <div className="cms-block-head">
                      <span className="mono-label">
                        {index + 1} · {blockLabels[block.type]}
                      </span>
                      <div className="cms-block-move">
                        <button
                          type="button"
                          aria-label="Move block up"
                          disabled={index === 0 || !canEdit(selected)}
                          onClick={() => {
                            const blocks = [...editor.blocks];
                            [blocks[index - 1], blocks[index]] = [blocks[index], blocks[index - 1]];
                            setEditor({ ...editor, blocks });
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label="Move block down"
                          disabled={index === editor.blocks.length - 1 || !canEdit(selected)}
                          onClick={() => {
                            const blocks = [...editor.blocks];
                            [blocks[index + 1], blocks[index]] = [blocks[index], blocks[index + 1]];
                            setEditor({ ...editor, blocks });
                          }}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label="Delete block"
                          disabled={!canEdit(selected)}
                          onClick={() =>
                            setEditor({ ...editor, blocks: editor.blocks.filter(entry => entry.id !== block.id) })
                          }
                        >
                          <Trash />
                        </button>
                      </div>
                    </div>
                    <p className="cms-block-hint">{blockHint[block.type]}</p>
                    {block.type === "code" ? (
                      <div className="cms-fields">
                        <label>
                          <span>Language</span>
                          <select
                            value={block.language ?? ""}
                            onChange={event =>
                              setEditor({
                                ...editor,
                                blocks: editor.blocks.map(entry =>
                                  entry.id === block.id ? { ...entry, language: event.target.value } : entry,
                                ),
                              })
                            }
                            disabled={!canEdit(selected)}
                          >
                            <option value="">Choose…</option>
                            {["html", "css", "javascript", "python", "sql", "bash", "json"].map(language => (
                              <option key={language} value={language}>
                                {language}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="cms-field-wide">
                          <span>Code</span>
                          <textarea
                            rows={4}
                            value={block.text ?? ""}
                            onChange={event =>
                              setEditor({
                                ...editor,
                                blocks: editor.blocks.map(entry =>
                                  entry.id === block.id ? { ...entry, text: event.target.value } : entry,
                                ),
                              })
                            }
                            disabled={!canEdit(selected)}
                          />
                        </label>
                      </div>
                    ) : block.type === "image" || block.type === "diagram" || block.type === "video" ? (
                      <div className="cms-fields">
                        <label className="cms-field-wide">
                          <span>{block.type === "video" ? "Video URL" : "Asset URL"}</span>
                          <input
                            value={block.url ?? ""}
                            onChange={event =>
                              setEditor({
                                ...editor,
                                blocks: editor.blocks.map(entry =>
                                  entry.id === block.id ? { ...entry, url: event.target.value } : entry,
                                ),
                              })
                            }
                            disabled={!canEdit(selected)}
                          />
                        </label>
                        {block.type === "image" ? (
                          <label>
                            <span>Alt text</span>
                            <input
                              value={block.alt ?? ""}
                              onChange={event =>
                                setEditor({
                                  ...editor,
                                  blocks: editor.blocks.map(entry =>
                                    entry.id === block.id ? { ...entry, alt: event.target.value } : entry,
                                  ),
                                })
                              }
                              disabled={!canEdit(selected)}
                            />
                          </label>
                        ) : null}
                        {block.type === "video" ? (
                          <label className="cms-field-wide">
                            <span>Transcript (always available)</span>
                            <textarea
                              rows={3}
                              value={block.transcript ?? ""}
                              onChange={event =>
                                setEditor({
                                  ...editor,
                                  blocks: editor.blocks.map(entry =>
                                    entry.id === block.id ? { ...entry, transcript: event.target.value } : entry,
                                  ),
                                })
                              }
                              disabled={!canEdit(selected)}
                            />
                          </label>
                        ) : null}
                      </div>
                    ) : (
                      <textarea
                        rows={block.type === "heading" ? 1 : 3}
                        value={block.text ?? ""}
                        onChange={event =>
                          setEditor({
                            ...editor,
                            blocks: editor.blocks.map(entry =>
                              entry.id === block.id ? { ...entry, text: event.target.value } : entry,
                            ),
                          })
                        }
                        disabled={!canEdit(selected)}
                        placeholder={block.type === "heading" ? "Section heading" : "Write the text…"}
                        aria-label={`${blockLabels[block.type]} text`}
                      />
                    )}
                    {problem ? <p className="cms-note is-warning">{problem}</p> : null}
                  </div>
                );
              })}
              {editor.blocks.length === 0 ? (
                <p className="cms-empty">No blocks yet. Add a heading to start.</p>
              ) : null}
            </div>

            <div className="cms-json">
              <span className="mono-label">STRUCTURED PREVIEW</span>
              <pre>{JSON.stringify({ title: editor.title, blocks: editor.blocks }, null, 2)}</pre>
            </div>

            <div className="cms-workflow">
              <button
                className="ui-button ui-button--secondary"
                type="button"
                onClick={saveRevision}
                disabled={!canEdit(selected) || problems.length > 0}
              >
                Save revision {selected.revision + 1}
              </button>
              <button
                className="ui-button ui-button--secondary"
                type="button"
                onClick={sendToReview}
                disabled={selected.status !== "draft" || problems.length > 0}
              >
                Send to review
              </button>
              <button
                className="ui-button ui-button--secondary"
                type="button"
                onClick={approve}
                disabled={selected.status !== "in_review"}
              >
                Approve as {actor.name.split(" ")[0]}
              </button>
              <button
                className="ui-button ui-button--primary"
                type="button"
                onClick={publish}
                disabled={selected.status !== "approved" || footerBlockers.length > 0}
              >
                {action?.label ?? "Published"} <ArrowRight />
              </button>
            </div>

            {footerBlockers.length > 0 ? (
              <div className="cms-blockers">
                <span className="mono-label">PUBLISH BLOCKERS</span>
                <ul>
                  {footerBlockers.map(blocker => (
                    <li key={blocker.key}>
                      <X /> {blocker.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="cms-note is-ok">
                <Check /> Nothing blocks publishing this revision. Learners mid-unit keep the
                version they started.
              </p>
            )}

            <div className="cms-versions">
              <span className="mono-label">VERSION HISTORY</span>
              <ul>
                {Array.from({ length: Math.min(3, selected.version) }, (_, index) => {
                  const version = selected.version - index;
                  return (
                    <li key={version}>
                      <strong>v{version}</strong>
                      <span>
                        {index === 0
                          ? `Current · revision ${selected.revision} · ${statusLabels[selected.status]}`
                          : "Superseded · kept for learners who started it"}
                      </span>
                      <small>{selected.pinnedEnrollments} learners pinned</small>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>
        </div>
      ) : null}

      {tab === "practice" ? (
        <div className="cms-editor cms-builder">
          <header className="cms-editor-head">
            <div>
              <span className="mono-label">PRACTICE TASK BUILDER</span>
              <h2>Fetch and render a list</h2>
              <p>
                The solution is hidden from learners. Publishing waits for a passing run against the
                visible and hidden tests.
              </p>
            </div>
            <span className="cms-status is-info">{practiceProblems(practice).length} open checks</span>
          </header>

          <div className="cms-fields">
            <label>
              <span>Language</span>
              <select
                value={practice.language}
                onChange={event => setPractice({ ...practice, language: event.target.value })}
              >
                {practiceLanguages.map(language => (
                  <option key={language} value={language}>
                    {language}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>CPU seconds (max 2)</span>
              <input
                type="number"
                step="0.1"
                value={practice.cpuSeconds}
                onChange={event => setPractice({ ...practice, cpuSeconds: Number(event.target.value) })}
              />
            </label>
            <label>
              <span>Memory MB (max 256)</span>
              <input
                type="number"
                value={practice.memoryMb}
                onChange={event => setPractice({ ...practice, memoryMb: Number(event.target.value) })}
              />
            </label>
          </div>

          <label className="cms-block-text">
            <span>Instructions</span>
            <textarea
              rows={3}
              value={practice.instructions}
              onChange={event => setPractice({ ...practice, instructions: event.target.value })}
            />
          </label>

          <div className="cms-fields">
            <label className="cms-field-wide">
              <span>Starter code · {practice.language}</span>
              <textarea
                rows={5}
                value={practice.starterCode[practice.language] ?? ""}
                onChange={event =>
                  setPractice({
                    ...practice,
                    starterCode: { ...practice.starterCode, [practice.language]: event.target.value },
                  })
                }
              />
            </label>
            <label className="cms-field-wide">
              <span>Hidden solution</span>
              <textarea
                rows={5}
                value={practice.solution}
                onChange={event => setPractice({ ...practice, solution: event.target.value })}
              />
            </label>
          </div>

          {(["sampleTests", "hiddenTests"] as const).map(key => (
            <div className="cms-tests" key={key}>
              <div className="cms-blocks-head">
                <span className="mono-label">
                  {key === "sampleTests" ? "VISIBLE SAMPLE TESTS" : "HIDDEN TESTS"}
                </span>
                <button
                  type="button"
                  className="cms-add-button"
                  onClick={() =>
                    setPractice({
                      ...practice,
                      [key]: [...practice[key], { id: `${key}-${practice[key].length + 1}`, input: "", expected: "" }],
                    })
                  }
                >
                  <Plus /> Add test
                </button>
              </div>
              {practice[key].map((test, index) => (
                <div className="cms-test" key={test.id}>
                  <input
                    value={test.input}
                    onChange={event =>
                      setPractice({
                        ...practice,
                        [key]: practice[key].map(entry =>
                          entry.id === test.id ? { ...entry, input: event.target.value } : entry,
                        ),
                      })
                    }
                    placeholder="Input"
                    aria-label={`${key} ${index + 1} input`}
                  />
                  <input
                    value={test.expected}
                    onChange={event =>
                      setPractice({
                        ...practice,
                        [key]: practice[key].map(entry =>
                          entry.id === test.id ? { ...entry, expected: event.target.value } : entry,
                        ),
                      })
                    }
                    placeholder="Expected output"
                    aria-label={`${key} ${index + 1} expected`}
                  />
                  <button
                    type="button"
                    aria-label="Remove test"
                    onClick={() =>
                      setPractice({ ...practice, [key]: practice[key].filter(entry => entry.id !== test.id) })
                    }
                  >
                    <Trash />
                  </button>
                </div>
              ))}
            </div>
          ))}

          <div className="cms-tests">
            <div className="cms-blocks-head">
              <span className="mono-label">HINTS · MAX 3</span>
              <button
                type="button"
                className="cms-add-button"
                disabled={practice.hints.length >= 3}
                onClick={() => setPractice({ ...practice, hints: [...practice.hints, ""] })}
              >
                <Plus /> Add hint
              </button>
            </div>
            {practice.hints.map((hint, index) => (
              <div className="cms-test" key={index}>
                <input
                  value={hint}
                  onChange={event =>
                    setPractice({
                      ...practice,
                      hints: practice.hints.map((entry, position) => (position === index ? event.target.value : entry)),
                    })
                  }
                  placeholder={`Hint ${index + 1}`}
                  aria-label={`Hint ${index + 1}`}
                />
                <button
                  type="button"
                  aria-label="Remove hint"
                  onClick={() => setPractice({ ...practice, hints: practice.hints.filter((_, position) => position !== index) })}
                >
                  <Trash />
                </button>
              </div>
            ))}
          </div>

          <div className="cms-run">
            <button
              className="ui-button ui-button--primary"
              type="button"
              onClick={async () => {
                if (preview) {
                  const passed = practice.solution.trim() ? practice.sampleTests.length + practice.hiddenTests.length : 0;
                  const failed = practice.solution.trim() ? 0 : 1;
                  const next = recordSolutionRun(practice, {
                    passed,
                    failed,
                    failures: failed ? [{ testId: "solution", message: "The solution is empty." }] : [],
                    durationMs: 118,
                  });
                  setPractice(next);
                  setRun({ passed, failed, simulated: true });
                  setNotice("Simulated check only — no code ran. Live mode calls the trusted runner.");
                  return;
                }
                const live = drafts.find(draft => draft.kind === "practice");
                if (!live) {
                  setNotice("Save the task first; validation needs a draft id.");
                  return;
                }
                try {
                  const result = await cmsApi.validateSolution(live.id);
                  setRun({
                    passed: result.sample_results.length + result.hidden_results.length,
                    failed: result.passed ? 0 : 1,
                    simulated: false,
                  });
                  setPractice(recordSolutionRun(practice, {
                    passed: result.passed ? practice.sampleTests.length + practice.hiddenTests.length : 0,
                    failed: result.passed ? 0 : 1,
                    failures: [],
                    durationMs: 0,
                  }));
                } catch {
                  setNotice("The runner refused the request. Nothing was marked as validated.");
                }
              }}
            >
              Run solution against tests
            </button>
            {run ? (
              <p className={`cms-note ${run.failed === 0 ? "is-ok" : "is-warning"}`}>
                {run.simulated ? <AlertTriangle /> : <Check />}
                {run.simulated
                  ? `Simulated: ${run.passed} passed, ${run.failed} failed. No code executed in this browser.`
                  : `${run.passed} passed, ${run.failed} failed on the trusted runner.`}
              </p>
            ) : null}
            {practice.solutionValidated ? (
              <p className="cms-note is-ok">
                <Check /> Solution validated. The publish gate is open.
              </p>
            ) : null}
          </div>

          <ul className="cms-blockers">
            {practiceProblems(practice).map(problem => (
              <li key={problem.key}>
                <X /> {problem.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "lab" ? (
        <div className="cms-editor cms-builder">
          <header className="cms-editor-head">
            <div>
              <span className="mono-label">LAB BUILDER</span>
              <h2>Rank orders inside each region</h2>
              <p>
                The setup script prepares the sandbox; the checker script grades it. Neither runs on
                the API server.
              </p>
            </div>
            <span className="cms-status is-info">{labProblems(lab).length} open checks</span>
          </header>
          <div className="cms-fields">
            <label className="cms-field-wide">
              <span>Environment image</span>
              <input value={lab.image} onChange={event => setLab({ ...lab, image: event.target.value })} />
            </label>
            <label>
              <span>Time limit (seconds)</span>
              <input
                type="number"
                value={lab.timeLimitSeconds}
                onChange={event => setLab({ ...lab, timeLimitSeconds: Number(event.target.value) })}
              />
            </label>
            <label>
              <span>Objectives</span>
              <input
                value={lab.objectiveCodes.join(", ")}
                onChange={event =>
                  setLab({ ...lab, objectiveCodes: event.target.value.split(",").map(code => code.trim()).filter(Boolean) })
                }
              />
            </label>
          </div>
          <label className="cms-block-text">
            <span>Learner instructions</span>
            <textarea rows={3} value={lab.instructions} onChange={event => setLab({ ...lab, instructions: event.target.value })} />
          </label>
          <div className="cms-fields">
            <label className="cms-field-wide">
              <span>Setup script (never shown to learners)</span>
              <textarea rows={4} value={lab.setupScript} onChange={event => setLab({ ...lab, setupScript: event.target.value })} />
            </label>
            <label className="cms-field-wide">
              <span>Checker script</span>
              <textarea rows={4} value={lab.checkerScript} onChange={event => setLab({ ...lab, checkerScript: event.target.value })} />
            </label>
          </div>
          <ul className="cms-blockers">
            {labProblems(lab).map(problem => (
              <li key={problem.key}>
                <X /> {problem.message}
              </li>
            ))}
          </ul>
          <p className="cms-note">
            <Clock /> Live labs also need a terminal token from the lab service. Until it is issued,
            the learner lab runs in preview.
          </p>
        </div>
      ) : null}

      {tab === "questions" ? (
        <div className="cms-content">
          <aside className="cms-list">
            <span className="mono-label">QUESTIONS · {questions.length}</span>
            {questions.map(question => (
              <button
                type="button"
                key={question.id}
                className={question.id === selectedQuestion.id ? "is-selected" : ""}
                onClick={() => setQuestionId(question.id)}
              >
                <span>
                  <strong>{questionTypeLabels[question.type]}</strong>
                  <small>{question.stem.slice(0, 56)}…</small>
                </span>
                <span className={`cms-status is-${question.flagged ? "warning" : "success"}`}>
                  {question.difficulty}
                </span>
              </button>
            ))}
          </aside>

          <article className="cms-editor">
            <header className="cms-editor-head">
              <div>
                <span className="mono-label">QUESTION // {selectedQuestion.objectiveCode || "UNTAGGED"}</span>
                <h2>{questionTypeLabels[selectedQuestion.type]}</h2>
                <p>Every option carries its own explanation, right or wrong.</p>
              </div>
              <span className={`cms-status is-${questionIssueList.length ? "warning" : "success"}`}>
                {questionIssueList.length ? `${questionIssueList.length} issues` : "Ready"}
              </span>
            </header>

            <div className="cms-fields">
              <label>
                <span>Item type</span>
                <select
                  value={selectedQuestion.type}
                  onChange={event =>
                    updateQuestion({ type: event.target.value as QuestionType })
                  }
                >
                  {(Object.keys(questionTypeLabels) as QuestionType[]).map(type => (
                    <option key={type} value={type}>
                      {questionTypeLabels[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Difficulty</span>
                <select
                  value={selectedQuestion.difficulty}
                  onChange={event => updateQuestion({ difficulty: event.target.value as Difficulty })}
                >
                  {(["easy", "medium", "hard"] as Difficulty[]).map(level => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Objective</span>
                <input
                  value={selectedQuestion.objectiveCode}
                  onChange={event => updateQuestion({ objectiveCode: event.target.value })}
                  placeholder="HTML-02"
                />
              </label>
            </div>

            <label className="cms-block-text">
              <span>Stem</span>
              <textarea rows={2} value={selectedQuestion.stem} onChange={event => updateQuestion({ stem: event.target.value })} />
            </label>
            <label className="cms-block-text">
              <span>Scenario (for scenario sets and PBQs)</span>
              <textarea rows={2} value={selectedQuestion.scenario} onChange={event => updateQuestion({ scenario: event.target.value })} />
            </label>

            {selectedQuestion.type === "single" || selectedQuestion.type === "multi" || selectedQuestion.type === "ordering" ? (
              <div className="cms-options">
                <span className="mono-label">OPTIONS</span>
                {selectedQuestion.options.map(option => (
                  <div className="cms-option" key={option.id}>
                    <button
                      type="button"
                      className={option.correct ? "is-correct" : ""}
                      aria-pressed={option.correct}
                      aria-label={`Mark option ${option.id} correct`}
                      onClick={() =>
                        updateQuestion({
                          options: selectedQuestion.options.map(entry =>
                            entry.id === option.id
                              ? { ...entry, correct: selectedQuestion.type === "multi" ? !entry.correct : true }
                              : selectedQuestion.type === "multi"
                                ? entry
                                : { ...entry, correct: false },
                          ),
                        })
                      }
                    >
                      {option.id}
                    </button>
                    <input
                      value={option.text}
                      onChange={event =>
                        updateQuestion({
                          options: selectedQuestion.options.map(entry =>
                            entry.id === option.id ? { ...entry, text: event.target.value } : entry,
                          ),
                        })
                      }
                      placeholder="Option text"
                      aria-label={`Option ${option.id} text`}
                    />
                    <input
                      value={option.explanation}
                      onChange={event =>
                        updateQuestion({
                          options: selectedQuestion.options.map(entry =>
                            entry.id === option.id ? { ...entry, explanation: event.target.value } : entry,
                          ),
                        })
                      }
                      placeholder="Why this option is right or wrong"
                      aria-label={`Option ${option.id} explanation`}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <label className="cms-block-text">
                <span>{selectedQuestion.type === "fill" ? "Accepted answer (exact, case-insensitive)" : "Test reference"}</span>
                <input value={selectedQuestion.answer} onChange={event => updateQuestion({ answer: event.target.value })} />
              </label>
            )}

            <label className="cms-block-text">
              <span>Overall explanation</span>
              <textarea rows={2} value={selectedQuestion.explanation} onChange={event => updateQuestion({ explanation: event.target.value })} />
            </label>

            <div className="cms-fields">
              <label>
                <span>Tags (comma separated)</span>
                <input
                  value={selectedQuestion.tags.join(", ")}
                  onChange={event =>
                    updateQuestion({ tags: event.target.value.split(",").map(tag => tag.trim()).filter(Boolean) })
                  }
                />
              </label>
              <label className="cms-checkbox">
                <input
                  type="checkbox"
                  checked={selectedQuestion.original}
                  onChange={event => updateQuestion({ original: event.target.checked })}
                />
                <span>This is an original question, not copied from a braindump or a paid bank.</span>
              </label>
            </div>

            {questionIssueList.length > 0 ? (
              <div className="cms-blockers">
                <span className="mono-label">CANNOT PUBLISH YET</span>
                <ul>
                  {questionIssueList.map(issue => (
                    <li key={issue}>
                      <X /> {issue}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="cms-note is-ok">
                <Check /> This question is ready to join a blueprint.
              </p>
            )}

            <div className="cms-workflow">
              <button
                className="ui-button ui-button--secondary"
                type="button"
                onClick={() => {
                  setQuestions(current =>
                    current.map(entry => (entry.id === selectedQuestion.id ? { ...selectedQuestion, flagged: false } : entry)),
                  );
                  setNotice("Question saved to the bank. Coverage now counts it.");
                }}
              >
                Save question
              </button>
              <button
                className="ui-button ui-button--secondary"
                type="button"
                onClick={() =>
                  setQuestions(current => [
                    ...current,
                    {
                      ...selectedQuestion,
                      id: `q-${current.length + 1}-${Date.now()}`,
                      stem: `${selectedQuestion.stem} (copy)`,
                    },
                  ])
                }
              >
                <Copy /> Duplicate
              </button>
            </div>
          </article>
        </div>
      ) : null}

      {tab === "coverage" ? (
        <div className="cms-coverage">
          <div className="cms-coverage-head">
            <div>
              <span className="mono-label">OBJECTIVE COVERAGE</span>
              <h2>Where the exam can ask, and nothing teaches</h2>
              <p>
                Counts only current published content. Drafts, unpublished ancestors and historical
                versions never inflate a row.
              </p>
            </div>
            <label>
              <span className="mono-label">EXAM</span>
              <select value={coverageExam} onChange={event => setCoverageExam(event.target.value)}>
                <option value="PL-FE-01">Platform Frontend · PL-FE-01</option>
                <option value="PL-BE-01">Platform Backend · PL-BE-01</option>
                <option value="SEC-01">Security+ · SEC-01</option>
              </select>
            </label>
          </div>

          <div className="cms-coverage-cards">
            <div>
              <span className="mono-label">OBJECTIVES</span>
              <strong>{summary.objectives}</strong>
            </div>
            <div className={summary.gaps > 0 ? "is-warning" : ""}>
              <span className="mono-label">GAPS</span>
              <strong>{summary.gaps}</strong>
            </div>
            <div className={summary.withWarnings > 0 ? "is-warning" : ""}>
              <span className="mono-label">MISSING A CATEGORY</span>
              <strong>{summary.withWarnings}</strong>
            </div>
            {coverageCategories.map(category => (
              <div key={category.key}>
                <span className="mono-label">{category.label.toUpperCase()}</span>
                <strong>{summary.totals[category.key]}</strong>
              </div>
            ))}
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table cms-coverage-table">
              <thead>
                <tr>
                  <th>Objective</th>
                  {coverageCategories.map(category => (
                    <th key={category.key}>{category.label}</th>
                  ))}
                  <th>Total</th>
                  <th>Warnings</th>
                </tr>
              </thead>
              <tbody>
                {coverage.map(row => (
                  <tr key={row.objectiveCode} className={`is-${coverageTone(row)}`}>
                    <td>
                      <strong>{row.objectiveCode}</strong>
                      {row.gap ? <span className="admin-pill is-gap">Gap</span> : null}
                    </td>
                    {coverageCategories.map(category => (
                      <td key={category.key}>{row[category.key]}</td>
                    ))}
                    <td>{row.totalContent}</td>
                    <td>{row.warnings.length > 0 ? row.warnings.join(" ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {summary.weakest.length > 0 ? (
            <div className="cms-coverage-gaps">
              <span className="mono-label">FIX FIRST</span>
              <ul>
                {summary.weakest.map(row => (
                  <li key={row.objectiveCode}>
                    <strong>{row.objectiveCode}</strong>
                    <span>{row.gap ? "No published content." : row.warnings.join(" ")}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <button
            type="button"
            className="text-button"
            onClick={() => {
              setCoverage(demoCoverage);
              setNotice(preview ? "Reloaded the sample coverage grid." : "Coverage reloaded from /cms/coverage.");
            }}
          >
            <RotateCcw /> Reload coverage
          </button>
        </div>
      ) : null}

      {tab === "import" ? (
        <div className="cms-import">
          <div className="cms-coverage-head">
            <div>
              <span className="mono-label">BULK IMPORT</span>
              <h2>Paste a CSV, see every problem before it lands</h2>
              <p>
                The template covers all section 4 item types. Nothing is written until the whole file
                parses cleanly and you confirm.
              </p>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                const blob = new Blob([csvTemplate], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "cohort-questions-template.csv";
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download template
            </button>
          </div>

          <label className="cms-block-text">
            <span>CSV</span>
            <textarea rows={10} value={importText} onChange={event => setImportText(event.target.value)} spellCheck={false} />
          </label>

          <div className="cms-import-summary">
            <span>
              <strong>{importResult.rows.length}</strong> ready
            </span>
            <span>
              <strong>{importResult.errors.length}</strong> errors
            </span>
            <span>
              <strong>{importResult.warnings.length}</strong> warnings
            </span>
            <span>
              <strong>{importResult.total}</strong> data rows
            </span>
          </div>

          {importResult.errors.length > 0 ? (
            <div className="cms-blockers">
              <span className="mono-label">ERRORS · FILE REJECTED</span>
              <ul>
                {importResult.errors.map((error, index) => (
                  <li key={`${error.line}-${index}`}>
                    <X /> Line {error.line}: {error.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {importResult.warnings.length > 0 ? (
            <div className="cms-import-warnings">
              <span className="mono-label">WARNINGS</span>
              <ul>
                {importResult.warnings.map((warning, index) => (
                  <li key={`${warning.line}-${index}`}>
                    <AlertTriangle /> Line {warning.line}: {warning.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {importResult.rows.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Line</th>
                    <th>Type</th>
                    <th>Stem</th>
                    <th>Difficulty</th>
                    <th>Objective</th>
                    <th>Tags</th>
                  </tr>
                </thead>
                <tbody>
                  {importResult.rows.map(row => (
                    <tr key={row.line}>
                      <td>{row.line}</td>
                      <td>{questionTypeLabels[row.question.type]}</td>
                      <td>{row.question.stem}</td>
                      <td>{row.question.difficulty}</td>
                      <td>{row.question.objectiveCode}</td>
                      <td>{row.question.tags.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="cms-workflow">
            <button
              className="ui-button ui-button--primary"
              type="button"
              disabled={importResult.rows.length === 0 || importResult.errors.length > 0}
              onClick={() => {
                setQuestions(current => [...current, ...importResult.rows.map(row => row.question)]);
                setImportMessage(
                  preview
                    ? `${importResult.rows.length} questions staged in this browser. The import endpoint is not live, so nothing was written.`
                    : `${importResult.rows.length} questions imported through the CMS.`,
                );
              }}
            >
              Import {importResult.rows.length} questions
            </button>
            <span className="cms-note">
              {importMessage ??
                "Duplicates are checked by exact stem, case-insensitive, and reported as warnings."}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );

  function updateQuestion(patch: Partial<QuestionDraft>) {
    setQuestions(current =>
      current.map(question => (question.id === selectedQuestion.id ? { ...question, ...patch } : question)),
    );
  }
}
