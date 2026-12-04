"use client";
/**
 * Python "Run" in the browser with Pyodide (§14.2). "Submit" is always graded on the server.
 *
 * Pyodide runs in the same kind of worker as the JavaScript runner (see IsolatedWorker): on an
 * opaque origin whose policy sets `connect-src 'none'`, so learner code can't make requests, from
 * Python (`js.fetch`, `pyodide.http`) or otherwise.
 *
 * That worker can't download the runtime itself: its policy refuses every request, and as an opaque
 * origin it would need CORS headers on the hosting. So the page downloads the runtime files
 * (same-origin, cached by the browser) and hands their bytes to the worker. Inside the worker,
 * `fetch` and `importScripts` are replaced, while Pyodide loads, by versions that only serve those
 * bytes. They can't reach the network, and they're removed before any learner code runs.
 */
import { IsolatedWorker } from "./isolated-worker";
import { SandboxWorker, type WorkerFactory } from "./worker-pool";

const PYODIDE_BASE = (process.env.NEXT_PUBLIC_PYODIDE_URL ?? "/vendor/pyodide/").replace(/\/?$/, "/");

/** The files Pyodide loads at start-up (the same ones scripts/copy-vendor.mjs self-hosts). */
const RUNTIME_FILES = ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"] as const;

type RuntimeFiles = Record<string, ArrayBuffer>;

let runtime: Promise<RuntimeFiles> | null = null;

/** Downloads the runtime once per page; a failed download is retried on the next start. */
function loadRuntime(): Promise<RuntimeFiles> {
  if (!runtime) {
    const base = new URL(PYODIDE_BASE, window.location.href).href;
    runtime = Promise.all(
      RUNTIME_FILES.map(async (name) => {
        const res = await fetch(base + name);
        if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
        return [name, await res.arrayBuffer()] as const;
      }),
    ).then((entries): RuntimeFiles => Object.fromEntries(entries));
    runtime.catch(() => {
      runtime = null;
    });
  }
  return runtime;
}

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

const DOWNLOAD_FAILED = "Couldn't download Python. Check your connection.";

// The worker waits for the runtime files, then loads Pyodide from them, then serves runs.
// INDEX is never requested: it only gives the files names that the shims below can recognise.
const source = () => `
const INDEX = "https://pyodide.runner.invalid/";
const TYPES = { ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".zip": "application/zip" };
const HARNESS = ${JSON.stringify(PY_HARNESS)};
let pyReady = null;

function fileName(url) {
  const s = String(url && url.url ? url.url : url);
  return s.startsWith(INDEX) ? s.slice(INDEX.length).split(/[?#]/)[0] : null;
}

function load(files) {
  const realImport = self.importScripts.bind(self);
  const type = (n) => TYPES[n.slice(n.lastIndexOf("."))] || "application/octet-stream";
  const blobUrl = (n) => URL.createObjectURL(new Blob([files[n]], { type: type(n) }));
  self.importScripts = (...urls) => {
    for (const u of urls) {
      const n = fileName(u);
      if (!n || !files[n]) throw new Error("Not part of the Python runtime: " + u);
      const b = blobUrl(n);
      try { realImport(b); } finally { URL.revokeObjectURL(b); }
    }
  };
  self.fetch = async (u) => {
    const n = fileName(u);
    if (!n || !files[n]) throw new TypeError("The code runner has no network access.");
    return new Response(files[n].slice(0), { status: 200, headers: { "Content-Type": type(n) } });
  };
  self.importScripts(INDEX + "pyodide.js");
  return loadPyodide({ indexURL: INDEX });
}

onmessage = async (e) => {
  const d = e.data || {};
  if (d.runtime) {
    if (pyReady) return;
    pyReady = load(d.runtime);
    pyReady.then(() => {
      // Runtime is loaded: remove the shims (and the other network APIs) before any learner code runs.
      // These only make a call fail at once with a clear error; the frame's policy is what blocks the network.
      self.fetch = undefined; self.XMLHttpRequest = undefined; self.WebSocket = undefined;
      self.EventSource = undefined; self.importScripts = undefined;
      postMessage({ ready: true });
    }, (err) => postMessage({ loadError: String((err && err.message) || err) }));
    return;
  }
  if (d.runtimeError) { postMessage({ loadError: ${JSON.stringify(DOWNLOAD_FAILED)} }); return; }
  const { id, code, stdin } = d;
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

const isolatedPython: WorkerFactory = (src) => {
  const w = new IsolatedWorker(src);
  // Runs are only sent after the worker reports ready, so the runtime is always its first message.
  loadRuntime().then(
    (files) => w.postMessage({ runtime: files }),
    () => w.postMessage({ runtimeError: true }),
  );
  return w;
};

export const pythonRunner = new SandboxWorker(source, 5000, isolatedPython);
