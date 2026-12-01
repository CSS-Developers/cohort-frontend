# WCAG 2.2 AA check with axe-core in light and dark on desktop and selected narrow screens.
# Reports serious and critical issues only, and exits 1 if there are any.
import asyncio, glob, json, os, sys
from playwright.async_api import async_playwright

AXE_PATH = (glob.glob("node_modules/axe-core/axe.min.js") + glob.glob("node_modules/.pnpm/axe-core@*/node_modules/axe-core/axe.min.js"))[0]
AXE = open(AXE_PATH, encoding="utf8").read()
L = os.environ.get("LEARNER_URL", "http://localhost:3000")
A = os.environ.get("ADMIN_URL", "http://localhost:3001")
PAGES = [L + p for p in ["/welcome", "/login", "/signup", "/", "/learn/cybersecurity", "/learn/cybersecurity/lvl-1/mod-2", "/units/u-101",
                         "/units/u-102", "/readiness", "/projects", "/achievements", "/achievements/badges", "/billing", "/settings",
                         "/community/m/mod-2", "/verify", "/exams/bp-mock-sec"]] + [A + p for p in ["/admin/users", "/mentor", "/admin/content"]]
NARROW_PAGES = [
    L + "/", L + "/learn/cybersecurity", L + "/units/u-101", L + "/billing",
    A + "/admin/users", A + "/admin/content",
]
RULES = "{runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        total = 0
        for width, pages in [(1366, PAGES), (320, NARROW_PAGES)]:
            for scheme in ("light", "dark"):
                ctx = await b.new_context(viewport={"width": width, "height": 860}, color_scheme=scheme)
                page = await ctx.new_page()
                page.set_default_navigation_timeout(60000)
                for url in pages:
                    await page.goto(url)
                    await page.wait_for_timeout(2500)
                    await page.add_script_tag(content=AXE)
                    res = await page.evaluate("axe.run(document, " + RULES + ").then(r => r.violations.filter(v => ['serious','critical'].includes(v.impact)).map(v => ({id: v.id, n: v.nodes.length, t: v.nodes.slice(0,2).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary||'').slice(0,150))})))")
                    if res:
                        total += sum(r["n"] for r in res)
                        print(scheme, width, url, json.dumps(res))
                await ctx.close()
        print("serious/critical nodes:", total)
        await b.close()
        sys.exit(1 if total else 0)

asyncio.run(main())
