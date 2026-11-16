"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import Kobi from "./Kobi";
import {
  KOBI_QUIET_KEY,
  daySeed,
  kobiAllowed,
  kobiLine,
  kobiPoseFor,
  kobiSurfaceForPath,
  type KobiEvent,
  type KobiPose,
  type KobiSurface,
} from "../lib/kobi";

type Bubble = { id: string; text: string; pose: KobiPose; path: string };

type KobiContextValue = {
  quiet: boolean;
  ready: boolean;
  setQuiet: (value: boolean) => void;
  bubble: Bubble | null;
  say: (id: string, text: string, event: KobiEvent) => void;
  dismiss: (id?: string) => void;
};

const KobiContext = createContext<KobiContextValue | null>(null);

function seenKey(): string {
  return `cohort_kobi_seen_${daySeed()}`;
}

function hasSeen(event: KobiEvent): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(seenKey());
    const seen = raw ? (JSON.parse(raw) as string[]) : [];
    return seen.includes(event);
  } catch {
    return false;
  }
}

function markSeen(event: KobiEvent): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(seenKey());
    const seen = raw ? (JSON.parse(raw) as string[]) : [];
    if (seen.includes(event)) return;
    window.sessionStorage.setItem(seenKey(), JSON.stringify([...seen, event]));
  } catch {
    // Session storage can be blocked; a repeated bubble is not worth an error.
  }
}

export function KobiProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [quiet, setQuietState] = useState(false);
  const [ready, setReady] = useState(false);
  const [bubble, setBubble] = useState<Bubble | null>(null);

  useEffect(() => {
    let stored = false;
    try {
      stored = window.localStorage.getItem(KOBI_QUIET_KEY) === "true";
    } catch {
      stored = false;
    }
    setQuietState(stored);
    setReady(true);
  }, []);

  const setQuiet = useCallback((value: boolean) => {
    setQuietState(value);
    if (value) setBubble(null);
    try {
      window.localStorage.setItem(KOBI_QUIET_KEY, String(value));
    } catch {
      // The preference still holds for this page.
    }
  }, []);

  const say = useCallback(
    (id: string, text: string, event: KobiEvent) => {
      setBubble({ id, text, pose: kobiPoseFor(event), path: pathname });
    },
    [pathname],
  );

  const dismiss = useCallback((id?: string) => {
    setBubble(current => (!id || current?.id === id ? null : current));
  }, []);

  const value = useMemo(
    () => ({ quiet, ready, setQuiet, bubble, say, dismiss }),
    [bubble, dismiss, quiet, ready, say, setQuiet],
  );

  return <KobiContext.Provider value={value}>{children}</KobiContext.Provider>;
}

export function useKobi(): KobiContextValue {
  const context = useContext(KobiContext);
  if (!context) throw new Error("useKobi must be used inside KobiProvider");
  return context;
}

type KobiCalloutProps = {
  event: KobiEvent;
  surface?: KobiSurface;
  message?: string;
  seed?: number;
  label?: string;
};

export function KobiCallout({
  event,
  surface = "learning",
  message,
  seed,
  label,
}: KobiCalloutProps) {
  const id = useId();
  const pathname = usePathname();
  const { quiet, ready, say } = useKobi();

  useEffect(() => {
    if (!ready || quiet || !kobiAllowed(surface) || !kobiAllowed(kobiSurfaceForPath(pathname))) {
      return;
    }
    if (hasSeen(event)) return;
    const text = message ?? kobiLine(event, seed ?? daySeed());
    say(id, text, event);
    markSeen(event);
  }, [event, id, message, pathname, quiet, ready, say, seed, surface]);

  return label ? <span className="sr-only">{label}</span> : null;
}

export function KobiHintButton({
  message,
  seed,
  className = "",
}: {
  message?: string;
  seed?: number;
  className?: string;
}) {
  const id = useId();
  const pathname = usePathname();
  const { quiet, ready, say } = useKobi();

  if (!ready || quiet || !kobiAllowed(kobiSurfaceForPath(pathname))) return null;

  return (
    <button
      type="button"
      className={`kobi-hint-button ${className}`.trim()}
      onClick={() => say(id, message ?? kobiLine("hint", seed ?? daySeed()), "hint")}
    >
      <Kobi pose="hint" size={22} decorative />
      Ask Kobi for a nudge
    </button>
  );
}

export function KobiBubble() {
  const { quiet, ready, bubble, dismiss } = useKobi();
  const pathname = usePathname();

  if (!ready || quiet || !bubble) return null;
  if (bubble.path !== pathname) return null;
  if (!kobiAllowed(kobiSurfaceForPath(pathname))) return null;

  return (
    <aside className="kobi-callout" aria-label="Kobi">
      <Kobi pose={bubble.pose} size={58} decorative />
      <p>{bubble.text}</p>
      <button type="button" onClick={() => dismiss(bubble.id)} aria-label="Dismiss Kobi">
        ×
      </button>
    </aside>
  );
}
