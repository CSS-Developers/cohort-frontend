"use client";
/*
 * Learner app shell in branch A's layout (docs/DESIGN_MERGE_PLAN.md): a sticky top bar with the
 * wordmark and profile menu, a fixed left navigation with mono section labels, the page, and an
 * optional right rail that pages fill with <PageRail>. Both side columns can be hidden.
 * Kept from this codebase: XP and streak in the top bar (§17.3 #3) and the phone bottom bar.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  ChevronDown,
  FolderGit2,
  Gauge,
  Home,
  LogOut,
  Map,
  Moon,
  Settings,
  Sun,
  Flame,
  Wallet,
  Zap,
} from "lucide-react";
import { cn, IconButton, MonoLabel, OfflineBanner, useT, Wordmark } from "@cohort/ui";
import { api, qk, USE_MOCK } from "@/lib/api";
import { useOnline } from "@/lib/online";
import { useSignOut } from "@/lib/session";
import { usePrefs } from "@/lib/prefs";
import { useCurrentTrack } from "@/lib/use-track";
import { StreakButton, XpButton } from "./header-pop";
import { NotificationBell } from "./notification-bell";

const NAV_HIDDEN_KEY = "cohort-nav-hidden";
const RAIL_HIDDEN_KEY = "cohort-rail-hidden";

const DESK = [
  { href: "/", key: "home", icon: Home, exact: true },
  { href: "/learn/cybersecurity", key: "learn", icon: Map },
  { href: "/projects", key: "projects", icon: FolderGit2 },
  // Readiness is in the phone bar too: "Readiness is front and center" (§17.2).
  { href: "/readiness", key: "readiness", icon: Gauge },
  { href: "/achievements", key: "achievements", icon: Award },
] as const;
const ACCOUNT = [
  { href: "/billing", key: "billing", icon: Wallet },
  { href: "/settings", key: "settings", icon: Settings },
] as const;
type NavItem = (typeof DESK)[number] | (typeof ACCOUNT)[number];

/* ---------- Pieces shared with the focus shell ---------- */

export function XpStreak({ compact }: { compact?: boolean }) {
  // Streak first: it's the habit that matters most (design/REDESIGN.md). Each opens a small card.
  return (
    <div className="flex items-center gap-0.5 font-mono text-small font-semibold">
      <StreakButton />
      <XpButton compact={compact} />
    </div>
  );
}

export function ThemeToggle() {
  const t = useT();
  const { prefs, set } = usePrefs();
  // Work out the theme from the saved choice, not from the page class: this effect runs before the
  // provider updates the class, so reading it made the second click a no-op.
  const [systemDark, setSystemDark] = React.useState(false);
  React.useEffect(() => setSystemDark(window.matchMedia("(prefers-color-scheme: dark)").matches), []);
  const dark = prefs.theme === "dark" || (prefs.theme === "system" && systemDark);
  return (
    <IconButton label={t("shell.toggleTheme")} onClick={() => set({ theme: dark ? "light" : "dark" })}>
      {dark ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
    </IconButton>
  );
}

export function StatusBanners() {
  const t = useT();
  const online = useOnline();
  return (
    <>
      {!online && <OfflineBanner message={t("common.offline")} />}
      {USE_MOCK && (
        <div className="bg-amber/10 px-4 py-1 text-center text-caption font-bold text-fg" role="note">
          {t("common.mockBanner")}
        </div>
      )}
    </>
  );
}

export function SkipLink() {
  const t = useT();
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:inline-flex focus:min-h-touch focus:items-center focus:rounded-input focus:bg-fg focus:px-4 focus:py-2 focus:font-bold focus:text-surface-raised"
    >
      {t("common.skipToContent")}
    </a>
  );
}

/* ---------- Profile menu (A's avatar, name and chevron) ---------- */

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function ProfileMenu() {
  const t = useT();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  const signOut = useSignOut();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  if (!me.data) return <span className="h-10 w-10 rounded-pill bg-surface-sunken" aria-hidden />;
  const name = me.data.name;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t("shell.profileMenu", { name, initials: initials(name) })}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-input p-1 text-small font-bold text-fg hover:bg-surface-sunken sm:pr-2"
      >
        <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-input bg-brand-primary font-mono text-small font-semibold text-brand-on">{initials(name)}</span>{" "}
        <span className="hidden max-w-[10rem] truncate lg:inline">{name}</span>
        <ChevronDown className="hidden h-4 w-4 text-fg-muted sm:block" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-card bg-surface-raised p-2 shadow-overlay shadow-card">
          <div className="px-3 pb-2 pt-1">
            <p className="truncate text-small font-semibold text-fg">{name}</p>
            <p className="truncate text-caption text-fg-muted">{me.data.email ?? me.data.phone}</p>
          </div>
          <div className="flex flex-col pt-1">
            {ACCOUNT.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="flex min-h-touch items-center gap-3 rounded-input px-3 text-small text-fg hover:bg-surface-sunken">
                <n.icon className="h-4 w-4 text-brand-primary" aria-hidden />
                {t(`shell.nav.${n.key}`)}
              </Link>
            ))}
            <button type="button" onClick={() => void signOut()} className="flex min-h-touch items-center gap-3 rounded-input px-3 text-left text-small text-fg hover:bg-surface-sunken">
              <LogOut className="h-4 w-4 text-brand-primary" aria-hidden />
              {t("settings.signOut")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Right rail: pages render <PageRail> and its content moves into the rail ---------- */

const RailContext = React.createContext<{ el: HTMLElement | null; register: () => () => void }>({ el: null, register: () => () => {} });

/** Content for the right rail on wide screens (A's rail cards). Not shown below 1200px, so keep it supplementary. */
export function PageRail({ children }: { children: React.ReactNode }) {
  const { el, register } = React.useContext(RailContext);
  React.useEffect(() => register(), [register]);
  return el ? createPortal(children, el) : null;
}

function useStoredFlag(key: string): [boolean, () => void] {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    try {
      setOn(localStorage.getItem(key) === "1");
    } catch {}
  }, [key]);
  const toggle = () =>
    setOn((v) => {
      try {
        localStorage.setItem(key, v ? "0" : "1");
      } catch {}
      return !v;
    });
  return [on, toggle];
}

function ColumnToggle({ hidden, onClick, showLabel, hideLabel, side }: { hidden: boolean; onClick: () => void; showLabel: string; hideLabel: string; side: "left" | "right" }) {
  const Icon = (side === "left") === hidden ? ArrowRight : ArrowLeft;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={!hidden}
      title={hidden ? showLabel : hideLabel}
      className={cn("flex min-h-touch w-full items-center gap-2 rounded-input px-3 text-small text-fg-muted hover:bg-surface-sunken hover:text-fg", hidden && "justify-center px-0")}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className={hidden ? "sr-only" : "truncate"}>{hidden ? showLabel : hideLabel}</span>
    </button>
  );
}

/* ---------- Shell ---------- */

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const pathname = usePathname();
  const signOut = useSignOut();
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));
  // Learn goes to the learner's own track, not a fixed one.
  const { enrollment } = useCurrentTrack();
  const hrefOf = (n: NavItem) => (n.key === "learn" && enrollment ? `/learn/${enrollment.track_slug}` : n.href);
  const [navHidden, toggleNav] = useStoredFlag(NAV_HIDDEN_KEY);
  const [railHidden, toggleRail] = useStoredFlag(RAIL_HIDDEN_KEY);

  const [railEl, setRailEl] = React.useState<HTMLElement | null>(null);
  const [railCount, setRailCount] = React.useState(0);
  const register = React.useCallback(() => {
    setRailCount((c) => c + 1);
    return () => setRailCount((c) => c - 1);
  }, []);
  const rail = React.useMemo(() => ({ el: railEl, register }), [railEl, register]);
  // The page scrolls inside <main> from tablet up, so start each new page at the top.
  const mainRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  const navLink = (n: NavItem) => {
    const on = active(hrefOf(n), "exact" in n ? n.exact : false);
    return (
      <Link
        key={n.href}
        href={hrefOf(n)}
        aria-current={on ? "page" : undefined}
        title={navHidden ? t(`shell.nav.${n.key}`) : undefined}
        className={cn(
          "relative flex min-h-[44px] items-center gap-3 rounded-input px-3 text-[15px] transition-colors",
          navHidden && "justify-center px-0",
          on
            ? "bg-wash font-semibold text-brand-primary before:absolute before:-left-3 before:top-2.5 before:h-6 before:w-[3px] before:rounded-r before:bg-brand-primary"
            : "font-medium text-fg-muted hover:bg-surface-sunken hover:text-fg",
        )}
      >
        <n.icon className={cn("h-5 w-5 shrink-0", on ? "text-brand-primary" : "text-fg-muted")} strokeWidth={on ? 2.25 : 2} aria-hidden />
        <span className={navHidden ? "sr-only" : undefined}>{t(`shell.nav.${n.key}`)}</span>
      </Link>
    );
  };

  return (
    <RailContext.Provider value={rail}>
      {/* From tablet up the shell is a fixed frame: header, nav and rail stay put and only the page scrolls. */}
      <div className="flex min-h-dvh flex-col md:h-dvh md:overflow-hidden">
        <SkipLink />
        <header className="sticky top-0 z-30 shrink-0 bg-surface-raised/95 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 md:px-5">
            <Link href="/" aria-label={t("shell.appName")} className="flex min-h-touch items-center">
              <Wordmark />
            </Link>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <XpStreak compact />
              <NotificationBell />
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>
              <ProfileMenu />
            </div>
          </div>
          <StatusBanners />
        </header>

        <div className="flex flex-1 md:min-h-0">
          <aside
            className={cn(
              "hidden shrink-0 flex-col overflow-y-auto bg-surface-raised py-5 transition-[width] duration-200 md:flex",
              navHidden ? "w-[68px] px-2" : "w-[216px] px-3",
            )}
          >
            <nav aria-label={t("shell.mainNav")} className="flex flex-col gap-0.5">
              {!navHidden && <MonoLabel as="span" className="mb-2 px-3">{t("shell.sections.desk")}</MonoLabel>}
              {DESK.map(navLink)}
            </nav>
            <nav aria-label={t("shell.accountNav")} className="mt-7 flex flex-col gap-0.5">
              {!navHidden && <MonoLabel as="span" className="mb-2 px-3">{t("shell.sections.account")}</MonoLabel>}
              {ACCOUNT.map(navLink)}
              <button
                type="button"
                onClick={() => void signOut()}
                title={navHidden ? t("settings.signOut") : undefined}
                className={cn("flex min-h-[44px] items-center gap-3 rounded-input px-3 text-left text-[15px] font-medium text-fg-muted hover:bg-surface-sunken hover:text-fg", navHidden && "justify-center px-0")}
              >
                <LogOut className="h-5 w-5 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden />
                <span className={navHidden ? "sr-only" : undefined}>{t("settings.signOut")}</span>
              </button>
            </nav>
            {/* Collapse control at the bottom, out of the way of the links. */}
            <div className="mt-auto pt-6">
              <ColumnToggle hidden={navHidden} onClick={toggleNav} showLabel={t("shell.showNav")} hideLabel={t("shell.hideNav")} side="left" />
            </div>
          </aside>

          <main ref={mainRef} id="main" className="min-w-0 flex-1 px-4 pb-28 pt-5 md:overflow-y-auto md:px-8 md:pb-12 md:pt-7 xl:px-10">
            {children}
          </main>

          {railCount > 0 && (
            <aside
              aria-label={t("shell.railLabel")}
              className={cn(
                "hidden shrink-0 flex-col overflow-y-auto py-6 transition-[width] duration-200 min-[1200px]:flex",
                railHidden ? "w-[68px] px-2" : "w-[320px] px-4",
              )}
            >
              <div ref={setRailEl} className={cn("flex flex-col gap-3", railHidden && "hidden")} />
              <div className="mt-auto pt-6">
                <ColumnToggle hidden={railHidden} onClick={toggleRail} showLabel={t("shell.showRail")} hideLabel={t("shell.hideRail")} side="right" />
              </div>
            </aside>
          )}
        </div>

        {/* Phone bottom navigation (kept from this codebase: thumbs reach it, §17.2 phone-first). */}
        <nav aria-label={t("shell.mainNav")} className="fixed inset-x-0 bottom-0 z-30 flex bg-surface-raised/95 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
          {DESK.map((n) => {
            const on = active(hrefOf(n), "exact" in n ? n.exact : false);
            return (
              <Link
                key={n.href}
                href={hrefOf(n)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[12px] transition-colors active:scale-95",
                  on ? "font-semibold text-brand-primary" : "font-medium text-fg-muted",
                )}
              >
                {/* Active marker: a short bar on the top edge, not a filled pill. */}
                {on && <span aria-hidden className="absolute inset-x-[30%] top-0 h-[3px] rounded-b bg-brand-primary" />}
                <n.icon className={cn("h-[22px] w-[22px]", on ? "text-brand-primary" : "text-fg-muted")} strokeWidth={on ? 2.25 : 1.9} aria-hidden />
                {/* Short label where the full one doesn't fit five across a 360px phone. */}
                <span className="max-w-full truncate px-0.5">{t(n.key === "achievements" ? "shell.navShort.achievements" : `shell.nav.${n.key}`)}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </RailContext.Provider>
  );
}
