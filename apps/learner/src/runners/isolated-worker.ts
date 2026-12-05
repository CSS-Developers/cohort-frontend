"use client";
/**
 * A Web Worker on an opaque origin with no network access.
 *
 * A Blob worker made by the page shares the app's origin. Code running in it could make requests
 * as the learner: setting `self.fetch = undefined` doesn't stop that, because
 * `WorkerGlobalScope.prototype.fetch` and the other network APIs remain available. This matters
 * once code the learner didn't write runs in the runner, such as starter code from the CMS or a
 * shared snippet.
 *
 * So the worker is created inside an iframe with `sandbox="allow-scripts"` and no
 * `allow-same-origin`, which gives it an opaque origin. As a result:
 * - its requests are cross-origin to the app, carry `Origin: null` and send no cookies;
 * - it can't read the app's storage and can't reach the page;
 * - the frame's Content Security Policy sets `connect-src 'none'`. The worker inherits that
 *   policy, so fetch, XHR, WebSocket, EventSource and importScripts are all refused.
 *
 * Removing the iframe ends the worker, even one stuck in an endless loop.
 *
 * The class implements the parts of `Worker` that SandboxWorker uses.
 */

// The frame inherits the app's policy as well, and both policies must allow an action for it to happen.
// 'unsafe-eval' is there because the JavaScript runner calls `new Function` on learner code, and
// 'wasm-unsafe-eval' because the Python runner compiles Pyodide's WebAssembly. Neither allows a request.
const FRAME_CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'none'";

const HOST = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${FRAME_CSP}"><script>
(function () {
  var worker = null;
  function send(m) { parent.postMessage(m, "*"); }
  addEventListener("message", function (e) {
    if (e.source !== parent) return;
    var d = e.data || {};
    if (d.type === "spawn" && !worker) {
      try {
        var url = URL.createObjectURL(new Blob([d.source], { type: "text/javascript" }));
        worker = new Worker(url);
        URL.revokeObjectURL(url);
        worker.onmessage = function (m) { send({ type: "message", data: m.data }); };
        worker.onerror = function (ev) { ev.preventDefault(); send({ type: "error", message: ev.message || "" }); };
      } catch (x) {
        send({ type: "error", message: String((x && x.message) || x) });
      }
    } else if (d.type === "post" && worker) {
      worker.postMessage(d.data);
    }
  });
  send({ type: "host-ready" });
})();
</script>`;

/** What SandboxWorker needs from a worker. Both `Worker` and `IsolatedWorker` provide it. */
export interface WorkerLike {
  postMessage(data: unknown): void;
  addEventListener(type: "message", listener: (e: MessageEvent) => void): void;
  addEventListener(type: "error", listener: (e: ErrorEvent) => void, options?: { once?: boolean }): void;
  removeEventListener(type: "message", listener: (e: MessageEvent) => void): void;
  terminate(): void;
}

type Listener = (e: MessageEvent & ErrorEvent) => void;

export class IsolatedWorker implements WorkerLike {
  private readonly frame: HTMLIFrameElement;
  private readonly listeners = { message: new Set<Listener>(), error: new Set<Listener>() };
  private readonly queue: unknown[] = [];
  private hostReady = false;

  private readonly onWindowMessage = (e: MessageEvent) => {
    // Only the frame's own host script may talk to us.
    if (e.source !== this.frame.contentWindow) return;
    const d = e.data as { type?: string; data?: unknown; message?: string } | null;
    if (!d || typeof d !== "object") return;
    if (d.type === "host-ready" && !this.hostReady) {
      this.hostReady = true;
      this.send({ type: "spawn", source: this.source });
      for (const m of this.queue.splice(0)) this.send({ type: "post", data: m });
    } else if (d.type === "message") {
      this.emit("message", new MessageEvent("message", { data: d.data }));
    } else if (d.type === "error") {
      this.emit("error", new ErrorEvent("error", { message: d.message ?? "" }));
    }
  };

  constructor(private readonly source: string) {
    const frame = document.createElement("iframe");
    // Opaque origin: scripts may run, but nothing in the frame is same-origin with the app.
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.title = "Code runner";
    frame.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
    frame.srcdoc = HOST;
    this.frame = frame;
    window.addEventListener("message", this.onWindowMessage);
    document.body.appendChild(frame);
  }

  private send(m: unknown) {
    // An opaque origin can't be named as a target, so use "*". Nothing secret is ever sent to the frame.
    this.frame.contentWindow?.postMessage(m, "*");
  }

  private emit(type: "message" | "error", ev: Event) {
    for (const l of [...this.listeners[type]]) l(ev as MessageEvent & ErrorEvent);
  }

  postMessage(data: unknown) {
    if (this.hostReady) this.send({ type: "post", data });
    else this.queue.push(data);
  }

  addEventListener(type: "message" | "error", listener: Listener | ((e: MessageEvent) => void) | ((e: ErrorEvent) => void), options?: { once?: boolean }) {
    const l = listener as Listener;
    if (options?.once) {
      const once: Listener = (e) => {
        this.listeners[type].delete(once);
        l(e);
      };
      this.listeners[type].add(once);
    } else this.listeners[type].add(l);
  }

  removeEventListener(type: "message" | "error", listener: Listener | ((e: MessageEvent) => void)) {
    this.listeners[type].delete(listener as Listener);
  }

  terminate() {
    window.removeEventListener("message", this.onWindowMessage);
    this.listeners.message.clear();
    this.listeners.error.clear();
    this.frame.remove();
  }
}
