"use client";
/*
 * Question renderers for all §4.2 item types. Ordering and matching use buttons and selects
 * instead of drag-and-drop, so they work with a keyboard and a screen reader (§21.1).
 */
import { ArrowDown, ArrowUp, Check } from "lucide-react";
import type { ItemResponse, QuestionView } from "@cohort/api-client";
import { IconButton, Input, Select, cn, useT } from "@cohort/ui";
import { CodeEditor } from "@/components/workspace/code-editor";

type OnChange = (r: ItemResponse, opts?: { debounce?: boolean }) => void;

/* Answer tiles (Build Mode): filled rows with a key on the left, no outlines. The real input is
   visually hidden; the tile shows focus, and the key shows the choice (letter, or a check). */
const optionRow = (selected: boolean, disabled?: boolean) =>
  cn(
    "flex min-h-[52px] items-center gap-3 rounded-tile px-3 py-2 text-body transition-[background-color,color,transform] duration-150",
    "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-primary",
    selected ? "bg-brand-primary font-medium text-brand-on" : "bg-surface-sunken text-fg",
    disabled ? "cursor-default" : cn("cursor-pointer active:scale-[0.99]", !selected && "hover:bg-fg/[0.08]"),
  );

function Key({ selected, multi, i }: { selected: boolean; multi?: boolean; i: number }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center font-mono text-small font-semibold",
        multi ? "rounded-[6px]" : "rounded-input",
        selected ? "bg-white/20 text-brand-on" : "bg-surface-raised text-fg-muted",
      )}
    >
      {selected && multi ? <Check className="h-4 w-4" strokeWidth={3} /> : String.fromCharCode(65 + i)}
    </span>
  );
}

const stemCls = "mb-3 text-[18px] font-semibold leading-snug";

export function QuestionRenderer({ q, response, onChange, idPrefix, disabled }: { q: QuestionView; response: ItemResponse | null; onChange: OnChange; idPrefix: string; disabled?: boolean }) {
  const t = useT();
  switch (q.type) {
    case "single": {
      const choice = response && "choice" in response ? response.choice : undefined;
      return (
        <fieldset className="flex flex-col gap-2">
          <legend className={stemCls}>{q.stem}</legend>
          {q.options.map((o, i) => (
            <label key={o.id} className={optionRow(choice === o.id, disabled)}>
              <input type="radio" name={`${idPrefix}-single`} className="sr-only" checked={choice === o.id} disabled={disabled} onChange={() => onChange({ choice: o.id })} />
              <Key selected={choice === o.id} i={i} />
              <span className="min-w-0">{o.text}</span>
            </label>
          ))}
        </fieldset>
      );
    }
    case "multi": {
      const chosen = response && "choices" in response ? response.choices : [];
      return (
        <fieldset className="flex flex-col gap-2">
          <legend className={stemCls}>{q.stem}</legend>
          {q.choose && <p className="-mt-1 mb-2 font-mono text-caption text-fg-muted">{t("exam.chooseN", { n: q.choose, picked: chosen.length })}</p>}
          {q.options.map((o, i) => {
            const on = chosen.includes(o.id);
            return (
              <label key={o.id} className={optionRow(on, disabled)}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  disabled={disabled}
                  onChange={() => onChange({ choices: on ? chosen.filter((c) => c !== o.id) : [...chosen, o.id] })}
                />
                <Key selected={on} multi i={i} />
                <span className="min-w-0">{o.text}</span>
              </label>
            );
          })}
        </fieldset>
      );
    }
    case "order": {
      const order = response && "order" in response ? response.order : q.items.map((i) => i.id);
      const items = order.map((id) => q.items.find((i) => i.id === id)!).filter(Boolean);
      const move = (from: number, to: number) => {
        const next = [...order];
        const [x] = next.splice(from, 1);
        next.splice(to, 0, x!);
        onChange({ order: next });
      };
      return (
        <div className="flex flex-col gap-2">
          <p className="text-[18px] font-semibold leading-snug" id={`${idPrefix}-stem`}>
            {q.stem}
          </p>
          <p className="text-small text-fg-muted">{t("exam.orderHint")}</p>
          <ol aria-labelledby={`${idPrefix}-stem`} className="flex flex-col gap-2">
            {items.map((it, i) => (
              <li key={it.id} className="flex items-center gap-2 rounded-tile bg-surface-sunken py-1 pl-3 pr-1 text-body">
                <span aria-hidden className="w-5 font-semibold text-fg-muted">
                  {i + 1}.
                </span>
                <span className="flex-1">{it.text}</span>
                {!disabled && (
                  <>
                    <IconButton label={t("exam.moveUp", { item: it.text })} disabled={i === 0} onClick={() => move(i, i - 1)} className="disabled:opacity-30">
                      <ArrowUp className="h-4 w-4" aria-hidden />
                    </IconButton>
                    <IconButton label={t("exam.moveDown", { item: it.text })} disabled={i === items.length - 1} onClick={() => move(i, i + 1)} className="disabled:opacity-30">
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </IconButton>
                  </>
                )}
              </li>
            ))}
          </ol>
          {!disabled && !(response && "order" in response) && (
            <button type="button" onClick={() => onChange({ order })} className="self-start text-small font-semibold underline">
              {t("exam.keepOrder")}
            </button>
          )}
        </div>
      );
    }
    case "match": {
      const pairs = response && "pairs" in response ? response.pairs : {};
      return (
        <fieldset className="flex flex-col gap-3">
          <legend className={stemCls}>{q.stem}</legend>
          {q.items.map((it) => (
            <div key={it.id} className="grid gap-2 rounded-input bg-surface-raised p-3 sm:grid-cols-[1fr_1fr] sm:items-center shadow-card">
              <label htmlFor={`${idPrefix}-${it.id}`} className="text-small font-semibold">
                {it.text}
              </label>
              <Select id={`${idPrefix}-${it.id}`} value={pairs[it.id] ?? ""} disabled={disabled} onChange={(e) => onChange({ pairs: { ...pairs, [it.id]: e.target.value } })}>
                <option value="">{t("exam.choose")}</option>
                {q.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.text}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </fieldset>
      );
    }
    case "fill": {
      const text = response && "text" in response ? response.text : "";
      return (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-fill`} className="text-[18px] font-semibold leading-snug">
            {q.stem}
          </label>
          <Input id={`${idPrefix}-fill`} value={text} placeholder={q.placeholder} disabled={disabled} autoComplete="off" spellCheck={false} onChange={(e) => onChange({ text: e.target.value }, { debounce: true })} className="max-w-md font-mono" />
        </div>
      );
    }
    case "pbq": {
      const text = response && "text" in response ? response.text : "";
      return (
        <div className="flex flex-col gap-3">
          <p className="text-[18px] font-semibold leading-snug">{q.stem}</p>
          <figure className="overflow-hidden rounded-tile bg-console">
            <figcaption className="bg-white/[0.04] px-3 py-1.5 font-mono text-caption text-console-muted">{q.artifact.title}</figcaption>
            <pre className="max-h-64 overflow-auto p-3 font-mono text-caption leading-relaxed text-console-fg">{q.artifact.content}</pre>
          </figure>
          <label htmlFor={`${idPrefix}-pbq`} className="text-small font-semibold">
            {q.prompt}
          </label>
          <Input id={`${idPrefix}-pbq`} value={text} disabled={disabled} autoComplete="off" spellCheck={false} onChange={(e) => onChange({ text: e.target.value }, { debounce: true })} className="max-w-md font-mono" />
        </div>
      );
    }
    case "code": {
      const code = response && "code" in response ? response.code : q.starter;
      return (
        <div className="flex flex-col gap-2">
          <p className="text-[18px] font-semibold leading-snug">{q.stem}</p>
          <p className="text-small text-fg-muted">{t("exam.codeHint")}</p>
          <div className="dark h-64 overflow-hidden rounded-card bg-surface-sunken">
            <CodeEditor language={q.language} value={code} onChange={(v) => !disabled && onChange({ code: v }, { debounce: true })} dark fontSize={14} label={t("exam.codeLabel")} />
          </div>
        </div>
      );
    }
    case "scenario": {
      const answers = response && "answers" in response ? response.answers : {};
      return (
        <div className="flex flex-col gap-4">
          <p className="rounded-tile bg-brand-primary/5 p-4 text-body leading-relaxed">{q.stem}</p>
          {q.parts.map((p, pi) => (
            <fieldset key={p.id} className="flex flex-col gap-2">
              <legend className="mb-1 text-small font-semibold">
                {pi + 1}. {p.stem}
              </legend>
              {p.options.map((o, i) => (
                <label key={o.id} className={optionRow(answers[p.id] === o.id, disabled)}>
                  <input
                    type="radio"
                    name={`${idPrefix}-${p.id}`}
                    className="sr-only"
                    checked={answers[p.id] === o.id}
                    disabled={disabled}
                    onChange={() => onChange({ answers: { ...answers, [p.id]: o.id } })}
                  />
                  <Key selected={answers[p.id] === o.id} i={i} />
                  <span className="min-w-0">{o.text}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      );
    }
  }
}

/** Readable summary of a response, for result reviews. */
export function describeResponse(q: QuestionView, r: ItemResponse | null): string {
  if (!r) return "—";
  const text = (items: Array<{ id: string; text: string }>, id: string) => items.find((i) => i.id === id)?.text ?? id;
  if (q.type === "single" && "choice" in r) return text(q.options, r.choice);
  if (q.type === "multi" && "choices" in r) return r.choices.map((c) => text(q.options, c)).join("; ") || "—";
  if (q.type === "order" && "order" in r) return r.order.map((c) => text(q.items, c)).join(" → ");
  if (q.type === "match" && "pairs" in r) return q.items.map((i) => `${i.text} → ${r.pairs[i.id] ? text(q.categories, r.pairs[i.id]!) : "—"}`).join("; ");
  if ((q.type === "fill" || q.type === "pbq") && "text" in r) return r.text || "—";
  if (q.type === "code" && "code" in r) return r.code.split("\n").length + " lines of code";
  if (q.type === "scenario" && "answers" in r) return q.parts.map((p, i) => `${i + 1}. ${r.answers[p.id] ? text(p.options, r.answers[p.id]!) : "—"}`).join("  ");
  return "—";
}

export function isAnswered(r: ItemResponse | null): boolean {
  if (!r) return false;
  if ("choices" in r) return r.choices.length > 0;
  if ("text" in r) return r.text.trim().length > 0;
  if ("code" in r) return r.code.trim().length > 0;
  if ("pairs" in r) return Object.values(r.pairs).some(Boolean);
  if ("answers" in r) return Object.values(r.answers).some(Boolean);
  return true;
}

