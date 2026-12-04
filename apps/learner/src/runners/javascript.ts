"use client";
/**
 * JavaScript "Run" in a Web Worker on an opaque origin with no network access (see IsolatedWorker).
 * The worker is killed after the wall-clock limit.
 */
import { IsolatedWorker } from "./isolated-worker";
import { SandboxWorker } from "./worker-pool";

// Hiding the network APIs here is only a convenience, so that a call fails at once with a clear error.
// The frame's policy and its opaque origin are what actually block the network.
const source = () => `
self.fetch = undefined; self.XMLHttpRequest = undefined; self.WebSocket = undefined; self.importScripts = undefined;
self.indexedDB = undefined; self.caches = undefined;
postMessage({ ready: true });
onmessage = (e) => {
  const { id, code, stdin } = e.data;
  const out = [], err = [];
  const fmt = (a) => a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" ");
  const con = { log: (...a) => out.push(fmt(a)), info: (...a) => out.push(fmt(a)), warn: (...a) => err.push(fmt(a)), error: (...a) => err.push(fmt(a)) };
  const t0 = performance.now();
  try {
    new Function("input", "console", "self", "postMessage", "onmessage", code)(stdin, con, undefined, undefined, undefined);
  } catch (x) {
    err.push((x && x.name ? x.name + ": " : "") + (x && x.message ? x.message : String(x)));
  }
  postMessage({ id, stdout: out.join("\\n"), stderr: err.join("\\n"), ms: performance.now() - t0 });
};
`;

export const jsRunner = new SandboxWorker(source, 5000, (src) => new IsolatedWorker(src));
