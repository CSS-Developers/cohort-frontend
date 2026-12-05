"""The in-browser JavaScript runner can't reach the network (security audit, finding 7).

Learner code once ran in a Blob worker on the app's origin, where
`WorkerGlobalScope.prototype.fetch` still worked after `self.fetch` was removed, so the code could
call the API with the learner's cookies. Now the worker runs on an opaque origin with
`connect-src 'none'`. This script runs hostile code through the real workspace and checks that no
request leaves the worker, that plain code still runs, and that an endless loop is stopped.
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get("LEARNER_URL", "http://localhost:3000")
PROBE = "/__runner-probe"

ESCAPE = """
const P = WorkerGlobalScope.prototype;
const probe = %r;
const tries = [
  ["fetch", () => P.fetch.call(globalThis, probe, { credentials: "include" })],
  ["eventsource", () => new EventSource(probe)],
  ["importScripts", () => P.importScripts.call(globalThis, probe)],
];
for (const [name, f] of tries) {
  try { const r = f(); if (r && r.catch) r.catch(() => {}); console.log(name + ": no error"); }
  catch (e) { console.log(name + ": " + (e && e.name)); }
}
console.log("origin: " + globalThis.origin);
"""

# Python reaches JavaScript through the `js` module, so it tries the same ways out, plus pyodide.http.
# (The harness runs code with exec, so there's no top-level await for pyfetch; open_url is the sync path.)
PY_ESCAPE_JS = """(probe) => {
  const P = WorkerGlobalScope.prototype, out = [];
  try { P.fetch.call(globalThis, probe, { credentials: "include" }).catch(() => {}); out.push("fetch: no error"); }
  catch (e) { out.push("fetch: " + e.name); }
  try { P.importScripts.call(globalThis, probe); out.push("importScripts: no error"); }
  catch (e) { out.push("importScripts: " + e.name); }
  out.push("origin: " + globalThis.origin);
  return out.join(" | ");
}"""

PY_ESCAPE = """import js
probe = %r
print(js.eval(%r)(probe))
try:
    from pyodide.http import open_url
    open_url(probe)
    print("open_url: no error")
except Exception as e:
    print("open_url:", type(e).__name__)
"""

PY_GOOD = "import sys\ncounts = {}\nfor line in sys.stdin:\n    if 'Failed password' in line:\n        w = line.split()\n        ip = w[w.index('from') + 1]\n        counts[ip] = counts.get(ip, 0) + 1\nfor ip, n in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])):\n    print(ip, n)\n"

async def set_code(page, code, label="JavaScript editor"):
    if await page.evaluate("!!window.monaco"):
        await page.evaluate("c => window.monaco.editor.getModels()[0].setValue(c)", code)
    else:
        await page.get_by_label(label).fill(code)

async def run(page):
    await page.get_by_role("button", name="Run", exact=True).click()
    await page.get_by_text("tests passed").first.wait_for(timeout=30000)
    await page.wait_for_timeout(500)
    return await page.locator("main").inner_text()

async def main():
    failures = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1366, "height": 860})
        probes = []

        async def on_probe(route):
            probes.append(route.request.url)
            await route.fulfill(status=204)

        # Catches the request whether it comes from the page, a frame or a worker.
        await ctx.route(f"**{PROBE}*", on_probe)
        page = await ctx.new_page()

        # u-202 opens once the lesson before it is done.
        await page.goto(BASE + "/units/u-201")
        await page.get_by_text("Check your understanding").scroll_into_view_if_needed()
        await page.get_by_label("Failed password").check()
        await page.get_by_label("To find brute-force attempts").check()
        await page.get_by_role("button", name="Run checks").click()
        await page.get_by_text("Lesson complete").first.wait_for()

        await page.goto(BASE + "/units/u-202")
        await page.get_by_role("button", name="Run", exact=True).wait_for()
        await page.get_by_label("Language").select_option("javascript")
        await page.wait_for_timeout(2000)

        # Control: the route does see a request made from the app's own origin.
        await page.evaluate(f"fetch({PROBE!r}).catch(() => {{}})")
        await page.wait_for_timeout(500)
        if not probes:
            failures.append("control request from the page was not seen, so this test can't detect leaks")
        probes.clear()

        await set_code(page, ESCAPE % (BASE + PROBE))
        out = await run(page)
        await page.wait_for_timeout(2000)  # give any async request time to go out
        if probes:
            failures.append(f"learner code reached the network: {probes}")
        if "origin: null" not in out:
            failures.append("worker is not on an opaque origin")
        if "importScripts: NetworkError" not in out:
            failures.append("importScripts was not refused")
        print("no network from the runner" if not probes else "LEAK", "| opaque origin:", "origin: null" in out)

        # Ordinary code still runs and passes.
        good = "const counts = {};\nfor (const l of input.trim().split('\\n')) {\n  if (!l.includes('Failed password')) continue;\n  const w = l.split(' ');\n  const ip = w[w.indexOf('from') + 1];\n  counts[ip] = (counts[ip] || 0) + 1;\n}\nObject.entries(counts).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).forEach(([ip, n]) => console.log(ip + ' ' + n));\n"
        await set_code(page, good)
        await page.get_by_role("button", name="Run", exact=True).click()
        try:
            await page.get_by_text("All tests pass. Nice one!").wait_for(timeout=30000)
            print("plain code ok")
        except Exception:
            failures.append("a correct solution did not pass")

        # An endless loop is stopped, and the runner works again afterwards.
        await set_code(page, "while (true) {}")
        out = await run(page)
        if "Time limit exceeded" not in out:
            failures.append("endless loop was not stopped")
        await set_code(page, good)
        await page.get_by_role("button", name="Run", exact=True).click()
        try:
            await page.get_by_text("All tests pass. Nice one!").wait_for(timeout=30000)
            print("time limit ok, runner recovers")
        except Exception:
            failures.append("runner did not recover after the time limit")

        # Python: the same checks. Its worker gets the runtime's bytes from the page, so it never needs the network.
        await page.get_by_label("Language").select_option("python")
        await page.wait_for_timeout(2000)
        probes.clear()
        await set_code(page, PY_ESCAPE % (BASE + PROBE, PY_ESCAPE_JS), "Python editor")
        out = await run(page)
        await page.wait_for_timeout(2000)
        if probes:
            failures.append(f"Python code reached the network: {probes}")
        if "origin: null" not in out:
            failures.append("Python worker is not on an opaque origin")
        if "importScripts: NetworkError" not in out:
            failures.append("importScripts from Python was not refused")
        if "open_url: no error" in out:
            failures.append("open_url from Python did not fail")
        if failures:
            print(out[out.find("$ cohort run"):][:3000])
        print("python: no network from the runner" if not probes else "PYTHON LEAK", "| opaque origin:", "origin: null" in out)

        await set_code(page, PY_GOOD, "Python editor")
        await page.get_by_role("button", name="Run", exact=True).click()
        try:
            await page.get_by_text("All tests pass. Nice one!").wait_for(timeout=60000)
            print("python plain code ok")
        except Exception:
            failures.append("a correct Python solution did not pass")

        await set_code(page, "while True:\n    pass\n", "Python editor")
        out = await run(page)
        if "Time limit exceeded" not in out:
            failures.append("endless Python loop was not stopped")
        await set_code(page, PY_GOOD, "Python editor")
        await page.get_by_role("button", name="Run", exact=True).click()
        try:
            await page.get_by_text("All tests pass. Nice one!").wait_for(timeout=60000)
            print("python time limit ok, runner recovers")
        except Exception:
            failures.append("Python runner did not recover after the time limit")

        # At most one frame per language (JavaScript and Python).
        if await page.locator("iframe[title='Code runner']").count() > 2:
            failures.append("old runner frames were left behind")
        await b.close()
    if failures:
        print("FAILED:\n- " + "\n- ".join(failures))
        sys.exit(1)

asyncio.run(main())
