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
  const t = useT();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  if (!me.data) return <span className="h-5 w-24" aria-hidden />;
  return (
    <div className="flex items-center gap-2 text-small font-semibold">
      {/* XP is a highlight, so it uses brand-secondary (§18.1). */}
      <span
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill bg-brand-secondary px-2.5 py-0.5 text-brand-on-secondary"
        title={t("shell.xp", { n: me.data.xp_total })}
      >
        <Zap className="h-4 w-4" aria-hidden />
        <span className={compact ? "sr-only xs:not-sr-only" : undefined}>{t("shell.xp", { n: me.data.xp_total })}</span>
      </span>
      <span className="inline-flex items-center gap-1 text-fg" title={t("shell.streak", { n: me.data.streak_days })}>
        <Flame className="h-4 w-4 text-status-warning" aria-hidden />
        <span className="sr-only">{t("shell.streak", { n: me.data.streak_days })}</span>
        <span aria-hidden>{me.data.streak_days}</span>
      </span>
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
        <div className="border-t border-amber/30 bg-amber/10 px-4 py-1 text-center font-mono text-caption uppercase tracking-[0.06em] text-fg" role="note">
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
      className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-input focus:bg-fg focus:px-3 focus:py-2 focus:text-surface-raised"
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
        className="flex min-h-touch items-center gap-2 rounded-pill border border-ink bg-surface-raised p-1 text-small font-semibold text-fg hover:border-control sm:pr-2"
      >
        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-pill bg-brand-primary font-mono text-caption text-brand-on">{initials(name)}</span>{" "}
        <span className="hidden max-w-[10rem] truncate lg:inline">{name}</span>
        <ChevronDown className="hidden h-4 w-4 text-fg-muted sm:block" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-card border border-ink bg-surface-raised p-2 shadow-overlay">
          <div className="border-b border-border px-3 pb-2 pt-1">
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
      className="flex min-h-[36px] w-full items-center justify-center gap-2 rounded-input border border-ink px-2 font-mono text-caption uppercase tracking-[0.06em] text-fg-muted hover:border-brand-primary hover:text-brand-primary"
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

  const navLink = (n: NavItem) => {
    const on = active(hrefOf(n), "exact" in n ? n.exact : false);
    return (
      <Link
        key={n.href}
        href={hrefOf(n)}
        aria-current={on ? "page" : undefined}
        title={navHidden ? t(`shell.nav.${n.key}`) : undefined}
        className={cn(
          "flex min-h-touch items-center gap-3 rounded-input px-3 text-small",
          navHidden && "justify-center px-0",
          on ? "bg-wash font-semibold text-fg" : "text-fg-muted hover:bg-wash hover:text-fg",
        )}
      >
        <n.icon className="h-[18px] w-[18px] shrink-0 text-brand-primary" aria-hidden />
        <span className={navHidden ? "sr-only" : undefined}>{t(`shell.nav.${n.key}`)}</span>
      </Link>
    );
  };

  return (
    <RailContext.Provider value={rail}>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <header className="sticky top-0 z-30 border-b border-ink bg-surface-base">
          <div className="flex h-16 items-center gap-3 px-4 md:px-5">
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

        <div className="flex flex-1">
          <aside
            className={cn(
              "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col overflow-y-auto border-r border-ink bg-surface-raised py-6 transition-[width] duration-200 md:flex",
              navHidden ? "w-[60px] px-2" : "w-[208px] px-3",
            )}
          >
            <ColumnToggle hidden={navHidden} onClick={toggleNav} showLabel={t("shell.showNav")} hideLabel={t("shell.hideNav")} side="left" />
            <nav aria-label={t("shell.mainNav")} className="mt-6 flex flex-col gap-1">
              {!navHidden && <MonoLabel as="span" className="mb-2 px-3">{t("shell.sections.desk")}</MonoLabel>}
              {DESK.map(navLink)}
            </nav>
            <nav aria-label={t("shell.accountNav")} className="mt-8 flex flex-col gap-1">
              {!navHidden && <MonoLabel as="span" className="mb-2 px-3">{t("shell.sections.account")}</MonoLabel>}
              {ACCOUNT.map(navLink)}
              <button
                type="button"
                onClick={() => void signOut()}
                title={navHidden ? t("settings.signOut") : undefined}
                className={cn("flex min-h-touch items-center gap-3 rounded-input px-3 text-left text-small text-fg-muted hover:bg-wash hover:text-fg", navHidden && "justify-center px-0")}
              >
                <LogOut className="h-[18px] w-[18px] shrink-0 text-brand-primary" aria-hidden />
                <span className={navHidden ? "sr-only" : undefined}>{t("settings.signOut")}</span>
              </button>
            </nav>
          </aside>

          <main id="main" className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8">
            {children}
          </main>

          {railCount > 0 && (
            <aside
              aria-label={t("shell.railLabel")}
              className={cn(
                "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col overflow-y-auto border-l border-ink py-6 transition-[width] duration-200 min-[1200px]:flex",
                railHidden ? "w-[60px] px-2" : "w-[248px] px-4",
              )}
            >
              <ColumnToggle hidden={railHidden} onClick={toggleRail} showLabel={t("shell.showRail")} hideLabel={t("shell.hideRail")} side="right" />
              <div ref={setRailEl} className={cn("mt-6 flex flex-col gap-3", railHidden && "hidden")} />
            </aside>
          )}
        </div>

        {/* Phone bottom navigation (kept from this codebase: thumbs reach it, §17.2 phone-first). */}
        <nav aria-label={t("shell.mainNav")} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-ink bg-surface-raised md:hidden">
          {DESK.map((n) => {
            const on = active(hrefOf(n), "exact" in n ? n.exact : false);
            return (
              <Link
                key={n.href}
                href={hrefOf(n)}
                aria-current={on ? "page" : undefined}
                className={cn("flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-caption", on ? "font-semibold text-fg" : "text-fg-muted")}
              >
                <span className={cn("flex h-7 w-11 items-center justify-center rounded-input", on && "bg-wash")}>
                  <n.icon className="h-5 w-5 text-brand-primary" aria-hidden />
                </span>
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
