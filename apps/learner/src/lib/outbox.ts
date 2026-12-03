"use client";
/*
 * Offline outbox (§21.3 "Queued work"). Lesson completions (and, later, quiz
 * answers from Johnson's quiz screens) made offline are stored here and sent
 * when the connection returns. Exams are excluded: they need a connection.
 */
import { api } from "./api";

export type OutboxItem =
  | { kind: "complete_unit"; unitId: string; body: { check_answers: Record<string, string>; reached_end: boolean }; queuedAt: string };

const KEY = "cohort-outbox";

export function readOutbox(): OutboxItem[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as OutboxItem[];
  } catch {
    return [];
  }
}
function write(items: OutboxItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("cohort-outbox"));
}

export function enqueue(item: OutboxItem) {
  const items = readOutbox().filter((i) => !(i.kind === item.kind && i.unitId === item.unitId));
  write([...items, item]);
}

let flushing = false;
/** Sends queued items in order. Stops at the first network failure; drops items the server rejects. */
export async function flushOutbox(): Promise<number> {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let sent = 0;
  try {
    let items = readOutbox();
    while (items.length) {
      const item = items[0]!;
      try {
        if (item.kind === "complete_unit") await api.completeUnit(item.unitId, item.body);
        sent++;
      } catch (e) {
        if (!navigator.onLine || (e instanceof TypeError)) break; // still offline
        // rejected by the server (e.g. wrong answers): drop it, the learner will see the lesson as not complete
      }
      items = items.slice(1);
      write(items);
    }
  } finally {
    flushing = false;
  }
  return sent;
}
