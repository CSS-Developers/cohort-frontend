"""Screenshot pages at a given width (default 1920x1080), signed in, dark or light.

Usage: python tools/ux-crawl/snap_wide.py --out out/wide1920 [--dark] /welcome /community/t/th-1 ...
Paths before sign-in: prefix with "pub:" (e.g. pub:/welcome).
"""
import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
from crawl import settle, sign_in, slugify  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3000")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--out", default=str(Path(__file__).parent / "out" / "wide1920"))
    ap.add_argument("--dark", action="store_true")
    ap.add_argument("paths", nargs="+")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": a.width, "height": a.height}, reduced_motion="reduce", color_scheme="dark" if a.dark else "light")
        if a.dark:
            ctx.add_init_script("localStorage.setItem('cohort-prefs', JSON.stringify({theme: 'dark'}))")
        page = ctx.new_page()
        pub = [x[4:] for x in a.paths if x.startswith("pub:")]
        rest = [x for x in a.paths if not x.startswith("pub:")]
        for path in pub:
            page.goto(a.base + path, wait_until="domcontentloaded")
            settle(page)
            page.screenshot(path=str(out / f"pub-{slugify(path)}.png"))
        if rest and sign_in(page, a.base):
            for path in rest:
                page.goto(a.base + path, wait_until="domcontentloaded")
                settle(page)
                page.screenshot(path=str(out / f"in-{slugify(path)}.png"))
        b.close()
    print("saved to", out)


if __name__ == "__main__":
    main()
