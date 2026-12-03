"""WCAG 2.2 AA check (axe-core) on the redesigned learner screens, signed in, light and dark,
phone (390px) and laptop (1440px). Reports serious and critical issues; exits 1 if there are any.

Usage (from the repo root, with `pnpm dev` running):
  python tools/ux-crawl/axe_signed_in.py [--base http://localhost:3000] [--paths /,/learn/cybersecurity]
"""
import argparse
import glob
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
from crawl import HIDE_DEV, sign_in  # noqa: E402

AXE = open(
    (glob.glob("node_modules/axe-core/axe.min.js") + glob.glob("node_modules/.pnpm/axe-core@*/node_modules/axe-core/axe.min.js"))[0],
    encoding="utf8",
).read()
DEFAULT = ["/welcome", "/signup", "/", "/learn/cybersecurity", "/units/u-201", "/units/u-102", "/achievements", "/projects", "/settings"]
RUN = (
    "axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}).then(r => r.violations"
    ".filter(v => ['serious','critical'].includes(v.impact))"
    ".map(v => ({id: v.id, n: v.nodes.length, t: v.nodes.slice(0,3).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary||'').slice(0,160))})))"
)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3000")
    ap.add_argument("--paths")
    a = ap.parse_args()
    paths = a.paths.split(",") if a.paths else DEFAULT
    total = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for width in (390, 1440):
            for scheme in ("light", "dark"):
                ctx = b.new_context(viewport={"width": width, "height": 860}, color_scheme=scheme, reduced_motion="reduce")
                ctx.add_init_script(f"localStorage.setItem('cohort-prefs', JSON.stringify({{theme: '{scheme}'}}))")
                page = ctx.new_page()
                sign_in(page, a.base)
                for path in paths:
                    page.goto(a.base + path, wait_until="domcontentloaded", timeout=60000)
                    time.sleep(2.5)
                    page.add_style_tag(content=HIDE_DEV)
                    page.add_script_tag(content=AXE)
                    res = page.evaluate(RUN)
                    if res:
                        total += sum(r["n"] for r in res)
                        print(scheme, width, path, json.dumps(res, ensure_ascii=False))
                ctx.close()
        b.close()
    print("serious/critical nodes:", total)
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
