"""Walk the whole learner app like a student would and capture what it looks like.

For every screen it can reach (it signs in with the demo account, then follows in-app links),
it saves a full-page screenshot on a phone (390x844) and a desktop (1440x900) and records
UX problems a script can measure:

  - horizontal overflow on the phone (content wider than the screen)
  - tap targets smaller than 44x44 px (WCAG 2.5.5 / Apple HIG)
  - text smaller than 12 px
  - console errors and failed page loads

Usage:
  python tools/ux-crawl/crawl.py [--base http://localhost:3000] [--out tools/ux-crawl/out] [--label before]
                                 [--per-pattern 2] [--max 80] [--only mobile|desktop]

Writes <out>/<label>/{mobile,desktop}/<slug>.png and <out>/<label>/report.json + report.md.
Needs: pip install playwright && python -m playwright install chromium
"""
from __future__ import annotations

import argparse
import json
import re
import time
from collections import deque
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

PUBLIC_START = ["/welcome", "/login", "/signup", "/reset-password", "/legal", "/verify"]
SIGNED_IN_START = ["/", "/onboarding", "/achievements", "/achievements/badges",
                   "/achievements/leaderboard", "/achievements/certificates", "/projects",
                   "/readiness", "/billing", "/settings", "/preferences", "/offline"]
DEMO_PHONE = "0241234567"
DEMO_PASSWORD = "demo-password"

VIEWPORTS = {
    "mobile": dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True),
    "desktop": dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1),
}

MEASURE_JS = r"""
() => {
  const vw = document.documentElement.clientWidth;
  const out = { overflowX: document.documentElement.scrollWidth - vw, smallTargets: [], tinyText: 0, wideEls: [] };
  const seen = new Set();
  for (const el of document.querySelectorAll('a[href], button, input, select, textarea, [role=button], [role=tab], [role=link]')) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (el.closest('p, li') && el.tagName === 'A' && cs.display === 'inline') continue; // inline text links are exempt
    if (r.width < 44 || r.height < 44) {
      const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      const key = label + Math.round(r.width) + 'x' + Math.round(r.height);
      if (!seen.has(key)) { seen.add(key); out.smallTargets.push(`${label} (${Math.round(r.width)}x${Math.round(r.height)})`); }
    }
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n; while ((n = walker.nextNode())) {
    if (!n.textContent.trim() || !n.parentElement) continue;
    const fs = parseFloat(getComputedStyle(n.parentElement).fontSize);
    if (fs < 12) out.tinyText++;
  }
  if (out.overflowX > 1) {
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && r.width > 0) { out.wideEls.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 3).join('.') : '')); if (out.wideEls.length > 5) break; }
    }
  }
  out.title = document.title;
  out.h1 = (document.querySelector('h1')?.textContent || '').trim().slice(0, 80);
  out.links = [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))];
  return out;
}
"""


def pattern_of(path: str) -> str:
    """Collapse ids so /learn/python/l1/m2 and /learn/sql/l3/m9 count as the same screen."""
    parts = [p for p in path.split("/") if p]
    if not parts:
        return "/"
    fixed = {"learn": 1, "units": 1, "exams": 1, "community": 2, "u": 1, "verify": 1}
    keep = fixed.get(parts[0])
    if keep is not None and len(parts) > keep:
        return "/" + "/".join(parts[:keep] + [":id"] * (len(parts) - keep))
    return "/" + "/".join(re.sub(r"^[0-9a-f-]{6,}$|^\d+$", ":id", p) for p in parts)


def slugify(path: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", path).strip("-")
    return s or "home"


def sign_in(page, base: str) -> bool:
    page.goto(base + "/login", wait_until="networkidle")
    page.fill("#contact", DEMO_PHONE)
    page.fill("#password", DEMO_PASSWORD)
    page.click("button[type=submit]")
    try:
        page.wait_for_url(lambda u: "/login" not in u, timeout=15000)
        return True
    except Exception:
        return False


HIDE_DEV = "nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; }"


def settle(page):
    try:
        page.add_style_tag(content=HIDE_DEV)
    except Exception:
        pass
    try:
        page.wait_for_load_state("networkidle", timeout=8000)
    except Exception:
        pass
    page.evaluate("document.fonts && document.fonts.ready")
    time.sleep(1.5)


def crawl(base: str, out: Path, kind: str, per_pattern: int, max_pages: int, paths: list[str] | None = None, dark: bool = False) -> list[dict]:
    shots = out / kind
    shots.mkdir(parents=True, exist_ok=True)
    results: list[dict] = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(**VIEWPORTS[kind], reduced_motion="reduce", color_scheme="dark" if dark else "light")
        if dark:  # the app reads its theme from localStorage before first paint
            ctx.add_init_script("localStorage.setItem('cohort-prefs', JSON.stringify({theme: 'dark'}))")
        page = ctx.new_page()
        errors: list[str] = []
        page.on("console", lambda m: m.type == "error" and errors.append(m.text[:200]))
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))

        def visit(path: str, phase: str):
            errors.clear()
            try:
                resp = page.goto(base + path, wait_until="domcontentloaded", timeout=45000)
                settle(page)
                status = resp.status if resp else None
            except Exception as e:
                results.append(dict(path=path, phase=phase, error=str(e)[:200]))
                return []
            final = urlparse(page.url).path
            m = page.evaluate(MEASURE_JS)
            name = f"{phase}-{slugify(path)}"
            page.screenshot(path=str(shots / f"{name}.png"), full_page=True)
            # Data that loads late (quests, charts) can widen the page after the first measure.
            late = page.evaluate(MEASURE_JS)
            if late["overflowX"] > m["overflowX"]:
                m["overflowX"], m["wideEls"] = late["overflowX"], late["wideEls"]
            results.append(dict(path=path, final=final, phase=phase, status=status, shot=f"{kind}/{name}.png",
                                title=m["title"], h1=m["h1"], overflowX=m["overflowX"], wideEls=m["wideEls"],
                                smallTargets=m["smallTargets"], tinyText=m["tinyText"], consoleErrors=list(errors)))
            return m["links"]

        def bfs(starts: list[str], phase: str):
            seen_paths: set[str] = set()
            count: dict[str, int] = {}
            q = deque(starts)
            while q and len(results) < max_pages:
                path = q.popleft().split("#")[0].split("?")[0] or "/"
                if path in seen_paths or not path.startswith("/") or path.startswith("/api") or path.startswith("/vendor"):
                    continue
                if phase == "in" and path in ("/login", "/signup", "/reset-password", "/welcome", "/legal"):
                    continue
                pat = pattern_of(path)
                if count.get(pat, 0) >= per_pattern:
                    continue
                seen_paths.add(path)
                count[pat] = count.get(pat, 0) + 1
                for href in visit(path, phase):
                    u = urlparse(href)
                    if u.netloc and base.find(u.netloc) < 0:
                        continue
                    q.append(u.path)

        if paths:  # quick spot check: public paths first, then sign in for the rest
            pub = [x for x in paths if x in PUBLIC_START]
            for x in pub:
                visit(x, "out")
            if len(pub) < len(paths):
                sign_in(page, base)
                for x in paths:
                    if x not in pub:
                        visit(x, "in")
            browser.close()
            return results
        bfs(PUBLIC_START, "out")
        ok = sign_in(page, base)
        results.append(dict(path="(sign in)", phase="in", ok=ok, landed=urlparse(page.url).path))
        bfs(SIGNED_IN_START, "in")
        browser.close()
    return results


def write_report(out: Path, data: dict):
    (out / "report.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
    lines = ["# UX crawl report", ""]
    for kind, rows in data.items():
        lines += [f"## {kind}", "", "| Path | H1 | Overflow px | Small targets | Tiny text | Console errors |", "|---|---|---|---|---|---|"]
        for r in rows:
            if "overflowX" not in r:
                lines.append(f"| {r['path']} | {r.get('error') or r.get('landed', '')} | | | | |")
                continue
            lines.append(f"| {r['path']} | {r['h1']} | {r['overflowX'] if r['overflowX'] > 1 else ''} | {len(r['smallTargets'])} | {r['tinyText']} | {len(r['consoleErrors'])} |")
        lines.append("")
    (out / "report.md").write_text("\n".join(lines), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3000")
    ap.add_argument("--out", default=str(Path(__file__).parent / "out"))
    ap.add_argument("--label", default="before")
    ap.add_argument("--per-pattern", type=int, default=2)
    ap.add_argument("--max", type=int, default=80)
    ap.add_argument("--only", choices=list(VIEWPORTS))
    ap.add_argument("--dark", action="store_true", help="screenshot in dark mode")
    ap.add_argument("--paths", help="comma-separated paths to snap instead of crawling, e.g. /,/learn/cybersecurity")
    a = ap.parse_args()
    out = Path(a.out) / a.label
    data = {}
    for kind in ([a.only] if a.only else list(VIEWPORTS)):
        print(f"[{kind}] crawling {a.base} ...", flush=True)
        data[kind] = crawl(a.base, out, kind, a.per_pattern, a.max, a.paths.split(",") if a.paths else None, a.dark)
        print(f"[{kind}] {len(data[kind])} entries", flush=True)
    write_report(out, data)
    print(f"report: {out / 'report.md'}")


if __name__ == "__main__":
    main()
