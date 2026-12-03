"use client";
/*
 * Translation layer (§21.4). All user-facing text lives in each app's
 * messages/<locale>.json. English only for v1; adding Twi, Ga, Ewe or French
 * means adding a file, not changing screens.
 */
import * as React from "react";
import { translate, type Messages, type Vars } from "./i18n-core";

const I18nContext = React.createContext<{ locale: string; messages: Messages } | null>(null);

export function I18nProvider({ locale, messages, children }: { locale: string; messages: Messages; children: React.ReactNode }) {
  const value = React.useMemo(() => ({ locale, messages }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() {
  const ctx = React.useContext(I18nContext);
  if (!ctx) throw new Error("useT must be used inside <I18nProvider>");
  const { messages, locale } = ctx;
  return React.useCallback(
    (key: string, vars?: Vars) => translate(messages, key, vars),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [messages, locale],
  );
}
