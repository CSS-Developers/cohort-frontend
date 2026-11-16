import { expect, test } from "vitest";
import {
  formatDate,
  formatNumber,
  isLocale,
  localeCoverage,
  localeNames,
  localeTag,
  messages,
  plannedLocales,
  resolveLocale,
  shippedLocales,
  translate,
  type MessageKey,
} from "./i18n";

test("English is the shipped catalogue and every string is filled in", () => {
  const english = messages.en as Record<string, string>;
  const empty = Object.entries(english).filter(([, value]) => value.trim().length === 0);
  expect(empty).toEqual([]);
  expect(shippedLocales()).toEqual(["en"]);
  expect(localeCoverage("en").percent).toBe(100);
});

test("planned languages are registered but not shipped", () => {
  expect(plannedLocales().sort()).toEqual(["ee", "fr", "ga", "tw"]);
  expect(localeNames.tw).toBe("Twi");
  expect(localeCoverage("fr")).toEqual({ translated: 0, total: Object.keys(messages.en).length, percent: 0 });
});

test("missing translations fall back to English instead of showing a key", () => {
  expect(translate("fr", "nav.dashboard")).toBe("Dashboard");
  expect(translate("tw", "shell.signOut")).toBe("Sign out");
  expect(translate("ga", "error.retry")).toBe("Try again");
});

test("interpolation fills named parameters and leaves unknown ones alone", () => {
  expect(translate("en", "greeting.label", { date: "MONDAY, 16 NOV" })).toBe(
    "LEARNER HOME // MONDAY, 16 NOV",
  );
  expect(translate("en", "profile.accountSuffix", { role: "learner" })).toBe("learner ACCOUNT");
  expect(translate("en", "error.digest", {})).toBe("Server digest {digest}. Share it if support asks for it.");
});

test("plural messages pick the right English form", () => {
  expect(translate("en", "offline.queued", { count: 0 })).toBe("0 saved actions are waiting to sync.");
  expect(translate("en", "offline.queued", { count: 1 })).toBe("1 saved action is waiting to sync.");
  expect(translate("en", "offline.queued", { count: 4 })).toBe("4 saved actions are waiting to sync.");
  expect(translate("en", "offline.sending", { count: 1 })).toBe(
    "Back online — sending 1 saved action…",
  );
  expect(translate("en", "offline.sending", { count: 9 })).toBe(
    "Back online — sending 9 saved actions…",
  );
});

test("an unknown key is returned verbatim so the gap is visible", () => {
  expect(translate("en", "not.a.key" as MessageKey)).toBe("not.a.key");
});

test("locale tags point at real CLDR data for every registered language", () => {
  expect(localeTag("en")).toBe("en-GH");
  expect(localeTag("tw")).toBe("ak-GH");
  expect(localeTag("ee")).toBe("ee-GH");
  expect(Intl.DateTimeFormat.supportedLocalesOf([localeTag("fr"), localeTag("ga")]).length).toBe(2);
});

test("dates and numbers follow the active locale", () => {
  const date = new Date(2026, 10, 16, 9, 0);
  const english = formatDate(date, "en");
  const french = formatDate(date, "fr");
  expect(english).toContain("Nov");
  expect(french).not.toBe(english);
  expect(formatNumber(1234.5, "en")).toBe("1,234.5");
  expect(formatNumber(1234.5, "fr")).toContain(",5");
});

test("browser candidates only resolve to languages that actually ship", () => {
  expect(resolveLocale(["fr-FR", "en-GB"])).toBe("en");
  expect(resolveLocale(["ak-GH"])).toBe("en");
  expect(resolveLocale([])).toBe("en");
  expect(isLocale("tw")).toBe(true);
  expect(isLocale("de")).toBe(false);
});
