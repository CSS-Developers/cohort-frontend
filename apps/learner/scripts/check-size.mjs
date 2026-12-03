// Fails when any page's first-load JavaScript is over budget (§15.1, §21.3: under 250 KB compressed).
// Run after `next build`: node scripts/check-size.mjs [budgetKB]
// First load = the shared runtime + every layout above the page + the page itself, gzip-compressed,
// counted the same way as the "First Load JS" column that `next build` prints.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const budget = Number(process.argv[2] ?? 250) * 1000;
const next = join(process.cwd(), ".next");
const app = JSON.parse(readFileSync(join(next, "app-build-manifest.json"), "utf8")).pages;
const root = JSON.parse(readFileSync(join(next, "build-manifest.json"), "utf8")).rootMainFiles ?? [];

const sizes = new Map();
const gz = (file) => {
  if (!sizes.has(file)) sizes.set(file, gzipSync(readFileSync(join(next, file)), { level: 9 }).length);
  return sizes.get(file);
};

// "/(main)/billing/page" → layouts "/layout", "/(main)/layout"
const layoutsAbove = (page) => {
  const parts = page.split("/").slice(1, -1);
  return ["/layout", ...parts.map((_, i) => `/${parts.slice(0, i + 1).join("/")}/layout`)].filter((k) => app[k]);
};

const rows = Object.keys(app)
  .filter((k) => k.endsWith("/page"))
  .map((page) => {
    const files = new Set([...root, ...layoutsAbove(page).flatMap((l) => app[l]), ...app[page]].filter((f) => f.endsWith(".js")));
    const bytes = [...files].reduce((sum, f) => sum + gz(f), 0);
    return { page: page.replace(/\/page$/, "") || "/", bytes };
  })
  .sort((a, b) => b.bytes - a.bytes);

const kb = (b) => `${(b / 1000).toFixed(1)} kB`;
for (const r of rows.slice(0, 8)) console.log(`${kb(r.bytes).padStart(9)}  ${r.page}`);
const over = rows.filter((r) => r.bytes > budget);
if (over.length) {
  console.error(`\n${over.length} page(s) over the ${kb(budget)} first-load budget: ${over.map((r) => r.page).join(", ")}`);
  process.exit(1);
}
console.log(`\nAll ${rows.length} pages are within the ${kb(budget)} first-load budget (largest: ${kb(rows[0]?.bytes ?? 0)}).`);
