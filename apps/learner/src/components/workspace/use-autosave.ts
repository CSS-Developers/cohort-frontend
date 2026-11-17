"use client";
import * as React from "react";
import type { Language } from "@cohort/api-client";
import { api } from "@/lib/api";

export type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: Date } | { kind: "failed" };

const localKey = (unitId: string) => `cohort-draft-${unitId}`;

export function readLocalDraft(unitId: string): { language: Language; code: string; at: number } | null {
  try {
    return JSON.parse(localStorage.getItem(localKey(unitId)) ?? "null");
  } catch {
    return null;
  }
}

/**
 * Autosave (§3.2): to the server every 10 seconds when changed and on every run.
 * Every keystroke is also mirrored to localStorage, so a dropped connection loses nothing.
 */
export function useAutosave(unitId: string, language: Language, code: string, ready: boolean) {
  const [state, setState] = React.useState<SaveState>({ kind: "idle" });
  const lastSaved = React.useRef<string>("");
  const latest = React.useRef({ language, code });
  latest.current = { language, code };

  React.useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(localKey(unitId), JSON.stringify({ language, code, at: Date.now() }));
    } catch {
      /* ignore */
    }
  }, [unitId, language, code, ready]);

  const saveNow = React.useCallback(async () => {
    const { language: l, code: c } = latest.current;
    const sig = `${l}\u0000${c}`;
    if (sig === lastSaved.current) return;
    setState({ kind: "saving" });
    try {
      await api.saveDraft(unitId, { language: l, code: c });
      lastSaved.current = sig;
      setState({ kind: "saved", at: new Date() });
    } catch {
      setState({ kind: "failed" });
    }
  }, [unitId]);

  const markClean = React.useCallback((l: Language, c: string) => {
    lastSaved.current = `${l}\u0000${c}`;
  }, []);

  React.useEffect(() => {
    if (!ready) return;
    const id = setInterval(() => void saveNow(), 10_000);
    const onHide = () => document.visibilityState === "hidden" && void saveNow();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", saveNow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", saveNow);
    };
  }, [ready, saveNow]);

  return { state, saveNow, markClean };
}
