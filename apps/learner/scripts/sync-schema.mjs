import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const commit = "3ea3a1a45a096793dd9d45b544b9ec975474e0c0";
if (process.argv.length !== 3) {
  throw new Error("Usage: pnpm api:sync /absolute/path/to/clean/pinned/backend");
}
const backend = resolve(process.argv[2]);
const git = (...args) => execFileSync("git", args, { cwd: backend, encoding: "utf8" }).trim();
if (git("rev-parse", "HEAD") !== commit || git("status", "--porcelain")) {
  throw new Error(`Backend must be clean at ${commit}; use an isolated checkout.`);
}
const args = [
  "run", "--frozen", "python", "manage.py", "spectacular",
  "--validate", "--fail-on-warn", "--format", "openapi-json",
];
const directory = await mkdtemp(join(tmpdir(), "cohort-openapi-"));
try {
  const output = join(directory, "openapi.json");
  execFileSync("uv", [...args, "--file", output], {
    cwd: backend,
    env: { ...process.env, DJANGO_SETTINGS_MODULE: "config.settings.test" },
    stdio: "inherit",
  });
  const schema = await readFile(output);
  JSON.parse(schema);
  const source = {
    repository: "https://github.com/CSS-Developers/cohort-backend",
    branch: "main",
    commit,
    uncommittedChanges: false,
    settings: "config.settings.test",
    exportCommand: "DJANGO_SETTINGS_MODULE=config.settings.test uv " + args.join(" ") + " --file <temporary-output>",
    schemaSha256: createHash("sha256").update(schema).digest("hex"),
  };
  await writeFile(new URL("../src/lib/api/openapi.json", import.meta.url), schema);
  await writeFile(new URL("../src/lib/api/schema-source.json", import.meta.url), JSON.stringify(source, null, 2) + "\n");
  console.log(`Retained canonical schema from ${commit}. Run pnpm api:generate.`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
