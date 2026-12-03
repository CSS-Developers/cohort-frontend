// Downloads openapi.yaml from the latest successful CI run on the backend's main branch, then
// regenerates src/generated/schema.ts. Needs the GitHub CLI, logged in with read access.
// Usage: pnpm --filter @cohort/api-client fetch:api
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = process.env.BACKEND_REPO ?? "CSS-Developers/cohort-backend";
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", env: { ...process.env, GH_PROMPT_DISABLED: "1" } }).trim();

const runId = gh("run", "list", "-R", REPO, "--branch", "main", "--status", "success", "--limit", "1", "--json", "databaseId", "--jq", ".[0].databaseId");
if (!runId) throw new Error(`No successful CI run on main in ${REPO}.`);

const dir = mkdtempSync(join(tmpdir(), "cohort-openapi-"));
try {
  gh("run", "download", runId, "-R", REPO, "-n", "openapi", "-D", dir);
  copyFileSync(join(dir, "openapi.yaml"), "openapi/openapi.yaml");
  console.log(`openapi/openapi.yaml updated from ${REPO} run ${runId}.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
execFileSync("pnpm", ["run", "gen:api"], { stdio: "inherit", shell: process.platform === "win32" });
