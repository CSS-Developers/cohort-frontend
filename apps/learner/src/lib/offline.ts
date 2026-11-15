"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiRequest } from "./api";

export type QueuedAction = {
  id: string;
  label: string;
  path: string;
  method: string;
  body?: string;
  createdAt: string;
  attempts: number;
};

const QUEUE_KEY = "cohort_offline_queue";
export const QUEUE_EVENT = "cohort:offline-queue";

function read(): QueuedAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? (JSON.parse(raw) as QueuedAction[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(queue: QueuedAction[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  window.dispatchEvent(new CustomEvent(QUEUE_EVENT, { detail: queue.length }));
}

export function queuedActions(): QueuedAction[] {
  return read();
}

export function queuedCount(): number {
  return read().length;
}

export function enqueue(action: Omit<QueuedAction, "id" | "createdAt" | "attempts">): QueuedAction {
  const entry: QueuedAction = {
    ...action,
    id: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  const queue = read();
  const duplicate = queue.some(
    item => item.path === entry.path && item.method === entry.method && item.body === entry.body,
  );
  write(duplicate ? queue : [...queue, entry]);
  return entry;
}

export function dequeue(id: string): void {
  write(read().filter(item => item.id !== id));
}

export function clearQueue(): void {
  write([]);
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 0;
  return true;
}

let flushing: Promise<{ sent: number; failed: number }> | null = null;

export function flushQueue(): Promise<{ sent: number; failed: number }> {
  if (flushing) return flushing;

  flushing = (async () => {
    if (typeof window === "undefined" || !window.navigator.onLine) {
      return { sent: 0, failed: read().length };
    }
    let sent = 0;
    let failed = 0;
    let queue = read();

    for (const item of [...queue]) {
      try {
        await apiRequest(item.path, { method: item.method, body: item.body });
        queue = queue.filter(entry => entry.id !== item.id);
        write(queue);
        sent += 1;
      } catch (error) {
        if (isNetworkError(error)) {
          const updated = read().map(entry =>
            entry.id === item.id ? { ...entry, attempts: entry.attempts + 1 } : entry,
          );
          write(updated);
          failed += 1;
          break;
        }
        queue = queue.filter(entry => entry.id !== item.id);
        write(queue);
      }
    }

    return { sent, failed };
  })().finally(() => {
    flushing = null;
  });

  return flushing;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(window.navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  return online;
}

export function useQueueSize(): number {
  const [size, setSize] = useState(0);

  useEffect(() => {
    const sync = () => setSize(queuedCount());
    sync();
    const onQueue = () => sync();
    window.addEventListener("storage", sync);
    window.addEventListener(QUEUE_EVENT, onQueue);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(QUEUE_EVENT, onQueue);
    };
  }, []);

  return size;
}

export function useOfflineSync(): {
  online: boolean;
  queued: number;
  syncing: boolean;
  syncNow: () => Promise<void>;
} {
  const online = useOnline();
  const queued = useQueueSize();
  const [syncing, setSyncing] = useState(false);

  const syncNow = useCallback(async () => {
    if (!online || queuedCount() === 0) return;
    setSyncing(true);
    try {
      await flushQueue();
    } finally {
      setSyncing(false);
    }
  }, [online]);

  useEffect(() => {
    if (online && queued > 0) void syncNow();
  }, [online, queued, syncNow]);

  return { online, queued, syncing, syncNow };
}

/* ------------------------------------------------------------ data estimates */

export type DataEstimate = { label: string; mb: number; note: string };

export function estimateVideoMb(minutes = 8): number {
  return Math.max(4, Math.round(minutes * 2.2));
}

export function videoEstimate(minutes = 8): DataEstimate {
  return {
    label: `≈ ${estimateVideoMb(minutes)} MB`,
    mb: estimateVideoMb(minutes),
    note: "at 360p; higher quality uses more",
  };
}

export function labEstimate(kind: string): DataEstimate {
  const base = kind === "sql" ? 12 : 22;
  return {
    label: `≈ ${base} MB`,
    mb: base,
    note: "for a typical 30-minute session",
  };
}
