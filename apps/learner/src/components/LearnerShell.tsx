"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PublicShell from "./PublicShell";
import { useAuth } from "./AuthProvider";
import { useLocale } from "./LocaleProvider";
import { ArrowLeft, ArrowRight, Award, Bell, BookOpen, Clock, LayoutDashboard, LogOut, CircleDot, Check, FileCheck, FolderCode, Terminal, ShieldCheck } from "./Icons";
import type { MessageKey } from "../lib/i18n";

const primaryNav: Array<{ href: string; label: MessageKey; icon: typeof LayoutDashboard; exact: boolean }> = [
  { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard, exact: true },
  { href: "/learn/software-engineering", label: "nav.learningPath", icon: BookOpen, exact: false },
  { href: "/labs", label: "nav.labs", icon: Terminal, exact: false },
  { href: "/exams", label: "nav.exams", icon: FileCheck, exact: false },
  { href: "/projects", label: "nav.projects", icon: FolderCode, exact: false },
  { href: "/readiness", label: "nav.readiness", icon: CircleDot, exact: false },
  { href: "/achievements", label: "nav.achievements", icon: Check, exact: false },
  { href: "/challenges", label: "nav.challenges", icon: Award, exact: false },
  { href: "/access", label: "nav.access", icon: Clock, exact: false },
];

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function LearnerShell({ children, rail }: { children: React.ReactNode; rail: React.ReactNode }) {
  const { status, logout, user, mode } = useAuth();
  const { t } = useLocale();
  const mentor = Boolean(user?.roles?.some(role => role.role === "mentor"));
  const admin = Boolean(user?.roles?.some(role => role.role === "admin"));
  const author = Boolean(user?.roles?.some(role => role.role === "author" || role.role === "reviewer"));
  // In preview the staff desks are shown so the workflows can be evaluated; in
  // live mode each appears only for accounts with the matching role.
  const showMentorNav = mentor || mode !== "live";
  const showAdminNav = admin || mode !== "live";
  const showAuthorNav = admin || author || mode !== "live";
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
    }
  }, [pathname, router, status]);

  if (status !== "authenticated") {
    return (
      <PublicShell authenticated>
        <div className="shell learner-loading" aria-busy="true" aria-live="polite">
          <span className="ui-skeleton" style={{ width: 180, height: 14 }} />
          <span className="ui-skeleton" style={{ width: "60%", height: 64, marginTop: 24 }} />
          <span className="ui-skeleton" style={{ width: "100%", height: 220, marginTop: 40 }} />
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell authenticated>
      <div
        className={`learner-layout shell ${sidebarCollapsed ? "is-sidebar-collapsed" : ""} ${railCollapsed ? "is-rail-collapsed" : ""}`}
      >
        <aside className={`learner-sidebar ${sidebarCollapsed ? "is-collapsed" : ""}`}>
          <button
            className="sidebar-toggle"
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? t("shell.showNavigation") : t("shell.hideNavigation")}
            aria-expanded={!sidebarCollapsed}
            aria-controls="learner-navigation"
          >
            {sidebarCollapsed ? <ArrowRight /> : <ArrowLeft />}
            <span className="sidebar-toggle-label">
              {sidebarCollapsed ? t("shell.showNavigation") : t("shell.hideNavigation")}
            </span>
          </button>
          <div id="learner-navigation" className="sidebar-content">
            <span className="mono-label">{t("shell.myDesk")}</span>
            <nav aria-label={t("shell.learningNav")}>
              {primaryNav.map(item => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.href}
                    className={isActive(pathname || "", item.href, item.exact) ? "is-active" : ""}
                    href={item.href}
                    aria-current={isActive(pathname || "", item.href, item.exact) ? "page" : undefined}
                  >
                    <Icon /> <span>{t(item.label)}</span>
                  </a>
                );
              })}
            </nav>
            {showMentorNav ? (
              <>
                <span className="mono-label">{t("shell.mentor")}</span>
                <nav aria-label={t("shell.mentorNav")}>
                  <a
                    href="/mentor"
                    className={isActive(pathname || "", "/mentor", false) ? "is-active" : ""}
                    aria-current={isActive(pathname || "", "/mentor", false) ? "page" : undefined}
                  >
                    <ShieldCheck /> <span>{t("nav.reviewQueue")}</span>
                  </a>
                </nav>
              </>
            ) : null}
            {showAdminNav || showAuthorNav ? (
              <>
                <span className="mono-label">{t("shell.admin")}</span>
                <nav aria-label={t("shell.admin")}>
                  {showAdminNav ? (
                    <a
                      href="/admin"
                      className={isActive(pathname || "", "/admin", true) ? "is-active" : ""}
                      aria-current={isActive(pathname || "", "/admin", true) ? "page" : undefined}
                    >
                      <ShieldCheck /> <span>{t("nav.admin")}</span>
                    </a>
                  ) : null}
                  {showAuthorNav ? (
                    <a
                      href="/admin/authoring"
                      className={isActive(pathname || "", "/admin/authoring", false) ? "is-active" : ""}
                      aria-current={isActive(pathname || "", "/admin/authoring", false) ? "page" : undefined}
                    >
                      <BookOpen /> <span>{t("nav.authoring")}</span>
                    </a>
                  ) : null}
                </nav>
              </>
            ) : null}
            <span className="mono-label">{t("shell.account")}</span>
            <nav aria-label={t("shell.accountNav")}>
              <a
                href="/notifications"
                className={isActive(pathname || "", "/notifications", false) ? "is-active" : ""}
                aria-current={isActive(pathname || "", "/notifications", false) ? "page" : undefined}
              >
                <Bell /> <span>{t("nav.notifications")}</span>
              </a>
              <a
                href="/settings"
                className={isActive(pathname || "", "/settings", false) ? "is-active" : ""}
                aria-current={isActive(pathname || "", "/settings", false) ? "page" : undefined}
              >
                <CircleDot /> <span>{t("nav.settings")}</span>
              </a>
              <button
                type="button"
                className="sidebar-signout"
                disabled={signingOut}
                onClick={async () => {
                  setSigningOut(true);
                  await logout();
                  setSigningOut(false);
                }}
              >
                <LogOut /> <span>{signingOut ? t("shell.signingOut") : t("shell.signOut")}</span>
              </button>
            </nav>
          </div>
        </aside>
        <main className="learner-main">{children}</main>
        <aside className={`learner-rail ${railCollapsed ? "is-collapsed" : ""}`}>
          <button
            className="sidebar-toggle"
            type="button"
            onClick={() => setRailCollapsed(!railCollapsed)}
            aria-label={railCollapsed ? t("shell.showRail") : t("shell.hideRail")}
            aria-expanded={!railCollapsed}
            aria-controls="learner-rail-content"
          >
            {railCollapsed ? <ArrowLeft /> : <ArrowRight />}
            <span className="sidebar-toggle-label">
              {railCollapsed ? t("shell.showRail") : t("shell.hideRail")}
            </span>
          </button>
          <div id="learner-rail-content" className="rail-content">
            {rail}
          </div>
        </aside>
      </div>
    </PublicShell>
  );
}
