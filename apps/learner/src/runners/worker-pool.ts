"use client";
/**
 * Runs learner code in a dedicated Web Worker with a wall-clock limit.
 * If code loops forever, the worker is terminated and recreated, so the page
 * never freezes. (Server grading on Judge0 enforces the real limits, §14.1.)
 */
import type { WorkerLike } from "./isolated-worker";

/** Makes the worker for a script. The default is a plain Blob worker on the app's origin. */
export type WorkerFactory = (source: string) => WorkerLike;

const blobWorker: WorkerFactory = (source) => {
  const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  const w = new Worker(url);
  URL.revokeObjectURL(url);
  return w;
};

export interface WorkerResult {
  stdout: string;
  stderr: string;
  ms: number;
  timedOut?: boolean;
}

export class SandboxWorker {
  private worker: WorkerLike | null = null;
  private ready: Promise<void> | null = null;
  private seq = 0;

  constructor(
    private readonly source: () => string,
    private readonly wallMs = 5000,
    private readonly makeWorker: WorkerFactory = blobWorker,
  ) {}

  private spawn(): Promise<void> {
    const w = this.makeWorker(this.source());
    this.worker = w;
    this.ready = new Promise((resolve, reject) => {
      const onMsg = (e: MessageEvent) => {
        if (e.data?.ready) {
          w.removeEventListener("message", onMsg);
          resolve();
        } else if (e.data?.loadError) {
          w.removeEventListener("message", onMsg);
          reject(new Error(e.data.loadError));
        }
      };
      w.addEventListener("message", onMsg);
      w.addEventListener("error", (ev) => reject(new Error(ev.message || "Runner failed to start")), { once: true });
    });
    return this.ready;
  }

  /** Starts the runtime early (e.g. when the workspace opens). */
  warm(): Promise<void> {
    return this.ready ?? this.spawn();
  }

  async run(code: string, stdin: string): Promise<WorkerResult> {
    await this.warm();
    const w = this.worker!;
    const id = ++this.seq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        w.removeEventListener("message", onMsg);
        this.dispose();
        resolve({ stdout: "", stderr: `Time limit exceeded: your code ran longer than ${this.wallMs / 1000} seconds. Check for a loop that never ends.`, ms: this.wallMs, timedOut: true });
      }, this.wallMs);
      const onMsg = (e: MessageEvent) => {
        if (e.data?.id !== id) return;
        clearTimeout(timer);
        w.removeEventListener("message", onMsg);
        resolve({ stdout: e.data.stdout ?? "", stderr: e.data.stderr ?? "", ms: Math.round(e.data.ms ?? 0) });
      };
      w.addEventListener("message", onMsg);
      w.postMessage({ id, code, stdin });
    });
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}
