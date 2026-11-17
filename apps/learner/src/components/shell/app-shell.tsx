"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Award, FolderGit2, Gauge, Home, LogOut, Map, Moon, Settings, Sun, Flame, Wallet, Zap } from "lucide-react";
import { cn, IconButton, Kobi, OfflineBanner, useT } from "@cohort/ui";
import { api, qk, USE_MOCK } from "@/lib/api";
import { useOnline } from "@/lib/online";
import { useSignOut } from "@/lib/session";
import { usePrefs } from "@/lib/prefs";
import { useCurrentTrack } from "@/lib/use-track";
import { NotificationBell } from "./notification-bell";

const NAV = [
  { href: "/", key: "home", icon: Home, exact: true },
  { href: "/learn/cybersecurity", key: "learn", icon: Map },
  { href: "/projects", key: "projects", icon: FolderGit2 },
  // Johnson's screens (M08, M12). Links are in place so routing is final.
  // Readiness is in the phone nav too: "Readiness is front and center" (§17.2).
  { href: "/readiness", key: "readiness", icon: Gauge },
  { href: "/achievements", key: "achievements", icon: Award },
  // On phones, Billing and Settings are reached from the header and from Settings.
  { href: "/billing", key: "billing", icon: Wallet, desktopOnly: true },
  { href: "/settings", key: "settings", icon: Settings, desktopOnly: true },
] as const;

export function XpStreak({ compact }: { compact?: boolean }) {
  const t = useT();
  const me = useQuery({ queryKey: qk.me, queryFn: api.me });
  if (!me.data) return <span className="h-5 w-24" aria-hidden />;
  return (
    <div className="flex items-center gap-2 text-small font-semibold">
      {/* XP is a highlight, so it uses brand-secondary (§18.1). */}
      <span
        className="inline-flex items-center gap-1 rounded-input border-2 border-ink bg-brand-secondary px-2 py-0.5 text-brand-on-secondary"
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

/** Visible sign-out from 640px up. On phones the gear opens Settings, where Sign out is at the bottom. */
export function SignOutButton() {
  const t = useT();
  const signOut = useSignOut();
  return (
    <IconButton label={t("settings.signOut")} className="hidden sm:inline-flex" onClick={() => void signOut()}>
      <LogOut className="h-5 w-5" aria-hidden />
    </IconButton>
  );
}

export function ThemeToggle() {
  const t = useT();
  const { prefs, set } = usePrefs();
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => setDark(document.documentElement.classList.contains("dark")), [prefs.theme]);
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
        <div className="border-t-2 border-ink bg-brand-secondary/30 px-4 py-1 text-center text-caption font-semibold text-fg" role="note">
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
      className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-input focus:border-2 focus:border-ink focus:bg-brand-primary focus:px-3 focus:py-2 focus:text-brand-on"
    >
      {t("common.skipToContent")}
    </a>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const pathname = usePathname();
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));
  // Learn goes to the learner's own track, not a fixed one.
  const { enrollment } = useCurrentTrack();
  const hrefOf = (n: (typeof NAV)[number]) => (n.key === "learn" && enrollment ? `/learn/${enrollment.track_slug}` : n.href);

  return (
    <div className="bg-dots flex min-h-dvh flex-col">
      <SkipLink />
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-surface-raised">
        <div className="mx-auto flex h-14 max-w-content items-center gap-3 px-4">
          <Link href="/" className="flex min-h-touch items-center gap-2 text-body font-semibold text-fg">
            <Kobi size={30} decorative essential idle={false} />
            {/* sr-only on phones so the logo link always has a name. */}
            <span className="sr-only sm:not-sr-only">{t("shell.appName")}</span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <XpStreak compact />
            <NotificationBell />
            <Link
              href="/settings"
              aria-label={t("shell.nav.settings")}
              className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-input border-2 border-transparent text-fg hover:border-ink hover:bg-surface-sunken md:hidden"
            >
              <Settings className="h-5 w-5" aria-hidden />
            </Link>
            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>
        <StatusBanners />
      </header>

      <div className="mx-auto flex w-full max-w-content flex-1">
        <nav aria-label={t("shell.mainNav")} className="sticky top-14 hidden max-h-[calc(100dvh-3.5rem)] w-56 shrink-0 flex-col gap-1 self-start overflow-y-auto p-3 md:flex">
          {NAV.map((n) => {
            const on = active(hrefOf(n), "exact" in n ? n.exact : false);
            return (
              <Link
                key={n.href}
                href={hrefOf(n)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex min-h-touch items-center gap-3 rounded-input border-2 px-3 text-small font-semibold",
                  on ? "border-ink bg-surface-raised text-fg" : "border-transparent text-fg-muted hover:border-ink hover:bg-surface-raised hover:text-fg",
                )}
              >
                <n.icon className={cn("h-5 w-5", on && "text-brand-primary")} aria-hidden />
                {t(`shell.nav.${n.key}`)}
              </Link>
            );
          })}
        </nav>
        <main id="main" className="min-w-0 flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-6">
          {children}
        </main>
      </div>

      {/* Phone bottom navigation */}
      <nav aria-label={t("shell.mainNav")} className="fixed inset-x-0 bottom-0 z-30 flex border-t-2 border-ink bg-surface-raised md:hidden">
        {NAV.filter((n) => !("desktopOnly" in n && n.desktopOnly)).map((n) => {
          const on = active(hrefOf(n), "exact" in n ? n.exact : false);
          return (
            <Link
              key={n.href}
              href={hrefOf(n)}
              aria-current={on ? "page" : undefined}
              className={cn("flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-caption", on ? "font-semibold text-fg" : "text-fg-muted")}
            >
              <span className={cn("flex h-7 w-11 items-center justify-center rounded-input border-2", on ? "border-ink bg-brand-primary/10" : "border-transparent")}>
                <n.icon className={cn("h-5 w-5", on && "text-brand-primary")} aria-hidden />
              </span>
              {/* Short label where the full one doesn't fit five across a 360px phone. */}
              <span className="max-w-full truncate px-0.5">{t(n.key === "achievements" ? "shell.navShort.achievements" : `shell.nav.${n.key}`)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
