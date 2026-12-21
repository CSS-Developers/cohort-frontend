# Accounts and public pages in demo mode: sign-out, route guard, landing, sign-up with validation,
# onboarding, login, bell, community, certificate verification, portfolio, not-found.
# The demo keeps one account per browser, so the new sign-up replaces the Abena demo account.
# Exits 1 if any step fails.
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

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1366, "height": 860})
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(f"pageerror {page.url}: {e}"))
        page.on("console", lambda m: m.type == "error" and "404" not in m.text and errs.append(f"console {page.url}: {m.text[:200]}"))
        page.set_default_timeout(15000)
        page.set_default_navigation_timeout(60000)

        async def sign_out():
            await page.goto(BASE + "/settings")
            await page.get_by_role("button", name="Sign out").first.click()
            await page.wait_for_url(re.compile(r"/(welcome|login)"))
        await step("sign out", page, sign_out)

        async def guard():
            await page.goto(BASE + "/readiness")
            await page.wait_for_url(re.compile(r"/(welcome|login)"))
        await step("signed-out learner is sent away from a protected page", page, guard)

        async def landing():
            await page.goto(BASE + "/welcome")
            for t in ["Cybersecurity", "free while you keep showing up", "proof you can show", "How it works"]:
                await page.get_by_text(t).first.wait_for()
        await step("landing: tracks, free-while-active, certification", page, landing)

        async def signup_validation():
            await page.goto(BASE + "/signup")
            await page.get_by_role("button", name="Next", exact=True).click()
            await page.get_by_role("textbox", name="Email").fill("not-an-email")
            await page.get_by_role("button", name="Next", exact=True).click()
            await expect(page.locator("[aria-invalid=true]")).to_have_count(1)
        await step("sign-up rejects an invalid email", page, signup_validation)

        async def signup():
            await page.get_by_role("textbox", name="Email").fill("ama.tester@example.com")
            await page.get_by_role("button", name="Next", exact=True).click()
            await page.get_by_label("Your name").fill("Ama Tester")
            await page.get_by_label("What do you do?").select_option("student")
            await page.get_by_label("Your level").select_option("l200")
            await page.get_by_label("Year you were born").select_option("2003")
            await page.get_by_label("Password", exact=True).fill("weaving-strands-42")
            await page.get_by_role("button", name="Next", exact=True).click()
            await page.get_by_role("checkbox").first.check()
            await page.get_by_role("button", name=re.compile("^(Next|Send code|Create account)$")).click()
            await page.get_by_label(re.compile("code", re.I)).first.fill("123456")
            await page.get_by_role("button", name=re.compile("^(Verify|Create account)$")).click()
            await page.wait_for_url(re.compile(r"/onboarding"))
        await step("sign-up: contact, profile, terms, code", page, signup)

        async def onboarding():
            # Kobi's intro, the leaderboard name, goal, experience and hours, then the plan and the
            # free-access rules. Each screen moves on with its primary button.
            for _ in range(14):
                if "onboarding" not in page.url:
                    break
                for group in await page.get_by_role("radiogroup").all():
                    if not await group.locator("input:checked").count():
                        await group.locator("input:not([disabled])").first.check(force=True)
                understand = page.get_by_role("checkbox", name=re.compile("I understand"))
                if await understand.count():
                    await understand.check()
                nxt = page.get_by_role("button", name=re.compile("^(Continue|See my plan|Start learning)$"))
                await nxt.click()
                await page.wait_for_timeout(600)
            await page.wait_for_url(re.compile(r"/$"))
            await page.get_by_role("link", name="Start", exact=True).first.wait_for()
        await step("onboarding quiz recommends a track and lands on home", page, onboarding)

        async def login():
            await page.goto(BASE + "/settings")
            await page.get_by_role("button", name="Sign out").first.click()
            await page.wait_for_url(re.compile(r"/(welcome|login)"))
            await page.goto(BASE + "/login")
            await page.get_by_label("Email or phone number").fill("ama.tester@example.com")
            await page.get_by_label("Password", exact=True).fill("wrong-password-1")
            await page.get_by_role("button", name="Log in").click()
            await page.get_by_role("alert").wait_for()
            await page.get_by_label("Password", exact=True).fill("weaving-strands-42")
            await page.get_by_role("button", name="Log in").click()
            await page.get_by_role("link", name="Start", exact=True).first.wait_for()
        await step("login: wrong password refused, right password accepted", page, login)

        async def bell():
            await page.goto(BASE + "/")
            # wait for the notifications to load: until then there is nothing to mark as read
            trigger = page.get_by_role("button", name=re.compile("notifications, \d+ unread", re.I)).first
            await trigger.wait_for()
            await trigger.press("Enter")
            await page.keyboard.press("Tab")
            mark_read = page.get_by_role("button", name="Mark all as read")
            await expect(mark_read).to_be_focused()
            await page.keyboard.press("Escape")
            await expect(trigger).to_be_focused()
            await expect(trigger).to_have_attribute("aria-expanded", "false")
            await trigger.press("Enter")
            await mark_read.click()
        await step("notification bell restores focus and marks all read", page, bell)

        async def community():
            await page.goto(BASE + "/community/m/mod-2")
            await page.get_by_role("button", name="Ask a question").click()
            await page.get_by_label(re.compile("Question", re.I)).first.fill("Why does grep need -i for Failed?")
            await page.get_by_label(re.compile("Details", re.I)).first.fill("My count was zero until I added -i. Is the log case different?")
            await page.get_by_role("button", name="Post question").click()
            await page.get_by_text("Why does grep need -i for Failed?").first.wait_for()
            await page.goto(BASE + "/community/t/th-1")
            await page.get_by_label(re.compile("reply", re.I)).first.fill("Check the exact case in the log line; grep is case-sensitive by default.")
            await page.get_by_role("button", name="Reply").click()
            await page.get_by_text("grep is case-sensitive by default").wait_for()
        await step("community: ask and reply", page, community)

        async def verify():
            await page.goto(BASE + "/verify")
            await page.get_by_label(re.compile("Certificate ID", re.I)).fill("CHT-SEC-2027-04821")
            await page.get_by_role("button", name="Check").click()
            await page.wait_for_url(re.compile("/verify/CHT-SEC-2027-04821"))
            await page.get_by_text("Kwame Addo").wait_for()
        await step("public certificate verification", page, verify)

        async def portfolio():
            await page.goto(BASE + "/u/abena-ofori")
            await page.locator("main").wait_for()
        await step("public portfolio page renders", page, portfolio)

        async def notfound():
            await page.goto(BASE + "/no-such-page")
            await page.get_by_text("does not exist").wait_for()
        await step("not-found page", page, notfound)

        for s, n, m in results:
            print(f"{s:4} {n}" + (f"  -- {m}" if m else ""))
        print("console/page errors:", len(errs))
        for e in errs[:15]:
            print("  ", e)
        await b.close()
        failed = any(s == "FAIL" for s, _, _ in results) or errs
        sys.exit(1 if failed else 0)

asyncio.run(main())
