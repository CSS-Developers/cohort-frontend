"""Screenshot staff (admin) app pages. Usage: python tools/ux-crawl/snap_staff.py --out DIR [--dark] [--width 1920] /mentor /admin/users ..."""
import argparse, re
from pathlib import Path
from playwright.sync_api import sync_playwright

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3001")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--out", required=True)
    ap.add_argument("--dark", action="store_true")
    ap.add_argument("--full", action="store_true")
    ap.add_argument("paths", nargs="+")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": a.width, "height": a.height}, reduced_motion="reduce", color_scheme="dark" if a.dark else "light")
        ctx.add_init_script(f"localStorage.setItem('cohort-admin-theme', '{'dark' if a.dark else 'light'}')")
        pg = ctx.new_page()
        for path in a.paths:
            pg.goto(a.base + path, wait_until="networkidle")
            pg.wait_for_timeout(800)
            name = re.sub(r"[^a-z0-9]+", "-", path.lower()).strip("-") or "home"
            pg.screenshot(path=str(out / f"{name}.png"), full_page=a.full)
        b.close()
    print("saved to", out)

if __name__ == "__main__":
    main()
