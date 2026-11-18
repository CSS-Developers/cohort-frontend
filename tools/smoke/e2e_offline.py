import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get("LEARNER_URL", "http://localhost:3000")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 800})
        page = await ctx.new_page()
        await page.goto(BASE + "/")
        await page.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller !== null || new Promise(r => navigator.serviceWorker.ready.then(() => r(true)))")
        await page.reload()
        await page.goto(BASE + "/learn/cybersecurity/lvl-1/mod-1")
        await page.get_by_text("saved for offline reading").wait_for(timeout=15000)
        await page.wait_for_timeout(2500)
        await ctx.set_offline(True)
        await page.goto(BASE + "/units/u-101")
        await page.get_by_role("heading", name="How data moves: packets and ports").wait_for(timeout=15000)
        await page.get_by_text("You're offline").first.wait_for()
        await page.screenshot(path="shots/phone-offline-lesson.png")
        print("offline lesson ok")
        await page.goto(BASE + "/projects")
        await page.get_by_text("This page isn").wait_for(); print("offline fallback ok")
        await b.close()
asyncio.run(main())
