"use client";
import { Plus } from "lucide-react";
import { Button, Field, Input, Select, Textarea, useT } from "@cohort/ui";
import type { LabDraft, QuestionDraft, QuestionType } from "@cohort/api-client";
import { RowControls, Section, mono, move } from "./fields";

export function LabEditor({ body, onChange }: { body: LabDraft; onChange: (b: LabDraft) => void }) {
  const t = useT();
  const set = <K extends keyof LabDraft>(k: K, v: LabDraft[K]) => onChange({ ...body, [k]: v });
  return (
    <div className="flex flex-col gap-4">
      <Section title={t("cms.instructions")}>
        <Textarea aria-label={t("cms.instructions")} rows={5} value={body.instructions} onChange={(e) => set("instructions", e.target.value)} />
      </Section>
      <Section title={t("cms.image")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="img" label={t("cms.image")} hint="Pre-built image, e.g. lab-linux-basics:1.2">
            {(p) => <Input {...p} className={mono} value={body.image} onChange={(e) => set("image", e.target.value)} />}
          </Field>
          <Field id="tl" label={t("cms.timeLimit")}>
            {(p) => <Input {...p} type="number" min={5} max={180} value={body.time_limit_minutes} onChange={(e) => set("time_limit_minutes", Number(e.target.value))} />}
          </Field>
        </div>
      </Section>
      <Section title={t("cms.setup")}>
        <Textarea aria-label={t("cms.setup")} rows={6} className={mono} spellCheck={false} value={body.setup_script} onChange={(e) => set("setup_script", e.target.value)} />
      </Section>
      <Section title={t("cms.checker")}>
        <Textarea aria-label={t("cms.checker")} rows={6} className={mono} spellCheck={false} value={body.checker_script} onChange={(e) => set("checker_script", e.target.value)} />
      </Section>
    </div>
  );
}

const Q_TYPES: QuestionType[] = ["single", "multi", "order", "match", "fill", "code", "pbq", "scenario"];

export function QuestionEditor({ body, onChange }: { body: QuestionDraft; onChange: (b: QuestionDraft) => void }) {
  const t = useT();
  const set = <K extends keyof QuestionDraft>(k: K, v: QuestionDraft[K]) => onChange({ ...body, [k]: v });
  const choiceType = body.type === "single" || body.type === "multi";
  return (
    <div className="flex flex-col gap-4">
      <Section title={t("cms.qType")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field id="qtype" label={t("cms.qType")}>
            {(p) => (
              <Select {...p} value={body.type} onChange={(e) => set("type", e.target.value as QuestionType)}>
                {Q_TYPES.map((q) => (
                  <option key={q} value={q}>
                    {t(`cms.qTypes.${q}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="exam" label={t("cms.examCode")}>
            {(p) => <Input {...p} value={body.exam_code} onChange={(e) => set("exam_code", e.target.value)} />}
          </Field>
          <Field id="diff" label={t("cms.difficulty")}>
            {(p) => (
              <Select {...p} value={body.difficulty} onChange={(e) => set("difficulty", Number(e.target.value) as QuestionDraft["difficulty"])}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="domain" label={t("cms.domain")}>
            {(p) => <Input {...p} value={body.domain} onChange={(e) => set("domain", e.target.value)} />}
          </Field>
          <Field id="objective" label={t("cms.objective")}>
            {(p) => <Input {...p} value={body.objective} onChange={(e) => set("objective", e.target.value)} />}
          </Field>
        </div>
        {!choiceType && body.type !== "fill" && <p className="text-caption text-fg-muted">{t("cms.typeBuilderNote")}</p>}
      </Section>

      <Section title={t("cms.stem")}>
        <Textarea aria-label={t("cms.stem")} rows={4} value={body.stem} onChange={(e) => set("stem", e.target.value)} />
      </Section>

      {body.type === "fill" ? (
        <Section title={t("cms.fillAnswer")}>
          <Input aria-label={t("cms.fillAnswer")} className={mono} value={body.fill_answer ?? ""} onChange={(e) => set("fill_answer", e.target.value)} />
          <label className="flex min-h-touch items-center gap-2 text-small">
            <input type="checkbox" checked={!!body.fill_is_regex} onChange={(e) => set("fill_is_regex", e.target.checked)} />
            {t("cms.isRegex")}
          </label>
        </Section>
      ) : (
        <Section
          title="Options"
          action={
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="h-4 w-4" aria-hidden />}
              onClick={() => set("options", [...body.options, { id: String.fromCharCode(97 + body.options.length), text: "", correct: false, explanation: "" }])}
            >
              {t("common.add")}
            </Button>
          }
        >
          {body.type === "multi" && (
            <Field id="scoring" label={t("cms.scoring")}>
              {(p) => (
                <Select {...p} className="!w-56" value={body.scoring} onChange={(e) => set("scoring", e.target.value as QuestionDraft["scoring"])}>
                  <option value="all_or_nothing">{t("cms.allOrNothing")}</option>
                  <option value="partial">{t("cms.partial")}</option>
                </Select>
              )}
            </Field>
          )}
          {body.options.map((o, i) => (
            <div key={o.id} className="flex flex-col gap-2 rounded-input border-2 border-ink bg-surface-base p-3">
              <div className="flex items-center gap-2">
                <label className="flex min-h-touch shrink-0 items-center gap-1 text-caption">
                  <input
                    type={body.type === "single" ? "radio" : "checkbox"}
                    name="correct"
                    checked={o.correct}
                    onChange={(e) =>
                      set(
                        "options",
                        body.options.map((x, j) => (body.type === "single" ? { ...x, correct: j === i } : j === i ? { ...x, correct: e.target.checked } : x)),
                      )
                    }
                  />
                  {t("cms.correct")}
                </label>
                <Input aria-label={t("cms.option", { n: i + 1 })} value={o.text} onChange={(e) => set("options", body.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                <RowControls index={i} count={body.options.length} label={t("cms.option", { n: i + 1 })} onMove={(f, to) => set("options", move(body.options, f, to))} onDelete={(x) => set("options", body.options.filter((_, j) => j !== x))} />
              </div>
              <Input
                aria-label={`${t("cms.explanation")} ${i + 1}`}
                placeholder={t("cms.explanation")}
                value={o.explanation}
                onChange={(e) => set("options", body.options.map((x, j) => (j === i ? { ...x, explanation: e.target.value } : x)))}
              />
            </div>
          ))}
        </Section>
      )}

      <label className="flex items-start gap-3 rounded-card border-2 border-ink bg-status-warning/10 p-4 text-small">
        <input type="checkbox" className="mt-1" checked={body.original_confirmed} onChange={(e) => set("original_confirmed", e.target.checked)} />
        {t("cms.original")}
      </label>
    </div>
  );
}
