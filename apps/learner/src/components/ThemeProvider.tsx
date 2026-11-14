"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemeChoice = "light" | "dark" | "system";

const STORAGE_KEY = "cohort_theme";

const ThemeContext = createContext<{ theme: ThemeChoice; resolved: "light" | "dark"; setTheme: (next: ThemeChoice) => void }>({
  theme: "system",
  resolved: "light",
  setTheme: () => undefined,
});

function systemPrefersDark() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function apply(theme: ThemeChoice) {
  const dark = theme === "dark" || (theme === "system" && systemPrefersDark());
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial: ThemeChoice = stored === "light" || stored === "dark" ? stored : "system";
    setThemeState(initial);
    apply(initial);
    setResolved(document.documentElement.dataset.theme === "dark" ? "dark" : "light");

    const query = window.matchMedia("(prefers-color-scheme: dark)");
    function onChange() {
      setThemeState(current => {
        if (current === "system") {
          apply("system");
          setResolved(systemPrefersDark() ? "dark" : "light");
        }
        return current;
      });
    }
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const setTheme = useCallback((next: ThemeChoice) => {
    setThemeState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    apply(next);
    setResolved(next === "system" ? (systemPrefersDark() ? "dark" : "light") : next);
  }, []);

  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export const themeInitScript = `(function(){try{var t=localStorage.getItem("${STORAGE_KEY}");var d=t==="dark"||((t===null||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
