"use client";

import { useState } from "react";
import PublicShell from "./PublicShell";
import { ArrowLeft, ArrowRight, BookOpen, Clock, LayoutDashboard, LogOut, CircleDot, Check } from "./Icons";

export default function LearnerShell({ children, rail }: { children: React.ReactNode; rail: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);

  return <PublicShell authenticated><div className={`learner-layout shell ${sidebarCollapsed ? "is-sidebar-collapsed" : ""} ${railCollapsed ? "is-rail-collapsed" : ""}`}>
    <aside className={`learner-sidebar ${sidebarCollapsed ? "is-collapsed" : ""}`}>
      <button className="sidebar-toggle" type="button" onClick={() => setSidebarCollapsed(!sidebarCollapsed)} aria-label={sidebarCollapsed ? "Show navigation" : "Hide navigation"} aria-expanded={!sidebarCollapsed} aria-controls="learner-navigation">
        {sidebarCollapsed ? <ArrowRight /> : <ArrowLeft />}
        <span className="sidebar-toggle-label">{sidebarCollapsed ? "Show navigation" : "Hide navigation"}</span>
      </button>
      <div id="learner-navigation" className="sidebar-content">
        <span className="mono-label">MY DESK</span>
        <nav><a className="is-active" href="/dashboard"><LayoutDashboard /> <span>Dashboard</span></a><a href="/learn/software-engineering"><BookOpen /> <span>Learning path</span></a><a href="/readiness"><CircleDot /> <span>Readiness</span></a><a href="/achievements"><Check /> <span>Achievements</span></a><a href="/access"><Clock /> <span>Access & billing</span></a></nav>
        <span className="mono-label">ACCOUNT</span>
        <nav><a href="/settings"><CircleDot /> <span>Settings</span></a><a href="/login"><LogOut /> <span>Sign out</span></a></nav>
      </div>
    </aside>
    <main className="learner-main">{children}</main>
    <aside className={`learner-rail ${railCollapsed ? "is-collapsed" : ""}`}>
      <button className="sidebar-toggle" type="button" onClick={() => setRailCollapsed(!railCollapsed)} aria-label={railCollapsed ? "Show rail" : "Hide rail"} aria-expanded={!railCollapsed} aria-controls="learner-rail-content">
        {railCollapsed ? <ArrowLeft /> : <ArrowRight />}
        <span className="sidebar-toggle-label">{railCollapsed ? "Show rail" : "Hide rail"}</span>
      </button>
      <div id="learner-rail-content" className="rail-content">{rail}</div>
    </aside>
  </div></PublicShell>;
}
