"""Space audit: how much of the available width each page actually uses on a wide screen.

For every page it measures the main area's width and the union of the visible content boxes inside
it (rail included when the page fills it), then reports the share of width used and the empty
gutters left and right. Pages under ~75% are candidates for a wider layout or a side panel.

Usage: python tools/ux-crawl/space_audit.py [--base http://localhost:3000] [--width 1440]
"""
import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
from crawl import settle, sign_in  # noqa: E402

PAGES = [
    "/", "/learn/cybersecurity", "/learn/cybersecurity/lvl-1/mod-1", "/learn/cybersecurity/lvl-1/mod-2",
    "/units/u-201", "/units/u-202", "/units/u-103", "/exams/bp-mock-sec",
    "/achievements", "/achievements/badges", "/achievements/leaderboard", "/achievements/certificates",
    "/projects", "/readiness", "/community/m/mod-1", "/community/t/th-1", "/billing", "/settings",
    "/onboarding", "/offline", "/u/abena", "/verify",
]
PUBLIC = ["/welcome", "/login", "/signup", "/legal", "/verify"]

MEASURE = """() => {
  const main = document.querySelector('main#main') || document.querySelector('main');
  if (!main) return null;
  const mb = main.getBoundingClientRect();
  let l = Infinity, r = -Infinity;
  const walk = (el, depth) => {
    for (const c of el.children) {
      const b = c.getBoundingClientRect();
      const st = getComputedStyle(c);
      if (b.width < 2 || b.height < 2 || st.visibility === 'hidden' || st.display === 'none') continue;
      // A wrapper as wide as main says nothing; look inside it.
      if (b.width >= mb.width - 2 && depth < 6) { walk(c, depth + 1); continue; }
      l = Math.min(l, b.left); r = Math.max(r, b.right);
    }
  };
  walk(main, 0);
  const rail = document.querySelector('aside[aria-label] > div[class*="flex-col"]');
  const railUsed = rail && rail.children.length > 0;
  return { mainW: Math.round(mb.width), used: Math.round(Math.max(0, r - l)), left: Math.round(l - mb.left), right: Math.round(mb.right - r), rail: !!railUsed, h1: document.querySelector('h1')?.textContent?.slice(0, 40) || '' };
}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3000")
    ap.add_argument("--width", type=int, default=1440)
    a = ap.parse_args()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": a.width, "height": 900}, reduced_motion="reduce")
        page = ctx.new_page()
        print(f"{'path':42} {'main':>5} {'used':>5} {'%':>4} {'gutL':>5} {'gutR':>5} rail")
        for path in PUBLIC:
            page.goto(a.base + path, wait_until="domcontentloaded")
            settle(page)
            m = page.evaluate(MEASURE)
            if m:
                pct = round(100 * m["used"] / max(1, a.width))
                print(f"{'(public) ' + path:42} {a.width:>5} {m['used']:>5} {pct:>4} {m['left']:>5} {m['right']:>5}{'  <-- wasteful' if pct < 75 else ''}")
        if not sign_in(page, a.base):
            print("sign-in failed")
            return
        print(f"{'path':42} {'main':>5} {'used':>5} {'%':>4} {'gutL':>5} {'gutR':>5} rail")
        for path in PAGES:
            try:
                page.goto(a.base + path, wait_until="domcontentloaded")
                settle(page)
                m = page.evaluate(MEASURE)
            except Exception as e:  # noqa: BLE001
                print(f"{path:42} error {e}")
                continue
            if not m:
                print(f"{path:42} no main")
                continue
            # Share of the whole screen minus the fixed nav (and rail when the page fills it).
            pct = round(100 * m["used"] / max(1, m["mainW"]))
            flag = "  <-- wasteful" if pct < 75 else ""
            print(f"{path:42} {m['mainW']:>5} {m['used']:>5} {pct:>4} {m['left']:>5} {m['right']:>5} {'yes' if m['rail'] else 'no ':3}{flag}")
        b.close()


if __name__ == "__main__":
    main()
