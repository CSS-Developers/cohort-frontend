"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { Button, Field, Input, Select, Textarea, useT } from "@cohort/ui";
import type { Block, LessonDraft } from "@cohort/api-client";
import { RowControls, Section, mono, move } from "./fields";

const BLOCK_TYPES: Block["type"][] = ["heading", "text", "code", "image", "callout", "diagram", "video"];

function emptyBlock(type: Block["type"]): Block {
  switch (type) {
    case "heading":
      return { type, level: 2, text: "" };
    case "text":
      return { type, text: "" };
    case "code":
      return { type, language: "python", code: "" };
    case "image":
      return { type, src: "", alt: "" };
    case "callout":
      return { type, kind: "tip", text: "" };
    case "diagram":
      return { type, svg: "", alt: "" };
    case "video":
      return { type, src: "", transcript: "", minutes: 3, size_mb: 5 };
  }
}

/** Block editor (§9.1): structured JSON blocks, never raw HTML. */
function BlockFields({ block, onChange, id }: { block: Block; onChange: (b: Block) => void; id: string }) {
  const t = useT();
  switch (block.type) {
    case "heading":
      return (
        <div className="flex gap-2">
          <Select aria-label="Heading level" value={block.level} onChange={(e) => onChange({ ...block, level: Number(e.target.value) as 2 | 3 })} className="!w-24">
            <option value={2}>H2</option>
            <option value={3}>H3</option>
          </Select>
          <Input aria-label={t("cms.blockTypes.heading")} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} />
        </div>
      );
    case "text":
      return (
        <Textarea
          aria-label={t("cms.blockTypes.text")}
          rows={4}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
          placeholder="Plain text. **bold**, `code`, and lines starting with 1. or - for lists."
        />
      );
    case "code":
      return (
        <div className="flex flex-col gap-2">
          <Input aria-label="Language" value={block.language} onChange={(e) => onChange({ ...block, language: e.target.value })} className="!w-40" />
          <Textarea aria-label={t("cms.blockTypes.code")} rows={5} value={block.code} onChange={(e) => onChange({ ...block, code: e.target.value })} className={mono} spellCheck={false} />
        </div>
      );
    case "image":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <Field id={`${id}-src`} label="Image URL">
            {(p) => <Input {...p} value={block.src} onChange={(e) => onChange({ ...block, src: e.target.value })} />}
          </Field>
          <Field id={`${id}-alt`} label="Alt text" hint="Describe what the image shows.">
            {(p) => <Input {...p} value={block.alt} onChange={(e) => onChange({ ...block, alt: e.target.value })} />}
          </Field>
        </div>
      );
    case "callout":
      return (
        <div className="flex flex-col gap-2">
          <Select aria-label="Callout type" value={block.kind} onChange={(e) => onChange({ ...block, kind: e.target.value as "tip" | "warning" | "key" })} className="!w-40">
            <option value="tip">Tip</option>
            <option value="warning">Warning</option>
            <option value="key">Key point</option>
          </Select>
          <Textarea aria-label={t("cms.blockTypes.callout")} rows={2} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} />
        </div>
      );
    case "diagram":
      return (
        <div className="flex flex-col gap-2">
          <Textarea aria-label="SVG" rows={4} value={block.svg} onChange={(e) => onChange({ ...block, svg: e.target.value })} className={mono} spellCheck={false} />
          <Input aria-label="Alt text" placeholder="Alt text" value={block.alt} onChange={(e) => onChange({ ...block, alt: e.target.value })} />
        </div>
      );
    case "video":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <Field id={`${id}-vsrc`} label="Video URL (max 5 min)">
            {(p) => <Input {...p} value={block.src} onChange={(e) => onChange({ ...block, src: e.target.value })} />}
          </Field>
          <Field id={`${id}-cap`} label="Captions URL (.vtt)">
            {(p) => <Input {...p} value={block.captions ?? ""} onChange={(e) => onChange({ ...block, captions: e.target.value })} />}
          </Field>
          <Field id={`${id}-min`} label="Minutes">
            {(p) => <Input {...p} type="number" min={1} max={5} value={block.minutes} onChange={(e) => onChange({ ...block, minutes: Number(e.target.value) })} />}
          </Field>
          <Field id={`${id}-mb`} label="Size (MB, shown to learners)">
            {(p) => <Input {...p} type="number" min={0} value={block.size_mb} onChange={(e) => onChange({ ...block, size_mb: Number(e.target.value) })} />}
          </Field>
          <div className="sm:col-span-2">
            <Field id={`${id}-tr`} label="Transcript (required)">
              {(p) => <Textarea {...p} rows={3} value={block.transcript} onChange={(e) => onChange({ ...block, transcript: e.target.value })} />}
            </Field>
          </div>
        </div>
      );
  }
}

export function LessonEditor({ body, onChange }: { body: LessonDraft; onChange: (b: LessonDraft) => void }) {
  const t = useT();
  const [adding, setAdding] = React.useState<Block["type"]>("text");
  const setBlocks = (blocks: Block[]) => onChange({ ...body, blocks });
  const setQs = (check_questions: LessonDraft["check_questions"]) => onChange({ ...body, check_questions });

  return (
    <div className="flex flex-col gap-4">
      <Section
        title={t("cms.blocks")}
        action={
          <div className="flex items-center gap-2">
            <Select aria-label={t("cms.addBlock")} value={adding} onChange={(e) => setAdding(e.target.value as Block["type"])} className="!w-40">
              {BLOCK_TYPES.map((b) => (
                <option key={b} value={b}>
                  {t(`cms.blockTypes.${b}`)}
                </option>
              ))}
            </Select>
            <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setBlocks([...body.blocks, emptyBlock(adding)])}>
              {t("common.add")}
            </Button>
          </div>
        }
      >
        <ol className="flex flex-col gap-3">
          {body.blocks.map((b, i) => (
            <li key={i} className="rounded-input border-2 border-ink bg-surface-base p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
                  {i + 1}. {t(`cms.blockTypes.${b.type}`)}
                </span>
                <RowControls
                  index={i}
                  count={body.blocks.length}
                  label={`${t(`cms.blockTypes.${b.type}`)} ${i + 1}`}
                  onMove={(f, to) => setBlocks(move(body.blocks, f, to))}
                  onDelete={(x) => setBlocks(body.blocks.filter((_, j) => j !== x))}
                />
              </div>
              <BlockFields id={`b${i}`} block={b} onChange={(nb) => setBlocks(body.blocks.map((x, j) => (j === i ? nb : x)))} />
            </li>
          ))}
        </ol>
      </Section>

      <Section
        title={t("cms.checkQuestions")}
        action={
          body.check_questions.length < 2 && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="h-4 w-4" aria-hidden />}
              onClick={() =>
                setQs([
                  ...body.check_questions,
                  { id: `q${Date.now()}`, prompt: "", options: [{ id: "a", text: "" }, { id: "b", text: "" }], answer: "a" },
                ])
              }
            >
              {t("cms.addQuestion")}
            </Button>
          )
        }
      >
        {body.check_questions.map((q, qi) => (
          <div key={q.id} className="flex flex-col gap-2 rounded-input border-2 border-ink bg-surface-base p-3">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <Field id={`${q.id}-p`} label={`${t("cms.prompt")} ${qi + 1}`}>
                  {(p) => <Input {...p} value={q.prompt} onChange={(e) => setQs(body.check_questions.map((x, j) => (j === qi ? { ...x, prompt: e.target.value } : x)))} />}
                </Field>
              </div>
              <RowControls
                index={qi}
                count={body.check_questions.length}
                label={`${t("cms.prompt")} ${qi + 1}`}
                onMove={(f, to) => setQs(move(body.check_questions, f, to))}
                onDelete={(x) => setQs(body.check_questions.filter((_, j) => j !== x))}
              />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Options</legend>
              {q.options.map((o, oi) => (
                <div key={o.id} className="flex items-center gap-2">
                  <label className="flex min-h-touch items-center gap-1 text-caption">
                    <input type="radio" name={`${q.id}-ans`} checked={q.answer === o.id} onChange={() => setQs(body.check_questions.map((x, j) => (j === qi ? { ...x, answer: o.id } : x)))} />
                    {t("cms.correct")}
                  </label>
                  <Input
                    aria-label={t("cms.option", { n: oi + 1 })}
                    value={o.text}
                    onChange={(e) =>
                      setQs(body.check_questions.map((x, j) => (j === qi ? { ...x, options: x.options.map((y, k) => (k === oi ? { ...y, text: e.target.value } : y)) } : x)))
                    }
                  />
                </div>
              ))}
              {q.options.length < 4 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="self-start"
                  icon={<Plus className="h-4 w-4" aria-hidden />}
                  onClick={() =>
                    setQs(
                      body.check_questions.map((x, j) =>
                        j === qi ? { ...x, options: [...x.options, { id: String.fromCharCode(97 + x.options.length), text: "" }] } : x,
                      ),
                    )
                  }
                >
                  {t("common.add")}
                </Button>
              )}
            </fieldset>
          </div>
        ))}
      </Section>
    </div>
  );
}
