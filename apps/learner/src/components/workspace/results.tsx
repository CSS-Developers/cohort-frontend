"use client";
/*
 * Run and submit output, Build Mode: a dark test-runner console in both themes. Each test prints as
 * a PASS or FAIL line with its runtime; failing tests open to show expected and actual output and a
 * plain-language reading of the error. Lines print one by one on each run.
 */
import * as React from "react";
import { ChevronRight, EyeOff, Loader2 } from "lucide-react";
import { cn, useT } from "@cohort/ui";
import type { TestResult } from "@cohort/api-client";
import { stagger } from "@/components/motion";
import { explainError } from "./explain-error";

export type RunState =
  | { kind: "idle" }
  | { kind: "loading-runtime"; lang: string }
  | { kind: "running" }
  | { kind: "queued"; seconds: number }
  | { kind: "grading" }
  | { kind: "done"; tests: TestResult[]; mode: "run" | "submit"; stderr?: string }
  | { kind: "error"; message: string };

function Out({ label, children, bad }: { label: string; children?: string; bad?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-caption text-console-muted">{label}</p>
      <pre className={cn("mt-1 overflow-x-auto rounded-input bg-white/[0.05] p-2 text-caption", bad ? "text-console-fail" : "text-console-fg")}>{children || " "}</pre>
    </div>
  );
}

function TestRow({ r, i }: { r: TestResult; i: number }) {
  const t = useT();
  const plain = explainError(r.error);
  return (
    <li className="print-line" style={stagger(i)}>
      <details open={!r.passed && !r.hidden} className="group">
        <summary className="flex min-h-touch cursor-pointer list-none items-center gap-3 rounded-input px-2 hover:bg-white/[0.04]">
          <span className={cn("w-10 shrink-0 font-semibold", r.passed ? "text-console-pass" : "text-console-fail")}>{r.passed ? "PASS" : "FAIL"}</span>
          <span className="min-w-0 flex-1 truncate text-console-fg">
            {r.hidden && <EyeOff className="mr-1.5 inline h-3.5 w-3.5 text-console-muted" aria-label={t("workspace.hiddenTest")} />}
            {r.name}
          </span>
          <span className="shrink-0 text-caption text-console-muted">{t("workspace.runtime", { ms: r.runtime_ms })}</span>
          {!r.hidden && <ChevronRight className="h-4 w-4 shrink-0 text-console-muted transition-transform group-open:rotate-90" aria-hidden />}
        </summary>
        {!r.hidden && (
          <div className="flex flex-col gap-2 px-2 pb-3 pt-1 sm:pl-[4.25rem]">
            <div className="grid gap-2 sm:grid-cols-2">
              <Out label={t("workspace.expected")}>{r.expected}</Out>
              <Out label={t("workspace.actual")} bad={!r.passed}>
                {r.actual}
              </Out>
            </div>
            {r.error && (
              <div>
                <pre className="max-h-40 overflow-auto rounded-input bg-white/[0.05] p-2 text-caption text-console-fail">{r.error}</pre>
                {plain && <p className="mt-1.5 font-sans text-small text-console-fg">{plain}</p>}
              </div>
            )}
          </div>
        )}
      </details>
    </li>
  );
}

export function Results({ state }: { state: RunState }) {
  const t = useT();

  const shell = (children: React.ReactNode) => <div className="min-h-full bg-console p-3 font-mono text-small text-console-fg">{children}</div>;

  if (state.kind === "idle")
    return shell(
      <p className="text-console-muted">
        <span className="text-console-accent">$</span> {t("workspace.runFirst")}
        <span aria-hidden className="caret-blink ml-1 inline-block h-4 w-2 translate-y-0.5 bg-console-muted" />
      </p>,
    );
  if (state.kind === "loading-runtime" || state.kind === "running" || state.kind === "queued" || state.kind === "grading")
    return shell(
      <p role="status" className="flex items-center gap-2 text-console-fg">
        <Loader2 className="h-4 w-4 animate-spin text-console-accent" aria-hidden />
        {state.kind === "loading-runtime"
          ? t("workspace.loadingRunner", { lang: state.lang })
          : state.kind === "queued"
            ? t("workspace.queued", { s: state.seconds })
            : state.kind === "grading"
              ? t("workspace.grading")
              : t("common.loading")}
      </p>,
    );
  if (state.kind === "error")
    return shell(
      <p role="alert" className="text-console-fail">
        {state.message}
      </p>,
    );

  const passed = state.tests.filter((r) => r.passed).length;
  const all = passed === state.tests.length && state.tests.length > 0;
  const plain = explainError(state.stderr);
  return shell(
    <div className="flex flex-col gap-2">
      <p className="text-console-muted">
        <span className="text-console-accent">$</span> {state.mode === "submit" ? "cohort submit" : "cohort run"}
      </p>
      {state.stderr && (
        <div>
          <pre className="max-h-40 overflow-auto rounded-input bg-white/[0.05] p-2 text-caption text-console-fail">{state.stderr}</pre>
          {plain && <p className="mt-1 font-sans text-small text-console-fg">{plain}</p>}
        </div>
      )}
      <ul className="flex flex-col" aria-label={t("workspace.tests")}>
        {state.tests.map((r, i) => (
          <TestRow key={r.test_id} r={r} i={i} />
        ))}
      </ul>
      <p role="status" className={cn("print-line mt-1 font-semibold", all ? "text-console-pass" : "text-console-fg")} style={stagger(state.tests.length)}>
        {all && state.mode === "run" ? t("workspace.allPassed") : t("workspace.passedCount", { passed, total: state.tests.length })}
      </p>
    </div>,
  );
}
