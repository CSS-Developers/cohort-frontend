"use client";
import type { Language, SampleTest, TestResult } from "@cohort/api-client";
import type { MockGrader } from "@cohort/api-client/mock";
import { pythonRunner } from "./python";
import { jsRunner } from "./javascript";
import { runSql } from "./sql";

/** Languages whose "Run" happens in the browser. Bash and C++ run on Judge0 (§14.2). */
export const BROWSER_LANGUAGES: Language[] = ["python", "javascript", "sql", "html"];
export const runsInBrowser = (l: Language) => BROWSER_LANGUAGES.includes(l);

export function warmRunner(l: Language) {
  if (l === "python") void pythonRunner.warm().catch(() => {});
  if (l === "javascript") void jsRunner.warm().catch(() => {});
}

export const normalise = (s: string) =>
  s
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n+$/, "");

/** HTML checks use DOMParser, which never runs scripts. Test stdin is "selector:<css>", expected "found". */
function checkHtml(code: string, test: SampleTest): TestResult {
  const t0 = performance.now();
  const doc = new DOMParser().parseFromString(code, "text/html");
  const sel = test.stdin.replace(/^selector:/, "");
  let found = false;
  let error: string | undefined;
  try {
    found = !!doc.querySelector(sel);
  } catch {
    error = "Invalid check selector";
  }
  const actual = found ? "found" : "not found";
  return { test_id: test.id, name: test.name, passed: actual === test.expected, expected: test.expected, actual, runtime_ms: Math.round(performance.now() - t0), error };
}

export async function runTests(language: Language, code: string, tests: SampleTest[], sqlSetup?: string): Promise<TestResult[]> {
  const results: TestResult[] = [];
  for (const test of tests) {
    if (language === "html") {
      results.push(checkHtml(code, test));
      continue;
    }
    const r =
      language === "python"
        ? await pythonRunner.run(code, test.stdin)
        : language === "javascript"
          ? await jsRunner.run(code, test.stdin)
          : language === "sql"
            ? await runSql(sqlSetup ?? "", code)
            : null;
    if (!r) throw new Error(`${language} runs on the server`);
    const actual = normalise(r.stdout);
    const expected = normalise(test.expected);
    results.push({
      test_id: test.id,
      name: test.name,
      passed: !r.stderr && actual === expected,
      expected,
      actual,
      runtime_ms: r.ms,
      error: r.stderr || undefined,
    });
  }
  return results;
}

export function registerRunnersAsMockGrader(register: (g: MockGrader) => void) {
  register(({ language, code, tests, sqlSetup }) => runTests(language, code, tests, sqlSetup));
}
