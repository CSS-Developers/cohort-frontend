// Self-hosts the in-browser runtimes in public/vendor (§14.2, §21.3):
// sql.js (SQLite/WebAssembly), Pyodide (Python/WebAssembly) and Monaco.
// Nothing here is loaded until a learner opens a workspace that needs it.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pub = join(process.cwd(), "public", "vendor");

function copy(pkgFile, files, outDir) {
  const dist = dirname(require.resolve(pkgFile));
  const out = join(pub, outDir);
  mkdirSync(out, { recursive: true });
  for (const f of files) cpSync(join(dist, f), join(out, f), { recursive: true });
}

copy("sql.js/dist/sql-wasm.js", ["sql-wasm.js", "sql-wasm.wasm"], "sqljs");
copy("pyodide/package.json", ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"], "pyodide");
if (!existsSync(join(pub, "monaco", "vs", "loader.js"))) {
  const monaco = dirname(require.resolve("monaco-editor/package.json"));
  mkdirSync(join(pub, "monaco"), { recursive: true });
  cpSync(join(monaco, "min", "vs"), join(pub, "monaco", "vs"), { recursive: true });
}
console.log("vendor runtimes copied to public/vendor");
