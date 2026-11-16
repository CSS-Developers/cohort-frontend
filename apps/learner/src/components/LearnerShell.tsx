"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PublicShell from "./PublicShell";
import { useAuth } from "./AuthProvider";
import { ArrowLeft, ArrowRight, Award, Bell, BookOpen, Clock, LayoutDashboard, LogOut, CircleDot, Check, FileCheck, FolderCode, Terminal, ShieldCheck } from "./Icons";

const primaryNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/learn/software-engineering", label: "Learning path", icon: BookOpen, exact: false },
  { href: "/labs", label: "Labs", icon: Terminal, exact: false },
  { href: "/exams", label: "Exams", icon: FileCheck, exact: false },
  { href: "/projects", label: "Projects", icon: FolderCode, exact: false },
  { href: "/readiness", label: "Readiness", icon: CircleDot, exact: false },
  { href: "/achievements", label: "Achievements", icon: Check, exact: false },
  { href: "/challenges", label: "Challenges", icon: Award, exact: false },
  { href: "/access", label: "Access & billing", icon: Clock, exact: false },
];

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function LearnerShell({ children, rail }: { children: React.ReactNode; rail: React.ReactNode }) {
  const { status, logout, user, mode } = useAuth();
  const mentor = Boolean(user?.roles?.some(role => role.role === "mentor"));
  // In preview the desk is shown so the workflow can be evaluated; in live mode
  // it appears only for accounts with the mentor role.
  const showMentorNav = mentor || mode !== "live";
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
            aria-label={sidebarCollapsed ? "Show navigation" : "Hide navigation"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="learner-navigation"
          >
            {sidebarCollapsed ? <ArrowRight /> : <ArrowLeft />}
            <span className="sidebar-toggle-label">{sidebarCollapsed ? "Show navigation" : "Hide navigation"}</span>
          </button>
          <div id="learner-navigation" className="sidebar-content">
            <span className="mono-label">MY DESK</span>
            <nav aria-label="Learning">
              {primaryNav.map(item => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.href}
                    className={isActive(pathname || "", item.href, item.exact) ? "is-active" : ""}
                    href={item.href}
                    aria-current={isActive(pathname || "", item.href, item.exact) ? "page" : undefined}
                  >
                    <Icon /> <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
            {showMentorNav ? (
              <>
                <span className="mono-label">MENTOR</span>
                <nav aria-label="Mentor">
                  <a
                    href="/mentor"
                    className={isActive(pathname || "", "/mentor", false) ? "is-active" : ""}
                    aria-current={isActive(pathname || "", "/mentor", false) ? "page" : undefined}
                  >
                    <ShieldCheck /> <span>Review queue</span>
                  </a>
                </nav>
              </>
            ) : null}
            <span className="mono-label">ACCOUNT</span>
            <nav aria-label="Account">
              <a
                href="/notifications"
                className={isActive(pathname || "", "/notifications", false) ? "is-active" : ""}
                aria-current={isActive(pathname || "", "/notifications", false) ? "page" : undefined}
              >
                <Bell /> <span>Notifications</span>
              </a>
              <a
                href="/settings"
                className={isActive(pathname || "", "/settings", false) ? "is-active" : ""}
                aria-current={isActive(pathname || "", "/settings", false) ? "page" : undefined}
              >
                <CircleDot /> <span>Settings</span>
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
                <LogOut /> <span>{signingOut ? "Signing out…" : "Sign out"}</span>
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
            aria-label={railCollapsed ? "Show rail" : "Hide rail"}
            aria-expanded={!railCollapsed}
            aria-controls="learner-rail-content"
          >
            {railCollapsed ? <ArrowLeft /> : <ArrowRight />}
            <span className="sidebar-toggle-label">{railCollapsed ? "Show rail" : "Hide rail"}</span>
          </button>
          <div id="learner-rail-content" className="rail-content">
            {rail}
          </div>
        </aside>
      </div>
    </PublicShell>
  );
}

