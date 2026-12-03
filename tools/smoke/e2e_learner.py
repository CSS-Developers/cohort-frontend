import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get("LEARNER_URL", "http://localhost:3000")
OUT = "shots"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        errors = []
        for name, vp in [("desk", {"width": 1366, "height": 860}), ("phone", {"width": 360, "height": 740})]:
            ctx = await b.new_context(viewport=vp)
            page = await ctx.new_page()
            page.on("console", lambda m: m.type == "error" and errors.append(f"{name}: {m.text}"))
            page.on("pageerror", lambda e: errors.append(f"{name} pageerror: {e}"))
            await page.goto(BASE + "/")
            await page.get_by_role("link", name="Start", exact=True).wait_for(timeout=15000)
            await page.screenshot(path=f"{OUT}/{name}-home.png", full_page=True)
            await page.goto(BASE + "/learn/cybersecurity")
            # The path has a phone copy and a desktop copy; wait for whichever is visible.
            await page.locator("text=Linux command line >> visible=true").first.wait_for()
            await page.screenshot(path=f"{OUT}/{name}-trackmap.png", full_page=True)
            await page.goto(BASE + "/learn/cybersecurity/lvl-1/mod-2")
            await page.get_by_text("Count failed logins").wait_for()
            await page.screenshot(path=f"{OUT}/{name}-module.png", full_page=True)
            await ctx.close()
        print("\n".join(errors) or "no console errors")
        await b.close()
        if errors:
            sys.exit(1)

asyncio.run(main())
