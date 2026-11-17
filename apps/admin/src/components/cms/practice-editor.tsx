"use client";
import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, FlaskConical, Plus, XCircle } from "lucide-react";
import { Button, Field, Input, Textarea, useT } from "@cohort/ui";
import type { Language, PracticeDraft, SampleTest, SolutionCheck } from "@cohort/api-client";
import { api, errorMessage } from "@/lib/api";
import { RowControls, Section, mono, move } from "./fields";

const LANGS: Language[] = ["python", "javascript", "sql", "bash", "html", "cpp"];
const LABEL: Record<Language, string> = { python: "Python", javascript: "JavaScript", sql: "SQL", bash: "Bash", html: "HTML/CSS", cpp: "C++" };

function TestsEditor({ tests, onChange, prefix }: { tests: SampleTest[]; onChange: (t: SampleTest[]) => void; prefix: string }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      {tests.map((tc, i) => (
        <div key={tc.id} className="grid gap-2 rounded-input border-2 border-ink bg-surface-base p-2 md:grid-cols-[1fr_2fr_2fr_auto]">
          <Input aria-label={`${t("cms.testName")} ${i + 1}`} placeholder={t("cms.testName")} value={tc.name} onChange={(e) => onChange(tests.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <Textarea aria-label={`${t("cms.stdin")} ${i + 1}`} placeholder={t("cms.stdin")} rows={2} className={mono} value={tc.stdin} onChange={(e) => onChange(tests.map((x, j) => (j === i ? { ...x, stdin: e.target.value } : x)))} />
          <Textarea aria-label={`${t("cms.expected")} ${i + 1}`} placeholder={t("cms.expected")} rows={2} className={mono} value={tc.expected} onChange={(e) => onChange(tests.map((x, j) => (j === i ? { ...x, expected: e.target.value } : x)))} />
          <RowControls index={i} count={tests.length} label={`${t("cms.testName")} ${i + 1}`} onMove={(f, to) => onChange(move(tests, f, to))} onDelete={(x) => onChange(tests.filter((_, j) => j !== x))} />
        </div>
      ))}
      <Button size="sm" variant="ghost" className="self-start" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => onChange([...tests, { id: `${prefix}${Date.now()}`, name: "", stdin: "", expected: "" }])}>
        {t("cms.addTest")}
      </Button>
    </div>
  );
}

export function PracticeEditor({ itemId, body, onChange, dirty }: { itemId: string; body: PracticeDraft; onChange: (b: PracticeDraft) => void; dirty: boolean }) {
  const t = useT();
  const [check, setCheck] = React.useState<SolutionCheck | null>(null);
  const run = useMutation({ mutationFn: () => api.cmsRunSolution(itemId), onSuccess: setCheck });
  const set = <K extends keyof PracticeDraft>(k: K, v: PracticeDraft[K]) => onChange({ ...body, [k]: v });

  return (
    <div className="flex flex-col gap-4">
      <Section title={t("cms.instructions")}>
        <Textarea aria-label={t("cms.instructions")} rows={5} value={body.instructions} onChange={(e) => set("instructions", e.target.value)} />
      </Section>

      <Section title={t("cms.languages")}>
        <div className="flex flex-wrap gap-3">
          {LANGS.map((l) => (
            <label key={l} className="flex min-h-touch items-center gap-2 text-small">
              <input
                type="checkbox"
                checked={body.languages.includes(l)}
                onChange={(e) => set("languages", e.target.checked ? [...body.languages, l] : body.languages.filter((x) => x !== l))}
              />
              {LABEL[l]}
            </label>
          ))}
        </div>
        {body.languages.map((l) => (
          <Field key={l} id={`starter-${l}`} label={t("cms.starter", { lang: LABEL[l] })}>
            {(p) => <Textarea {...p} rows={5} className={mono} spellCheck={false} value={body.starter[l] ?? ""} onChange={(e) => set("starter", { ...body.starter, [l]: e.target.value })} />}
          </Field>
        ))}
      </Section>

      <Section title={t("cms.solution")}>
        <Textarea aria-label={t("cms.solution")} rows={8} className={mono} spellCheck={false} value={body.solution} onChange={(e) => set("solution", e.target.value)} />
      </Section>

      <Section title={t("cms.sampleTests")}>
        <TestsEditor prefix="s" tests={body.sample_tests} onChange={(v) => set("sample_tests", v)} />
      </Section>
      <Section title={t("cms.hiddenTests")}>
        <TestsEditor prefix="h" tests={body.hidden_tests} onChange={(v) => set("hidden_tests", v)} />
      </Section>

      <Section title={`${t("cms.cpu")} / ${t("cms.memory")}`}>
        <div className="grid max-w-md grid-cols-2 gap-3">
          <Field id="cpu" label={t("cms.cpu")}>
            {(p) => <Input {...p} type="number" min={1} max={10} value={body.cpu_seconds} onChange={(e) => set("cpu_seconds", Number(e.target.value))} />}
          </Field>
          <Field id="mem" label={t("cms.memory")}>
            {(p) => <Input {...p} type="number" min={64} max={1024} step={64} value={body.memory_mb} onChange={(e) => set("memory_mb", Number(e.target.value))} />}
          </Field>
        </div>
      </Section>

      <Section
        title={t("cms.hints")}
        action={
          body.hints.length < 3 && (
            <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => set("hints", [...body.hints, ""])}>
              {t("cms.addHint")}
            </Button>
          )
        }
      >
        {body.hints.map((h, i) => (
          <div key={i} className="flex items-start gap-2">
            <Textarea aria-label={`Hint ${i + 1}`} rows={2} value={h} onChange={(e) => set("hints", body.hints.map((x, j) => (j === i ? e.target.value : x)))} />
            <RowControls index={i} count={body.hints.length} label={`Hint ${i + 1}`} onMove={(f, to) => set("hints", move(body.hints, f, to))} onDelete={(x) => set("hints", body.hints.filter((_, j) => j !== x))} />
          </div>
        ))}
      </Section>

      <Section title={t("cms.runSolution")}>
        <div className="flex flex-wrap items-center gap-3">
          <Button icon={<FlaskConical className="h-4 w-4" aria-hidden />} onClick={() => run.mutate()} loading={run.isPending} disabled={dirty}>
            {t("cms.runSolution")}
          </Button>
          {dirty && <span className="text-caption text-fg-muted">{t("common.unsaved")}</span>}
        </div>
        {run.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(run.error)}</p>}
        {check && (
          <div role="status" className="flex flex-col gap-2">
            <p className={check.passed ? "text-small font-medium text-status-success" : "text-small font-medium text-status-danger"}>
              {check.passed ? t("cms.solutionPassed", { n: check.tests.length }) : t("cms.solutionFailed", { n: check.tests.filter((x) => !x.passed).length })}
            </p>
            <ul className="flex flex-col gap-1">
              {check.tests.map((r) => (
                <li key={r.test_id} className="flex items-center gap-2 text-small">
                  {r.passed ? <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden /> : <XCircle className="h-4 w-4 text-status-danger" aria-hidden />}
                  <span className="sr-only">{r.passed ? "Passed:" : "Failed:"}</span>
                  {r.name || r.test_id}
                  {r.error && <span className="text-caption text-status-danger">· {r.error}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    </div>
  );
}
