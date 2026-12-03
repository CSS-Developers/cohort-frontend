"use client";
import * as React from "react";

export type Theme = "light" | "dark" | "system";
export interface Prefs {
  theme: Theme;
  /** The code workspace is dark by default (§17.1) unless the learner picks light. */
  workspaceTheme: "dark" | "light";
  dataSaver: boolean;
  /** Daily XP goal the learner picked (Duolingo-style: casual 10, regular 20, serious 30, intense 50). */
  dailyGoalXp: number;
}

const KEY = "cohort-prefs";
const defaults: Prefs = { theme: "system", workspaceTheme: "dark", dataSaver: false, dailyGoalXp: 20 };

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    return { ...defaults, dataSaver: !!saveData, ...(raw ? (JSON.parse(raw) as Partial<Prefs>) : {}) };
  } catch {
    return defaults;
  }
}

const PrefsContext = React.createContext<{ prefs: Prefs; set: (p: Partial<Prefs>) => void }>({ prefs: defaults, set: () => {} });

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = React.useState<Prefs>(defaults);

  React.useEffect(() => setPrefs(read()), []);

  React.useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark = prefs.theme === "dark" || (prefs.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.classList.toggle("dark", dark);
    };
    apply();
    root.classList.toggle("data-saver", prefs.dataSaver);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [prefs]);

  const set = React.useCallback((p: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return <PrefsContext.Provider value={{ prefs, set }}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => React.useContext(PrefsContext);

/** Inline script that sets the theme class before first paint, to avoid a flash. */
export const themeBootScript = `(function(){try{var p=JSON.parse(localStorage.getItem('${KEY}')||'{}');var t=p.theme||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');if(p.dataSaver)document.documentElement.classList.add('data-saver');}catch(e){}})();`;
