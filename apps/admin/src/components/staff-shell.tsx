"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiRequestError, setAccessToken } from "@cohort/api-client";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpenText,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  Gamepad2,
  GraduationCap,
  Grid3x3,
  IdCard,
  LifeBuoy,
  LineChart,
  LogOut,
  Menu,
  Moon,
  ScrollText,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { cn, IconButton, OfflineBanner, Skeleton, useT, Wordmark } from "@cohort/ui";
import { api, USE_MOCK } from "@/lib/api";
import { useOnline } from "@/lib/online";

const SECTIONS = [
  {
    key: "mentor",
    items: [
      { href: "/mentor", key: "queue", icon: ClipboardCheck, exact: true },
      { href: "/mentor/stats", key: "stats", icon: BarChart3 },
    ],
  },
  {
    key: "admin",
    items: [
      { href: "/admin/users", key: "users", icon: Users },
      { href: "/admin/access", key: "access", icon: ShieldCheck },
      { href: "/admin/cohorts", key: "cohorts", icon: UsersRound },
      { href: "/admin/exams", key: "exams", icon: GraduationCap },
      { href: "/admin/certificates", key: "certificates", icon: Award },
      { href: "/admin/payments", key: "payments", icon: CreditCard },
      { href: "/admin/mentors", key: "mentors", icon: UserCog },
      { href: "/admin/gamification", key: "gamification", icon: Gamepad2 },
      { href: "/admin/support", key: "support", icon: LifeBuoy },
      { href: "/admin/identity", key: "identity", icon: IdCard },
      { href: "/admin/results", key: "results", icon: FileCheck2 },
      { href: "/admin/reports", key: "reports", icon: LineChart },
      { href: "/admin/audit", key: "audit", icon: ScrollText },
    ],
  },
  {
    key: "content",
    items: [
      { href: "/admin/content", key: "contentItems", icon: BookOpenText, exact: true },
      { href: "/admin/content/coverage", key: "coverage", icon: Grid3x3 },
      { href: "/admin/content/import", key: "import", icon: FileSpreadsheet },
    ],
  },
] as const;

function Nav({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) {
  const t = useT();
  const path = usePathname();
  const isActive = (href: string, exact?: boolean) =>
    exact ? path === href || (href === "/admin/content" && /^\/admin\/content\/(?!coverage|import)[^/]+$/.test(path)) || (href === "/mentor" && path.startsWith("/mentor/review")) : path.startsWith(href);
  return (
    <nav aria-label={t("shell.navLabel")} className="flex flex-col gap-6">
      {SECTIONS.map((s) => (
        <div key={s.key}>
          <p className={cn("mb-2 px-3 font-mono text-caption uppercase tracking-[0.08em] text-fg-muted", compact && "sr-only")}>{t(`shell.${s.key}`)}</p>
          <ul className="flex flex-col gap-0.5">
            {s.items.map((i) => {
              const active = isActive(i.href, "exact" in i ? i.exact : false);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={compact ? t(`shell.nav.${i.key}`) : undefined}
                    className={cn(
                      "flex min-h-touch items-center gap-3 rounded-input px-3 text-small lg:min-h-[40px]",
                      compact && "justify-center px-0",
                      active ? "bg-wash font-semibold text-fg" : "text-fg-muted hover:bg-wash hover:text-fg",
                    )}
                  >
                    <i.icon className="h-[18px] w-[18px] shrink-0 text-brand-primary" aria-hidden />
                    <span className={compact ? "sr-only" : undefined}>{t(`shell.nav.${i.key}`)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const STAFF_ROLES = new Set(["mentor", "author", "reviewer", "support", "admin", "super_admin"]);

/**
 * With the real API, staff must be signed in (password + authenticator code). The API enforces
 * every permission; this only routes signed-out people to /login. The demo has no staff login.
 */
function useStaffSession() {
  const path = usePathname();
  const router = useRouter();
  const onLogin = path === "/login";
  const me = useQuery({ queryKey: ["staff-me"], queryFn: api.me, enabled: !USE_MOCK && !onLogin, retry: false });
  const signedOut = me.error instanceof ApiRequestError && me.error.status === 401;
  React.useEffect(() => {
    if (signedOut) router.replace("/login");
  }, [signedOut, router]);
  return { onLogin, ready: USE_MOCK || !!me.data || (me.isError && !signedOut), me: me.data };
}

export function StaffShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const online = useOnline();
  const qc = useQueryClient();
  const router = useRouter();
  const session = useStaffSession();
  const [open, setOpen] = React.useState(false);
  const [dark, setDark] = React.useState(false);
  // Hidden navigation is remembered per browser; storage errors only lose the preference.
  const [navHidden, setNavHidden] = React.useState(false);
  React.useEffect(() => {
    try {
      setNavHidden(localStorage.getItem("cohort-staff-nav-hidden") === "1");
    } catch {}
  }, []);
  const toggleNav = () =>
    setNavHidden((v) => {
      try {
        localStorage.setItem("cohort-staff-nav-hidden", v ? "0" : "1");
      } catch {}
      return !v;
    });
  // Child effects run before the provider's, so read the same source the provider uses.
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("cohort-admin-theme");
      setDark(saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
    } catch {
      setDark(document.documentElement.classList.contains("dark"));
    }
  }, []);

  if (session.onLogin) return <main id="main" className="min-h-dvh bg-surface-base">{children}</main>;
  if (!session.ready)
    return (
      <div className="flex min-h-dvh flex-col gap-3 p-6" aria-busy>
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  const noStaffRole = !!session.me && !session.me.roles.some((r) => STAFF_ROLES.has(r.role));
  async function signOut() {
    await api.logout().catch(() => undefined);
    setAccessToken(null);
    qc.clear();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-input focus:bg-brand-primary focus:px-3 focus:py-2 focus:text-brand-on">
        {t("common.skipToContent")}
      </a>
      <header className="sticky top-0 z-30 border-b border-ink bg-surface-base">
        <div className="flex h-16 items-center gap-2 px-3 md:px-5">
          <IconButton label={t("shell.menu")} className="lg:hidden" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" aria-hidden />
          </IconButton>
          {/* No Kobi on staff screens: "Never appears in … admin screens" (§20.3). */}
          <Link href="/" aria-label={`${t("shell.appName")} Staff`} className="flex min-h-touch items-center">
            <Wordmark suffix="Staff" />
          </Link>
          <span className="ml-auto hidden items-center gap-1 text-caption text-fg-muted sm:flex" title={t("shell.twoFactor")}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> 2FA
          </span>
          <IconButton
            label="Switch theme"
            onClick={() => {
              const next = !dark;
              setDark(next);
              document.documentElement.classList.toggle("dark", next);
              try {
                localStorage.setItem("cohort-admin-theme", next ? "dark" : "light");
              } catch {
                /* ignore */
              }
            }}
          >
            {dark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
          </IconButton>
          {!USE_MOCK && (
            <IconButton label={t("shell.signOut")} onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" aria-hidden />
            </IconButton>
          )}
        </div>
        {!online && <OfflineBanner message={t("common.offline")} />}
        {USE_MOCK && (
          <div className="border-t border-amber/30 bg-amber/10 px-4 py-1 text-center font-mono text-caption uppercase tracking-[0.06em] text-fg" role="note">
            {t("common.mockBanner")}
          </div>
        )}
      </header>
      <div className="flex flex-1">
        <aside
          className={cn(
            "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col gap-6 overflow-y-auto border-r border-ink bg-surface-raised py-6 transition-[width] duration-200 lg:flex",
            navHidden ? "w-[60px] px-2" : "w-[232px] px-3",
          )}
        >
          <button
            type="button"
            onClick={toggleNav}
            aria-expanded={!navHidden}
            title={navHidden ? t("shell.showNav") : t("shell.hideNav")}
            className="flex min-h-[36px] w-full items-center justify-center gap-2 rounded-input border border-ink px-2 font-mono text-caption uppercase tracking-[0.06em] text-fg-muted hover:border-brand-primary hover:text-brand-primary"
          >
            {navHidden ? <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /> : <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />}
            <span className={navHidden ? "sr-only" : "truncate"}>{navHidden ? t("shell.showNav") : t("shell.hideNav")}</span>
          </button>
          <Nav compact={navHidden} />
        </aside>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t("shell.menu")}>
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto border-r border-ink bg-surface-base shadow-overlay">
              <div className="flex justify-end p-2">
                <IconButton label={t("common.close")} onClick={() => setOpen(false)}>
                  <X className="h-5 w-5" aria-hidden />
                </IconButton>
              </div>
              <div className="px-3 pb-6">
                <Nav onNavigate={() => setOpen(false)} />
              </div>
            </div>
          </div>
        )}
        <main id="main" className="min-w-0 flex-1 p-4 lg:p-6">
          {noStaffRole ? (
            <div className="flex max-w-reading flex-col items-start gap-3">
              <p role="alert" className="text-small text-status-danger">
                {t("login.noStaffRole")}
              </p>
              <button type="button" className="min-h-touch text-small font-semibold underline" onClick={() => void signOut()}>
                {t("login.switchAccount")}
              </button>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
