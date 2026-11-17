"use client";
import * as React from "react";
import { CheckCircle2, EyeOff, Loader2, XCircle } from "lucide-react";
import { cn, useT } from "@cohort/ui";
import type { TestResult } from "@cohort/api-client";
import { explainError } from "./explain-error";

export type RunState =
  | { kind: "idle" }
  | { kind: "loading-runtime"; lang: string }
  | { kind: "running" }
  | { kind: "queued"; seconds: number }
  | { kind: "grading" }
  | { kind: "done"; tests: TestResult[]; mode: "run" | "submit"; stderr?: string }
  | { kind: "error"; message: string };

function TestRow({ r }: { r: TestResult }) {
  const t = useT();
  const plain = explainError(r.error);
  return (
    <li className="rounded-input border-2 border-ink bg-surface-base">
      <details open={!r.passed && !r.hidden}>
        <summary className="flex min-h-touch cursor-pointer list-none items-center gap-2 px-3 text-small">
          {r.passed ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-status-success" aria-hidden />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-status-danger" aria-hidden />
          )}
          <span className="sr-only">{r.passed ? "Passed:" : "Failed:"}</span>
          <span className="flex-1 truncate font-medium text-fg">
            {r.hidden && <EyeOff className="mr-1 inline h-3.5 w-3.5 text-fg-muted" aria-label={t("workspace.hiddenTest")} />}
            {r.name}
          </span>
          <span className="text-caption text-fg-muted">{t("workspace.runtime", { ms: r.runtime_ms })}</span>
        </summary>
        {!r.hidden && (
          <div className="flex flex-col gap-2 border-t-2 border-ink px-3 py-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <p className="text-caption text-fg-muted">{t("workspace.expected")}</p>
                <pre className="overflow-x-auto rounded-input bg-surface-sunken p-2 font-mono text-caption text-fg">{r.expected || " "}</pre>
              </div>
              <div>
                <p className="text-caption text-fg-muted">{t("workspace.actual")}</p>
                <pre className={cn("overflow-x-auto rounded-input bg-surface-sunken p-2 font-mono text-caption", r.passed ? "text-fg" : "text-status-danger")}>
                  {r.actual || " "}
                </pre>
              </div>
            </div>
            {r.error && (
              <div>
                <pre className="max-h-40 overflow-auto rounded-input bg-surface-sunken p-2 font-mono text-caption text-status-danger">{r.error}</pre>
                {plain && <p className="mt-1 text-small text-fg">{plain}</p>}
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
  const liveRef = React.useRef<HTMLDivElement>(null);

  if (state.kind === "idle") return <p className="p-3 text-small text-fg-muted">{t("workspace.runFirst")}</p>;
  if (state.kind === "loading-runtime" || state.kind === "running" || state.kind === "queued" || state.kind === "grading")
    return (
      <p role="status" className="flex items-center gap-2 p-3 text-small text-fg">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        {state.kind === "loading-runtime"
          ? t("workspace.loadingRunner", { lang: state.lang })
          : state.kind === "queued"
            ? t("workspace.queued", { s: state.seconds })
            : state.kind === "grading"
              ? t("workspace.grading")
              : t("common.loading")}
      </p>
    );
  if (state.kind === "error")
    return (
      <p role="alert" className="p-3 text-small text-status-danger">
        {state.message}
      </p>
    );

  const passed = state.tests.filter((r) => r.passed).length;
  const all = passed === state.tests.length && state.tests.length > 0;
  const plain = explainError(state.stderr);
  return (
    <div ref={liveRef} className="flex flex-col gap-2 p-3">
      <p role="status" className={cn("flex items-center gap-2 text-small font-semibold", all ? "text-status-success" : "text-fg")}>
        {all ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : null}
        {all && state.mode === "run" ? t("workspace.allPassed") : t("workspace.passedCount", { passed, total: state.tests.length })}
      </p>
      {state.stderr && (
        <div>
          <pre className="max-h-40 overflow-auto rounded-input bg-surface-sunken p-2 font-mono text-caption text-status-danger">{state.stderr}</pre>
          {plain && <p className="mt-1 text-small text-fg">{plain}</p>}
        </div>
      )}
      <ul className="flex flex-col gap-2" aria-label={t("workspace.tests")}>
        {state.tests.map((r) => (
          <TestRow key={r.test_id} r={r} />
        ))}
      </ul>
    </div>
  );
}
