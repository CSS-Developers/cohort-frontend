import asyncio, json
from playwright.async_api import async_playwright
AXE = open("node_modules/axe-core/axe.min.js").read()
PAGES = [("http://localhost:3000/", "Continue"), ("http://localhost:3000/learn/cybersecurity", "Networking basics"),
         ("http://localhost:3000/learn/cybersecurity/lvl-1/mod-1", "Spot the risky ports"), ("http://localhost:3000/units/u-101", "Check your understanding"),
         ("http://localhost:3000/units/u-102", "Show a hint"), ("http://localhost:3000/units/u-103", "Start lab"), ("http://localhost:3000/preferences", "Preferences"),
         ("http://localhost:3001/mentor", "Kofi"), ("http://localhost:3001/mentor/review/ps-2", "Rubric"), ("http://localhost:3001/admin/users", "Ama"),
         ("http://localhost:3001/admin/content/cms-2", "Hidden tests"), ("http://localhost:3001/admin/content/cms-4", "Options"), ("http://localhost:3001/admin/content/coverage", "Gap")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for dark in (False, True):
            ctx = await b.new_context(viewport={"width": 1280, "height": 800}, color_scheme="dark" if dark else "light")
            page = await ctx.new_page()
            for url, wait in PAGES:
                await page.goto(url)
                await page.get_by_text(wait).first.wait_for(timeout=20000)
                await page.wait_for_timeout(600)
                await page.add_script_tag(content=AXE)
                res = await page.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']}).then(r => r.violations.filter(v => ['serious','critical'].includes(v.impact)).map(v => ({id: v.id, n: v.nodes.length, t: v.nodes.slice(0,2).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary||'').slice(0,160))})))")
                if res: print(("DARK " if dark else "") + url, json.dumps(res, indent=1))
            await ctx.close()
        print("axe done")
        await b.close()
asyncio.run(main())
