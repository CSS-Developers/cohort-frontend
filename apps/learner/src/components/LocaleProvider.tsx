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
import {
  LOCALE_KEY,
  formatDate as formatDateWith,
  formatNumber as formatNumberWith,
  localeCoverage,
  localeNames,
  localeTag,
  plannedLocales,
  readStoredLocale,
  shippedLocales,
  translate,
  type Locale,
  type MessageKey,
} from "../lib/i18n";

type LocaleValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  formatDate: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  available: Locale[];
  planned: Locale[];
  names: Record<Locale, string>;
  tag: string;
  coverage: (locale: Locale) => { translated: number; total: number; percent: number };
};

const LocaleContext = createContext<LocaleValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const available = useMemo(() => shippedLocales(), []);
  const planned = useMemo(() => plannedLocales(), []);

  useEffect(() => {
    setLocaleState(readStoredLocale());
  }, []);

  useEffect(() => {
    document.documentElement.lang = localeTag(locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    if (!shippedLocales().includes(next)) return;
    setLocaleState(next);
    document.documentElement.lang = localeTag(next);
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      /* storage can be unavailable in private mode; the session still switches */
    }
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number>) => translate(locale, key, params),
    [locale],
  );

  const formatDate = useCallback(
    (value: Date | string | number, options?: Intl.DateTimeFormatOptions) =>
      formatDateWith(value, locale, options),
    [locale],
  );

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => formatNumberWith(value, locale, options),
    [locale],
  );

  const value = useMemo<LocaleValue>(
    () => ({
      locale,
      setLocale,
      t,
      formatDate,
      formatNumber,
      available,
      planned,
      names: localeNames,
      tag: localeTag(locale),
      coverage: localeCoverage,
    }),
    [available, formatDate, formatNumber, locale, planned, setLocale, t],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used inside LocaleProvider");
  return context;
}
