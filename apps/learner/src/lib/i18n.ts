export type Locale = "en" | "tw" | "ga" | "ee" | "fr";

export const localeNames: Record<Locale, string> = {
  en: "English",
  tw: "Twi",
  ga: "Ga",
  ee: "Ewe",
  fr: "Français",
};

const localeTags: Record<Locale, string> = {
  en: "en-GH",
  tw: "ak-GH",
  ga: "gaa-GH",
  ee: "ee-GH",
  fr: "fr-GH",
};

const languageCodes: Record<Locale, string[]> = {
  en: ["en"],
  tw: ["tw", "ak"],
  ga: ["gaa"],
  ee: ["ee"],
  fr: ["fr"],
};

export const LOCALE_KEY = "cohort_locale";

const en = {
  "a11y.skip": "Skip to content",

  "brand.tagline": "Technical skills for real opportunities.",

  "nav.tracks": "Tracks",
  "nav.howItWorks": "How it works",
  "nav.faq": "FAQ",
  "nav.logIn": "Log in",
  "nav.startAssessment": "Start assessment",
  "nav.privacy": "Privacy",
  "nav.contact": "Contact",
  "nav.status": "Status",
  "nav.dashboard": "Dashboard",
  "nav.learningPath": "Learning path",
  "nav.labs": "Labs",
  "nav.exams": "Exams",
  "nav.projects": "Projects",
  "nav.readiness": "Readiness",
  "nav.achievements": "Achievements",
  "nav.challenges": "Challenges",
  "nav.access": "Access & billing",
  "nav.notifications": "Notifications",
  "nav.settings": "Settings",
  "nav.reviewQueue": "Review queue",
  "nav.admin": "Admin console",
  "nav.authoring": "Authoring desk",
  "nav.accountSecurity": "Account security",

  "shell.myDesk": "MY DESK",
  "shell.mentor": "MENTOR",
  "shell.admin": "ADMIN",
  "shell.account": "ACCOUNT",
  "shell.signOut": "Sign out",
  "shell.signingOut": "Signing out…",
  "shell.showNavigation": "Show navigation",
  "shell.hideNavigation": "Hide navigation",
  "shell.showRail": "Show rail",
  "shell.hideRail": "Hide rail",
  "shell.learningNav": "Learning",
  "shell.mentorNav": "Mentor",
  "shell.accountNav": "Account",
  "shell.siteNav": "Main",

  "profile.accountSuffix": "{role} ACCOUNT",
  "profile.previewData": "Preview data",

  "offline.synced": "Back online. Your saved work has been synced.",
  "offline.offline": "You're offline. Your work is saved and will sync when the connection returns.",
  "offline.sending": "{count, plural, one {Back online — sending # saved action…} other {Back online — sending # saved actions…}}",
  "offline.queued": "{count, plural, one {# saved action is waiting to sync.} other {# saved actions are waiting to sync.}}",
  "offline.syncNow": "Sync now",
  "offline.syncing": "Syncing…",
  "offline.help": "Offline help",

  "greeting.morning": "Good morning",
  "greeting.afternoon": "Good afternoon",
  "greeting.evening": "Good evening",
  "greeting.default": "Welcome back",
  "greeting.label": "LEARNER HOME // {date}",
  "greeting.lede": "One focused session today keeps your technical momentum moving.",
  "greeting.offlineNote": "You are offline — progress will sync when the connection returns.",

  "access.active.label": "ACCESS // ACTIVE",
  "access.active.title": "You are clear to keep building.",
  "access.active.body": "Your learning access is active. Keep your weekly momentum and your progress will stay unlocked.",
  "access.active.action": "View learning path",
  "access.atRisk.label": "ACCESS // AT RISK",
  "access.atRisk.title": "Your access needs attention.",
  "access.atRisk.body": "You have been inactive for four days. Complete one focused session before the access window closes.",
  "access.atRisk.action": "Continue learning",
  "access.paused.label": "ACCESS // PAUSED",
  "access.paused.title": "Your learning is on pause.",
  "access.paused.body": "Your progress is safe and submissions are read-only until you resume your access.",
  "access.paused.action": "Resume learning",
  "access.lapsed.label": "ACCESS // LAPSED",
  "access.lapsed.title": "Your comeback route is ready.",
  "access.lapsed.body": "Complete a short comeback challenge or choose a plan to restore full learning access.",
  "access.lapsed.action": "Start comeback",
  "access.daysSince": "days since activity",
  "access.daysWindow": "days active window",

  "settings.label": "ACCOUNT // SETTINGS",
  "settings.title": "Your learning",
  "settings.titleAccent": "your way.",
  "settings.lede": "Manage how Cohort Learn looks, how we reach you, and what happens to your data.",
  "settings.back": "Dashboard",
  "settings.preview": "The API is not connected. Profile edits, preferences and exports stay in this browser so you can see the flow without a backend.",

  "settings.profile.section": "PROFILE",
  "settings.profile.title": "How we know you",
  "settings.security.section": "SECURITY",
  "settings.security.title": "Protect the account",
  "settings.preferences.section": "PREFERENCES",
  "settings.preferences.title": "Make the space yours",
  "settings.notifications.section": "NOTIFICATIONS",
  "settings.notifications.title": "Useful, not noisy",
  "settings.accessibility.section": "ACCESSIBILITY",
  "settings.accessibility.title": "Readable on the phone you own",
  "settings.data.section": "YOUR DATA",
  "settings.data.title": "Take your data with you",
  "settings.status.section": "ACCOUNT STATUS",
  "settings.status.on": "PROTECTED",
  "settings.status.off": "PASSWORD ONLY",
  "settings.status.onBody": "Two-factor is on. Your email and phone are both confirmed.",
  "settings.status.offBody": "Two-factor is off. Add an authenticator app before you sit a certification exam.",
  "settings.status.link": "Security settings",
  "settings.twoFactor.title": "Two-factor authentication",
  "settings.twoFactor.on": "An authenticator code is asked for at every login. Backup codes are available if your phone is lost.",
  "settings.twoFactor.required": "Your role requires it. Set it up now — you cannot reach other pages at login until it is on.",
  "settings.twoFactor.optional": "Optional for learners, strongly recommended before exams. A code at login, not just a password.",
  "settings.twoFactor.enabled": "Enabled",
  "settings.twoFactor.requiredState": "Required",
  "settings.twoFactor.off": "Off",
  "settings.password.title": "Password",
  "settings.password.body": "At least 10 characters, hashed with Argon2id, never logged in plain text.",
  "settings.change": "Change",
  "settings.roles.title": "Roles on this account",
  "settings.roles.body": "{roles}. Roles decide what you can see and whether two-factor is mandatory.",
  "settings.review": "Review",
  "settings.data.note": "Export and deletion work through the same account you are signed in to. No support ticket, no email chain.",

  "settings.appearance": "Appearance",
  "settings.appearanceHint": "Choose the theme for your learning space.",
  "settings.appearanceGroup": "Appearance",
  "settings.theme.light": "Light",
  "settings.theme.dark": "Dark",
  "settings.theme.system": "System",

  "language.title": "Language",
  "language.hint": "English for now. The interface is built so Twi, Ga, Ewe or French can be added without rewriting screens.",
  "language.select": "Interface language",
  "language.option": "{language} — coming later",
  "language.note": "Language choice is shown for transparency: only English copy ships today, and nothing is machine-translated behind your back.",
  "language.coverage": "{translated} of {total} interface strings translated",
  "language.coverageTitle": "Translation coverage",

  "kobi.section": "KOBI",
  "kobi.title": "Your study buddy",
  "kobi.quiet": "Quiet mode",
  "kobi.quietBody": "Kobi gives short scripted nudges and encouragement, never answers. Quiet mode turns off every bubble and hint button. Kobi never appears in the exam room, admin screens or payment pages either way.",
  "kobi.quietOn": "Quiet",
  "kobi.quietOff": "Speaking",
  "kobi.poses": "Seven poses, flat two-colour art, readable at 24px. Motion follows your reduced-motion setting and shows the still pose instead.",

  "error.label": "SOMETHING BROKE // NOT YOUR FAULT",
  "error.title": "This screen",
  "error.titleAccent": "did not load.",
  "error.lede": "Nothing you finished has been lost. Retry the screen first. If it keeps failing, quote the reference below to support — it points at the exact failure.",
  "error.reference": "REFERENCE",
  "error.try": "WHAT TO TRY",
  "error.try1": "Retry once — most failures are a dropped connection.",
  "error.try2": "If you are offline, open the offline page for saved lessons.",
  "error.try3": "Still stuck? Email support with the reference and what you clicked.",
  "error.retry": "Try again",
  "error.digest": "Server digest {digest}. Share it if support asks for it.",

  "notFound.label": "HTTP 404 // NO SUCH PAGE",
  "notFound.title": "This page",
  "notFound.titleAccent": "is not here.",
  "notFound.lede": "The link may be old, or the lesson may have moved to a different module. Everything you have finished is still saved.",
  "notFound.browseTracks": "Browse tracks",
  "notFound.certificates": "Certificates",
  "notFound.popular": "POPULAR PAGES",
  "notFound.allTracks": "All tracks and modules",
  "notFound.labs": "Hands-on labs",
  "notFound.readiness": "Certification readiness",
  "notFound.settings": "Account settings",
  "notFound.stuck": "STILL STUCK?",
  "notFound.stuckBody": "Email support with the address you tried. We would rather fix a broken link than let you guess.",
  "notFound.contact": "Contact support",
} as const;

export type MessageKey = keyof typeof en;

const fr: Partial<Record<MessageKey, string>> = {};

export const messages: Record<Locale, Partial<Record<MessageKey, string>>> = {
  en,
  tw: {},
  ga: {},
  ee: {},
  fr,
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in localeNames;
}

export function localeTag(locale: Locale): string {
  return localeTags[locale] ?? localeTags.en;
}

function pluralValue(
  message: string,
  locale: Locale,
  params: Record<string, string | number>,
): string {
  const marker = ", plural,";
  let guard = 0;
  let result = message;
  while (result.includes(marker) && guard < 10) {
    guard += 1;
    const markerIndex = result.indexOf(marker);
    const open = result.lastIndexOf("{", markerIndex);
    if (open === -1) break;
    const name = result.slice(open + 1, markerIndex).trim();
    const raw = params[name];
    if (raw === undefined) break;
    let depth = 0;
    let close = result.length - 1;
    for (let index = open; index < result.length; index += 1) {
      if (result[index] === "{") depth += 1;
      if (result[index] === "}") {
        depth -= 1;
        if (depth === 0) {
          close = index;
          break;
        }
      }
    }
    const body = result.slice(markerIndex + marker.length, close);
    const categories: Record<string, string> = {};
    const categoryPattern = /(zero|one|two|few|many|other)\s*\{/g;
    let match: RegExpExecArray | null;
    while ((match = categoryPattern.exec(body))) {
      const start = match.index + match[0].length - 1;
      let innerDepth = 0;
      let end = body.length - 1;
      for (let index = start; index < body.length; index += 1) {
        if (body[index] === "{") innerDepth += 1;
        if (body[index] === "}") {
          innerDepth -= 1;
          if (innerDepth === 0) {
            end = index;
            break;
          }
        }
      }
      categories[match[1]] = body.slice(start + 1, end);
    }
    const count = Number(raw);
    const category = new Intl.PluralRules(localeTag(locale)).select(count);
    const chosen = categories[category] ?? categories.other ?? categories.one ?? "";
    result = result.slice(0, open) + chosen.replace(/#/g, String(raw)) + result.slice(close + 1);
  }
  return result;
}

function interpolate(message: string, params: Record<string, string | number>): string {
  return message.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params: Record<string, string | number> = {},
): string {
  const template = messages[locale]?.[key] ?? messages.en[key] ?? key;
  return interpolate(pluralValue(template, locale, params), params);
}

export function localeCoverage(locale: Locale): {
  translated: number;
  total: number;
  percent: number;
} {
  const total = Object.keys(en).length;
  const catalog = messages[locale] ?? {};
  const translated = (Object.keys(en) as MessageKey[]).filter(key => {
    const value = catalog[key];
    return typeof value === "string" && value.trim().length > 0;
  }).length;
  return { translated, total, percent: total === 0 ? 0 : Math.round((translated / total) * 100) };
}

export function shippedLocales(): Locale[] {
  return (Object.keys(localeNames) as Locale[]).filter(locale => localeCoverage(locale).translated > 0);
}

export function plannedLocales(source: Locale = "en"): Locale[] {
  return (Object.keys(localeNames) as Locale[]).filter(
    locale => locale !== source && localeCoverage(locale).translated === 0,
  );
}

export function resolveLocale(candidates: readonly string[]): Locale {
  const shipped = shippedLocales();
  for (const candidate of candidates) {
    const language = candidate.toLowerCase().split(/[-_]/)[0];
    const match = shipped.find(locale => languageCodes[locale].includes(language));
    if (match) return match;
  }
  return "en";
}

export function readStoredLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const stored = window.localStorage.getItem(LOCALE_KEY);
  if (isLocale(stored) && shippedLocales().includes(stored)) return stored;
  const languages = window.navigator.languages?.length
    ? window.navigator.languages
    : [window.navigator.language];
  return resolveLocale(languages.filter(Boolean));
}

export function formatDate(
  value: Date | string | number,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "short" },
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(localeTag(locale), options).format(date);
  } catch {
    return new Intl.DateTimeFormat(localeTag("en"), options).format(date);
  }
}

export function formatNumber(
  value: number,
  locale: Locale,
  options: Intl.NumberFormatOptions = {},
): string {
  try {
    return new Intl.NumberFormat(localeTag(locale), options).format(value);
  } catch {
    return new Intl.NumberFormat(localeTag("en"), options).format(value);
  }
}

export const localeInitScript = `(function(){try{var s=localStorage.getItem("${LOCALE_KEY}");var m={en:"en-GH",tw:"ak-GH",ga:"gaa-GH",ee:"ee-GH",fr:"fr-GH"};document.documentElement.lang=m[s]||"en-GH";}catch(e){}})();`;
