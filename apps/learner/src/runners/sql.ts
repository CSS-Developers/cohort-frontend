"use client";
/** SQL "Run" with sql.js, SQLite compiled to WebAssembly and self-hosted in /vendor (§14.2). */

interface SqlJsDatabase {
  run(sql: string): void;
  exec(sql: string): Array<{ columns: string[]; values: unknown[][] }>;
  close(): void;
}
interface SqlJsStatic {
  Database: new () => SqlJsDatabase;
}
declare global {
  interface Window {
    initSqlJs?: (cfg: { locateFile: (f: string) => string }) => Promise<SqlJsStatic>;
  }
}

let sqlPromise: Promise<SqlJsStatic> | null = null;

export function loadSql(): Promise<SqlJsStatic> {
  if (sqlPromise) return sqlPromise;
  sqlPromise = new Promise<SqlJsStatic>((resolve, reject) => {
    const boot = () => window.initSqlJs!({ locateFile: (f) => `/vendor/sqljs/${f}` }).then(resolve, reject);
    if (typeof window.initSqlJs === "function") return void boot();
    const s = document.createElement("script");
    s.src = "/vendor/sqljs/sql-wasm.js";
    s.async = true;
    s.onload = boot;
    s.onerror = () => {
      sqlPromise = null;
      reject(new Error("Couldn't load the SQL engine. Check your connection."));
    };
    document.head.appendChild(s);
  });
  return sqlPromise;
}

export async function runSql(setup: string, query: string): Promise<{ stdout: string; stderr: string; ms: number }> {
  const SQL = await loadSql();
  const db = new SQL.Database();
  const t0 = performance.now();
  try {
    if (setup) db.run(setup);
    const res = db.exec(query);
    const last = res[res.length - 1];
    const stdout = last ? last.values.map((row) => row.map((v) => (v === null ? "NULL" : String(v))).join("|")).join("\n") : "";
    return { stdout, stderr: "", ms: Math.round(performance.now() - t0) };
  } catch (e) {
    return { stdout: "", stderr: (e as Error).message, ms: Math.round(performance.now() - t0) };
  } finally {
    db.close();
  }
}
