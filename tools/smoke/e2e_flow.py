import asyncio, os, sys
from playwright.async_api import async_playwright, expect, expect

BASE = os.environ.get("LEARNER_URL", "http://localhost:3000")
OUT = "shots"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1366, "height": 860})
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errs.append(m.text))

        # Lesson: answer check questions after scrolling to end
        await page.goto(BASE + "/units/u-201")
        await page.get_by_role("heading", name="Reading log files").wait_for()
        await page.get_by_text("Check your understanding").scroll_into_view_if_needed()
        await page.get_by_label("Accepted publickey").check()
        await page.get_by_label("To find brute-force attempts").check()
        await page.get_by_role("button", name="Run checks").click()
        await page.get_by_text("Not quite").first.wait_for()
        await page.get_by_label("Failed password").check()
        await page.get_by_role("button", name="Run checks").click()
        await page.get_by_text("Lesson complete").first.wait_for()
        await page.screenshot(path=f"{OUT}/desk-lesson.png", full_page=True)
        print("lesson ok")

        # Python workspace
        await page.goto(BASE + "/units/u-202")
        await page.get_by_role("button", name="Run").wait_for()
        await page.wait_for_timeout(3000)
        await page.get_by_role("button", name="Run").click()
        await page.get_by_text("tests passed").first.wait_for(timeout=60000)
        await page.screenshot(path=f"{OUT}/desk-workspace-fail.png")
        # write a correct solution through the editor model
        code = "import sys\\ncounts = {}\\nfor line in sys.stdin:\\n    if 'Failed password' in line:\\n        w = line.split()\\n        ip = w[w.index('from') + 1]\\n        counts[ip] = counts.get(ip, 0) + 1\\nfor ip, n in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])):\\n    print(ip, n)\\n"
        has_monaco = await page.evaluate("!!window.monaco")
        print("monaco loaded:", has_monaco)
        if has_monaco:
            await page.evaluate("c => window.monaco.editor.getModels()[0].setValue(c)", code.replace("\\n", "\n"))
        else:
            await page.get_by_label("Python editor").fill(code.replace("\\n", "\n"))
        await page.get_by_role("button", name="Show a hint").click()
        await page.get_by_text("Hint 1 of 3").wait_for()
        await page.get_by_role("button", name="Run").click()
        await page.get_by_text("All tests pass. Nice one!").wait_for(timeout=30000)
        await page.get_by_role("button", name="Submit").click()
        await page.get_by_text("3 of 3 tests passed").wait_for(timeout=30000)
        await page.screenshot(path=f"{OUT}/desk-workspace-pass.png")
        print("python ok")

        # SQL task
        await page.goto(BASE + "/units/u-203")
        await page.get_by_role("button", name="Run").wait_for()
        await page.wait_for_timeout(2500)
        sql = "SELECT username FROM users WHERE failed_logins >= 5 AND locked = 0 ORDER BY username;"
        if await page.evaluate("!!window.monaco"):
            await page.evaluate("c => window.monaco.editor.getModels()[0].setValue(c)", sql)
        else:
            await page.get_by_label("SQL editor").fill(sql)
        await page.get_by_role("button", name="Run").click()
        await page.get_by_text("All tests pass. Nice one!").wait_for(timeout=30000)
        await page.get_by_role("button", name="Submit").click()
        await page.get_by_text("2 of 2 tests passed").wait_for(timeout=30000)
        print("sql ok")

        # Lab (terminal)
        await page.goto(BASE + "/units/u-204")
        await page.get_by_role("button", name="Start lab").wait_for()
        await page.screenshot(path=f"{OUT}/desk-lab-intro.png")
        await page.get_by_role("button", name="Start lab").click()
        await page.get_by_role("button", name="Check my work").wait_for()
        await page.wait_for_timeout(2500)
        await page.locator(".xterm-helper-textarea").first.focus()
        await page.keyboard.type("SELECT src_ip FROM auth_events;\n")
        await page.keyboard.type("INSERT INTO blocked_ips VALUES ('10.0.0.5');\n")
        await page.wait_for_timeout(300)
        await page.get_by_role("button", name="Check my work").click()
        await page.get_by_text("All checks pass").wait_for(timeout=10000)
        await page.screenshot(path=f"{OUT}/desk-lab.png")
        print("lab ok")

        # Project
        await page.goto(BASE + "/units/u-205")
        await page.get_by_label("GitHub repository link").fill("https://github.com/abena/private-net")
        await page.get_by_role("button", name="Submit for review").click()
        await page.get_by_text("This repository is private").wait_for()
        await page.get_by_label("GitHub repository link").fill("https://github.com/abena/home-net")
        await page.get_by_label("Write-up (up to 500 words)").fill("Seven devices, telnet disabled on the router.")
        await page.get_by_role("button", name="Submit for review").click()
        await page.get_by_text("A mentor usually reviews").wait_for()
        await page.screenshot(path=f"{OUT}/desk-project.png", full_page=True)
        print("project ok")

        # Phone workspace
        ph = await b.new_context(viewport={"width": 360, "height": 740}, is_mobile=True, has_touch=True)
        pp = await ph.new_page()
        pp.on("pageerror", lambda e: errs.append("phone " + str(e)))
        await pp.goto(BASE + "/units/u-102")
        await pp.get_by_role("tab", name="Task").wait_for()
        await pp.screenshot(path=f"{OUT}/phone-workspace-task.png")
        await pp.get_by_role("tab", name="Code").click()
        await pp.wait_for_timeout(2500)
        await pp.screenshot(path=f"{OUT}/phone-workspace-code.png")

        await pp.set_viewport_size({"width": 568, "height": 320})
        editor = pp.locator(".monaco-editor")
        await expect(editor).to_be_visible()
        assert (await editor.bounding_box())["height"] >= 190, "landscape editor collapsed"
        run = pp.get_by_role("button", name="Run", exact=True)
        await run.scroll_into_view_if_needed()
        await expect(run).to_be_in_viewport()
        await expect(pp.get_by_role("button", name="Submit", exact=True)).to_be_in_viewport()
        await pp.set_viewport_size({"width": 360, "height": 740})
        await pp.goto(BASE + "/units/u-101")
        await pp.get_by_role("heading", name="How data moves: packets and ports").wait_for()
        await pp.screenshot(path=f"{OUT}/phone-lesson.png", full_page=True)
        print("phone ok")
        print("ERRORS:", errs or "none")
        await b.close()
        if errs:
            sys.exit(1)

asyncio.run(main())
