import asyncio, os, sys
from playwright.async_api import async_playwright, expect

BASE = os.environ.get("ADMIN_URL", "http://localhost:3001")
OUT = "shots"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errs.append(m.text))

        # Mentor queue and review
        await page.goto(BASE + "/mentor")
        await page.get_by_text("Kofi Boateng").wait_for()
        await page.screenshot(path=f"{OUT}/admin-mentor-queue.png")
        await page.get_by_text("Kofi Boateng").click()
        await page.get_by_role("heading", name="Rubric").wait_for()
        for crit in ["Inventory", "Diagram", "Risk analysis", "Recommendations", "Write-up"]:
            await page.get_by_role("radiogroup", name=f"Score for {crit}").get_by_text("3", exact=True).click()
        await page.get_by_label("Feedback for the learner").fill("Clear inventory and diagram. Next time, explain why port 23 is risky.")
        await page.get_by_text("Meets the pass rule").wait_for()
        await page.screenshot(path=f"{OUT}/admin-mentor-review.png", full_page=True)
        await page.get_by_role("button", name="Approve").click()
        await page.wait_for_url(BASE + "/mentor")
        await page.wait_for_timeout(800)
        assert await page.get_by_text("Kofi Boateng").count() == 0, "approved item should leave the queue"
        print("mentor ok")

        # Admin: access transition needs a reason
        await page.goto(BASE + "/admin/access")
        await page.get_by_text("Ama Mensah").first.wait_for()
        await page.get_by_text("Ama Mensah").first.click()
        await page.get_by_role("button", name="Move state").click()
        dlg = page.get_by_role("dialog")
        await dlg.get_by_label("New state").select_option("paused")
        confirm = dlg.get_by_role("button", name="Confirm")
        assert await confirm.is_disabled(), "confirm must be disabled without a reason"
        await dlg.get_by_label("Reason").fill("Family emergency, confirmed by phone")
        await confirm.click()
        await page.get_by_text("access.transition").first.wait_for()
        await page.screenshot(path=f"{OUT}/admin-access.png")
        print("admin access ok")

        await page.goto(BASE + "/admin/certificates")
        await page.get_by_text("CHT-SEC-2027-04821").click()
        await page.get_by_role("button", name="Revoke").click()
        await page.get_by_role("dialog").get_by_label("Reason").fill("Integrity case IC-22")
        await page.get_by_role("dialog").get_by_role("button", name="Confirm").click()
        await page.wait_for_timeout(600)
        await page.goto(BASE + "/admin/audit")
        await page.get_by_text("certificates.revoke").first.wait_for()
        print("audit ok")

        # CMS: own content needs a second reviewer
        await page.goto(BASE + "/admin/content")
        await page.get_by_role("link", name="Spot the risky ports").press("Enter")
        await page.get_by_role("button", name="Approve").click()
        await page.get_by_text("Another author must approve").wait_for()
        await page.screenshot(path=f"{OUT}/admin-cms-practice.png")
        print("cms second-reviewer ok")

        # Lab content by another author: approve -> publish
        await page.goto(BASE + "/admin/content")
        await page.get_by_text("Default HTTPS port").click()
        await page.get_by_role("button", name="Send for review").click()
        await page.get_by_text("Confirm this is an original question").wait_for()
        await page.get_by_text("I confirm this is an original question").click()
        await page.get_by_role("button", name="Save").click()
        await page.get_by_text("Saved", exact=True).wait_for()
        await page.get_by_role("button", name="Send for review").click()
        await page.locator("main").get_by_text("In review", exact=True).wait_for()
        await page.screenshot(path=f"{OUT}/admin-cms-question.png", full_page=True)
        print("cms question ok")

        # Lesson block editor
        await page.goto(BASE + "/admin/content")
        await page.get_by_text("How data moves: packets and ports").click()
        await page.get_by_role("heading", name="Content blocks").wait_for()
        await page.screenshot(path=f"{OUT}/admin-cms-lesson.png")

        # CSV import
        await page.goto(BASE + "/admin/content/import")
        csv = "type,exam_code,domain,objective,difficulty,stem,option_a,option_b,option_c,option_d,correct,original_confirmed\nsingle,SY0-701,4.0,4.1,2,Which port does SSH use?,21,22,23,25,b,yes\nsingle,SY0-701,4.0,4.1,9,Bad difficulty,1,2,3,4,a,yes\nsingle,SY0-701,4.0,4.1,2,Not original,1,2,3,4,a,no\n"
        await page.get_by_label("Or paste CSV").fill(csv)
        await page.get_by_role("button", name="Import").click()
        await page.get_by_text("1 question(s) imported").wait_for()
        await page.get_by_text("Row 3: Difficulty must be 1 to 5").wait_for()
        await page.screenshot(path=f"{OUT}/admin-import.png")
        print("import ok")

        await page.goto(BASE + "/admin/content/coverage")
        await page.get_by_text("Indicators of malicious activity").wait_for()
        await page.screenshot(path=f"{OUT}/admin-coverage.png")
        print("coverage ok")

        ph = await b.new_context(viewport={"width": 360, "height": 740})
        pp = await ph.new_page()
        await pp.goto(BASE + "/admin/users")
        await pp.get_by_text("Ama Mensah").first.wait_for()
        await pp.screenshot(path=f"{OUT}/admin-phone-users.png")

        await pp.set_viewport_size({"width": 320, "height": 740})
        pp.on("pageerror", lambda e: errs.append(str(e)))
        menu = pp.get_by_role("button", name="Menu")
        record = pp.get_by_role("button", name="View details for Ama Mensah")
        for opener, name in [(menu, "Menu"), (record, "Details")]:
            await opener.press("Enter")
            dialog = pp.get_by_role("dialog", name=name)
            await expect(dialog.get_by_role("button", name="Close")).to_be_focused()
            for key in ["Shift+Tab", "Tab", "Tab"]:
                await pp.keyboard.press(key)
                # Native dialogs can cycle through browser chrome between the last and first control.
                assert await dialog.evaluate("(panel) => panel.contains(document.activeElement) || document.activeElement === document.body")
            await pp.keyboard.press("Escape")
            await expect(dialog).to_be_hidden()
            await expect(opener).to_be_focused()

        await pp.goto(BASE + "/admin/content")
        question_tab = pp.get_by_role("tab", name="Question", exact=True)
        await expect(question_tab).to_be_in_viewport(ratio=1)
        await question_tab.press("Enter")
        await expect(pp.get_by_role("link", name="Default HTTPS port")).to_be_visible()
        assert await pp.evaluate("document.documentElement.scrollWidth <= 320"), "CMS overflows at 320px"
        print("phone keyboard and CMS layout ok")
        print("ERRORS:", errs or "none")
        await b.close()
        if errs:
            sys.exit(1)

asyncio.run(main())
