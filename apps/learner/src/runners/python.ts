"use client";
/** Python "Run" in the browser with Pyodide (§14.2). "Submit" is always graded on the server. */
import { SandboxWorker } from "./worker-pool";

const PYODIDE_BASE = (process.env.NEXT_PUBLIC_PYODIDE_URL ?? "/vendor/pyodide/").replace(/\/?$/, "/");

const PY_HARNESS = `
import sys, io, traceback
_in, _out, _err = io.StringIO(__stdin), io.StringIO(), io.StringIO()
_saved = sys.stdin, sys.stdout, sys.stderr
sys.stdin, sys.stdout, sys.stderr = _in, _out, _err
try:
    exec(compile(__src, "main.py", "exec"), {"__name__": "__main__"})
except SystemExit:
    pass
except BaseException:
    _t, _v, _tb = sys.exc_info()
    # hide the harness frame so the traceback starts at the learner's code
    traceback.print_exception(_t, _v, _tb.tb_next if _tb else None)
finally:
    sys.stdin, sys.stdout, sys.stderr = _saved
(_out.getvalue(), _err.getvalue())
`;

const source = () => {
  // Blob workers have no base URL, so resolve the runtime location against this page.
  const base = new URL(PYODIDE_BASE, window.location.href).href;
  return `
try { importScripts(${JSON.stringify(base + "pyodide.js")}); } catch (e) { postMessage({ loadError: "Couldn't download Python. Check your connection." }); }
const pyReady = loadPyodide({ indexURL: ${JSON.stringify(base)} });
pyReady.then(() => {
  // Runtime is loaded: remove network access before any learner code runs.
  self.fetch = undefined; self.XMLHttpRequest = undefined; self.WebSocket = undefined;
  postMessage({ ready: true });
}, (e) => postMessage({ loadError: String(e) }));
const HARNESS = ${JSON.stringify(PY_HARNESS)};
onmessage = async (e) => {
  const { id, code, stdin } = e.data;
  const py = await pyReady;
  const t0 = performance.now();
  try {
    py.globals.set("__src", code);
    py.globals.set("__stdin", stdin);
    const res = await py.runPythonAsync(HARNESS);
    const [stdout, stderr] = res.toJs();
    res.destroy();
    postMessage({ id, stdout, stderr, ms: performance.now() - t0 });
  } catch (err) {
    postMessage({ id, stdout: "", stderr: String(err), ms: performance.now() - t0 });
  }
};
`;
};

export const pythonRunner = new SandboxWorker(source, 5000);
