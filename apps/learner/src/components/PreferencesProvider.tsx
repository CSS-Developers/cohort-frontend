"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type TextSize = "default" | "large" | "larger";

type PreferencesValue = {
  dataSaver: boolean;
  setDataSaver: (value: boolean) => void;
  textSize: TextSize;
  setTextSize: (value: TextSize) => void;
  reducedMotion: boolean;
  animations: boolean;
  setAnimations: (value: boolean) => void;
};

const DATA_SAVER_KEY = "cohort_data_saver";
const TEXT_SIZE_KEY = "cohort_text_size";
const ANIMATIONS_KEY = "cohort_animations";

const PreferencesContext = createContext<PreferencesValue | null>(null);

function readBool(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  return raw === null ? fallback : raw === "true";
}

function readTextSize(): TextSize {
  if (typeof window === "undefined") return "default";
  const raw = window.localStorage.getItem(TEXT_SIZE_KEY);
  return raw === "large" || raw === "larger" ? raw : "default";
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [dataSaver, setDataSaverState] = useState(false);
  const [textSize, setTextSizeState] = useState<TextSize>("default");
  const [animations, setAnimationsState] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setDataSaverState(readBool(DATA_SAVER_KEY, false));
    setTextSizeState(readTextSize());
    setAnimationsState(readBool(ANIMATIONS_KEY, true));
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.saver = dataSaver ? "on" : "off";
  }, [dataSaver]);

  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
  }, [textSize]);

  useEffect(() => {
    document.documentElement.dataset.animations = animations ? "on" : "off";
  }, [animations]);

  const setDataSaver = useCallback((value: boolean) => {
    setDataSaverState(value);
    window.localStorage.setItem(DATA_SAVER_KEY, String(value));
  }, []);

  const setTextSize = useCallback((value: TextSize) => {
    setTextSizeState(value);
    window.localStorage.setItem(TEXT_SIZE_KEY, value);
  }, []);

  const setAnimations = useCallback((value: boolean) => {
    setAnimationsState(value);
    window.localStorage.setItem(ANIMATIONS_KEY, String(value));
  }, []);

  const value = useMemo<PreferencesValue>(
    () => ({
      dataSaver,
      setDataSaver,
      textSize,
      setTextSize,
      reducedMotion,
      animations,
      setAnimations,
    }),
    [animations, dataSaver, reducedMotion, setAnimations, setDataSaver, setTextSize, textSize],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesValue {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("usePreferences must be used inside PreferencesProvider");
  return context;
}

export function useOptionalPreferences(): PreferencesValue | null {
  return useContext(PreferencesContext);
}

export const preferencesInitScript = `(function(){try{var d=document.documentElement;var s=localStorage.getItem("${DATA_SAVER_KEY}");d.dataset.saver=s==="true"?"on":"off";var t=localStorage.getItem("${TEXT_SIZE_KEY}");d.dataset.textSize=t==="large"||t==="larger"?t:"default";var a=localStorage.getItem("${ANIMATIONS_KEY}");d.dataset.animations=a==="false"?"off":"on";}catch(e){}})();`;
