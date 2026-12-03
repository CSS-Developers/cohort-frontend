# Features in demo mode (default Abena account): password reset, quiz and mock exam to results,
# certification lobby, access states, billing, leaderboard, settings, Kobi quiet mode, offline banner,
# module resume and 360px phone widths. Exits 1 if any step fails.
import asyncio, os, re, sys
from playwright.async_api import async_playwright, expect, expect

BASE = os.environ.get("LEARNER_URL", "http://localhost:3000")
OUT = "shots"
results = []

async def step(name, page, fn):
    try:
        await fn()
        results.append(("ok", name, ""))
    except Exception as e:  # noqa: BLE001
        results.append(("FAIL", name, str(e).splitlines()[0][:220]))
        try:
            await page.screenshot(path=f"{OUT}/fail-{re.sub('[^a-z0-9]+', '-', name.lower())[:60]}.png", full_page=True)
        except Exception:
            pass

async def answer_all(page, n_max=20):
    """Answer each question with its first option and move on; returns how many were answered."""
    answered = 0
    for _ in range(n_max):
        opts = page.locator("main input[type=radio], main input[type=checkbox]")
        if await opts.count():
            await opts.first.check(force=True)
            answered += 1
        else:
            box = page.locator("main input[type=text], main textarea")
            if await box.count():
                await box.first.fill("grep")
                answered += 1
        nxt = page.get_by_role("button", name=re.compile(r"^(Next|Next question)$"))
        if await nxt.count() and await nxt.first.is_enabled():
            await nxt.first.click()
            await page.wait_for_timeout(250)
        else:
            break
    return answered

async def finish(page):
    await page.get_by_role("button", name=re.compile("Review and submit|^Submit$")).first.click()
    dlg = page.get_by_role("dialog")
    await dlg.get_by_role("button", name="Submit").click()

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        ctx = await b.new_context(viewport={"width": 1366, "height": 860}, permissions=["camera"], accept_downloads=True)
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(f"pageerror {page.url}: {e}"))
        page.on("console", lambda m: m.type == "error" and "404" not in m.text and errs.append(f"console {page.url}: {m.text[:200]}"))
        page.set_default_timeout(15000)
        page.set_default_navigation_timeout(60000)

        async def reset():
            await page.goto(BASE + "/reset-password")
            await page.get_by_role("textbox").first.fill("abena@example.com")
            await page.get_by_role("button", name="Send code").click()
            await page.get_by_label("6-digit code").fill("123456")
            await page.get_by_label("New password").fill("another-strong-pass-9")
            await page.get_by_role("button", name="Set new password").click()
            await page.get_by_role("status").wait_for()
            await page.goto(BASE + "/login")
            await page.get_by_label("Email or phone number").fill("abena@example.com")
            await page.get_by_label("Password", exact=True).fill("another-strong-pass-9")
            await page.get_by_role("button", name="Log in").click()
            await page.wait_for_url(re.compile(re.escape(BASE) + r"/?$"), timeout=15000)
        await step("password reset with a code, then log in with the new password", page, reset)

        async def quiz():
            await page.goto(BASE + "/exams/bp-quiz-206")
            await page.get_by_label("I'm ready to start.").check()
            await page.get_by_role("button", name="Start exam").click()
            await page.wait_for_timeout(800)
            n = await answer_all(page)
            await page.screenshot(path=f"{OUT}/quiz-question.png", full_page=True)
            await finish(page)
            await page.get_by_text(re.compile("Passed|Not passed yet")).first.wait_for(timeout=15000)
            await page.screenshot(path=f"{OUT}/quiz-results.png", full_page=True)
            assert n >= 3, f"only {n} questions answered"
        await step("quiz: start, answer, submit, see result and explanations", page, quiz)

        async def mock():
            await page.goto(BASE + "/exams/bp-mock-sec")
            await page.get_by_label("I'm ready to start.").check()
            await page.get_by_role("button", name="Start exam").click()
            await page.get_by_role("button", name=re.compile("Review and submit")).wait_for()
            await page.get_by_role("button", name=re.compile("^Flag")).first.click()
            await answer_all(page)
            await page.screenshot(path=f"{OUT}/mock-room.png", full_page=True)
            await finish(page)
            await page.get_by_text(re.compile("Passed|Not passed yet")).first.wait_for(timeout=15000)
            await page.get_by_text(re.compile("domain", re.I)).first.wait_for()
            await page.screenshot(path=f"{OUT}/mock-results.png", full_page=True)
        await step("mock exam: timer, flag, answer, confirm submit, domain breakdown", page, mock)

        async def cert_lobby():
            await page.goto(BASE + "/exams/bp-cert-sec")
            await page.wait_for_timeout(1500)
            await page.screenshot(path=f"{OUT}/cert-lobby.png", full_page=True)
            body = await page.locator("main").inner_text()
            for word in ["ID", "webcam|camera", "full screen|full-screen|fullscreen"]:
                assert re.search(word, body, re.I), f"lobby missing {word}"
        await step("certification lobby lists ID check, webcam and full-screen tests", page, cert_lobby)

        async def access_states():
            for state, expect_text in [("at_risk", re.compile("at risk|quiet", re.I)), ("paused", re.compile("paused", re.I)), ("lapsed", re.compile("lapsed|comeback", re.I))]:
                await page.goto(BASE + "/settings#demo")
                await page.wait_for_timeout(800)
                await page.locator("#m-access").select_option(state)
                await page.wait_for_timeout(500)
                await page.goto(BASE + "/")
                await page.get_by_role("region", name=re.compile("access", re.I)).get_by_text(expect_text).first.wait_for()
                await page.screenshot(path=f"{OUT}/home-{state}.png", full_page=True)
        await step("home access banner for at risk, paused and lapsed", page, access_states)

        async def comeback():
            await page.goto(BASE + "/billing")
            await page.get_by_role("button", name=re.compile("comeback", re.I)).first.click()
            await page.get_by_text(re.compile("comeback", re.I)).first.wait_for()
        await step("billing: start a comeback challenge when lapsed", page, comeback)

        async def pause_then_pay():
            await page.goto(BASE + "/settings#demo")
            await page.wait_for_timeout(800)
            await page.locator("#m-access").select_option("active_free")
            await page.goto(BASE + "/billing")
            await page.get_by_role("button", name="Use a pause token").click()
            await page.get_by_text(re.compile("Paused", re.I)).first.wait_for()
            await page.screenshot(path=f"{OUT}/billing-paused.png", full_page=True)
            num = page.get_by_label("MoMo number")
            await num.fill("0241234567")
            await page.get_by_role("button", name=re.compile("^Pay GHS")).click()
            await page.screenshot(path=f"{OUT}/billing-waiting.png", full_page=True)
            await page.get_by_text(re.compile("Payment received|You're paid|paid until|Active · paid", re.I)).first.wait_for(timeout=45000)
            await page.screenshot(path=f"{OUT}/billing-paid.png", full_page=True)
        await step("billing: pause token, then MoMo payment confirms", page, pause_then_pay)

        async def leaderboard():
            await page.goto(BASE + "/achievements/leaderboard")
            sw = page.get_by_role("switch").first
            before = await sw.get_attribute("aria-checked")
            await sw.click()
            await expect(sw).not_to_have_attribute("aria-checked", before or "")
            await page.screenshot(path=f"{OUT}/leaderboard.png", full_page=True)
        await step("leaderboard opt-in toggle", page, leaderboard)

        async def two_factor():
            await page.goto(BASE + "/settings#security")
            await page.get_by_role("button", name=re.compile("two-factor", re.I)).first.wait_for()
        await step("settings: two-factor section shows its state and a control", page, two_factor)

        async def export():
            await page.goto(BASE + "/settings#data")
            await page.wait_for_timeout(800)
            async with page.expect_download(timeout=15000) as d:
                await page.get_by_role("button", name=re.compile("Download|export", re.I)).first.click()
            dl = await d.value
            assert dl.suggested_filename, "no file"
        await step("settings: data download produces a file", page, export)

        async def theme():
            await page.goto(BASE + "/")
            before = await page.evaluate("document.documentElement.classList.contains('dark')")
            await page.get_by_role("button", name="Switch theme").click()
            await page.wait_for_timeout(400)
            assert await page.evaluate("document.documentElement.classList.contains('dark')") != before, "theme did not change"
            await page.get_by_role("button", name="Switch theme").click()
            await page.wait_for_timeout(400)
            assert await page.evaluate("document.documentElement.classList.contains('dark')") == before, "theme did not switch back"
        await step("theme switch in the top bar", page, theme)

        async def quiet():
            await page.goto(BASE + "/settings#appearance")
            await page.wait_for_timeout(800)
            sw = page.get_by_role("switch", name=re.compile("Quiet mode", re.I))
            if await sw.get_attribute("aria-checked") != "true":
                await sw.click()
            # Let the change save before leaving the page.
            await expect(sw).to_have_attribute("aria-checked", "true")
            await page.wait_for_timeout(1500)
            await page.goto(BASE + "/")
            await page.wait_for_timeout(1500)
            assert await page.get_by_text("One strand at a time. Let's build!").count() == 0, "Kobi still speaks in quiet mode"
            await page.goto(BASE + "/settings#appearance")
            await page.wait_for_timeout(800)
            await page.get_by_role("switch", name=re.compile("Quiet mode", re.I)).click()
        await step("Kobi quiet mode hides the speech bubble", page, quiet)

        async def offline():
            await page.goto(BASE + "/")
            await page.wait_for_timeout(800)
            await ctx.set_offline(True)
            await page.evaluate("window.dispatchEvent(new Event('offline'))")
            await page.get_by_text(re.compile("offline", re.I)).first.wait_for()
            await page.screenshot(path=f"{OUT}/offline-banner.png")
            await ctx.set_offline(False)
        await step("offline banner appears when the connection drops", page, offline)

        async def lesson_nav():
            await page.goto(BASE + "/learn/cybersecurity/lvl-1/mod-1")
            await page.get_by_role("link", name=re.compile("Start|Resume|Review", re.I)).first.click()
            await page.wait_for_url(re.compile("/units/"))
        await step("module page resume jumps into a unit", page, lesson_nav)

        # Phone checks: no sideways scroll on main screens.
        phone = await b.new_context(viewport={"width": 360, "height": 740}, is_mobile=True, has_touch=True)
        pp = await phone.new_page()
        pp.set_default_navigation_timeout(60000)
        async def phone_widths():
            wide = []
            for path in ["/", "/learn/cybersecurity", "/learn/cybersecurity/lvl-1/mod-2", "/units/u-201", "/readiness", "/projects", "/achievements", "/billing", "/settings", "/community/m/mod-2", "/welcome", "/login", "/signup", "/verify", "/exams/bp-mock-sec"]:
                await pp.goto(BASE + path, wait_until="domcontentloaded")
                await pp.wait_for_timeout(1800)
                w = await pp.evaluate("document.documentElement.scrollWidth")
                if w > 362:
                    wide.append(f"{path}={w}")
            assert not wide, "wider than 360px: " + ", ".join(wide)
        await step("phone 360px: no sideways scrolling on 15 screens", pp, phone_widths)

        async def narrow_layout():
            await pp.set_viewport_size({"width": 320, "height": 568})
            for path, target in [
                ("/welcome", pp.get_by_role("link", name="Sign up", exact=True)),
                ("/achievements/badges", pp.get_by_role("link", name="Certificates", exact=True)),
            ]:
                await pp.goto(BASE + path)
                await expect(target).to_be_visible()
                assert await pp.evaluate("document.documentElement.scrollWidth <= 320"), path

            await pp.goto(BASE + "/")
            resume = pp.get_by_role("link", name="Continue", exact=True)
            await expect(resume).to_be_in_viewport(ratio=1)
            nav = pp.get_by_role("navigation").filter(has=pp.get_by_role("link", name="Home", exact=True))
            resume_box = await resume.bounding_box()
            nav_box = await nav.bounding_box()
            assert resume_box["y"] + resume_box["height"] <= nav_box["y"], "bottom navigation covers Continue"

        await step("phone 320px: public header, Achievements and Continue fit", pp, narrow_layout)

        async def payment_focus():
            await pp.goto(BASE + "/billing")
            mobile_money = pp.get_by_role("radio", name="Mobile money", exact=True)
            await mobile_money.press("ArrowRight")
            card = pp.get_by_role("radio", name="Card", exact=True)
            await expect(card).to_be_checked()
            await expect(card).to_be_focused()
            label = card.locator("..")
            await expect(label).to_have_css("outline-style", "solid")
            await expect(label).to_have_css("outline-width", "2px")

        await step("billing payment method shows keyboard focus", pp, payment_focus)

        for s, n, m in results:
            print(f"{s:4} {n}" + (f"  -- {m}" if m else ""))
        print("console/page errors:", len(errs))
        for e in errs[:15]:
            print("  ", e)
        await b.close()
        sys.exit(1 if any(s == "FAIL" for s, _, _ in results) or errs else 0)

asyncio.run(main())
