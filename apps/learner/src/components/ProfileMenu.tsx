"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import NotificationBell from "./NotificationBell";
import { ChevronDown, LogOut } from "./Icons";

export default function ProfileMenu() {
  const { status, mode, user, displayName, initials, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (status === "loading") {
    return (
      <div className="nav-account">
        <span className="ui-skeleton" style={{ width: 128, height: 32, borderRadius: 999 }} aria-hidden="true" />
      </div>
    );
  }

  if (status === "anonymous") {
    return (
      <div className="nav-actions">
        <a className="nav-login" href="/login">
          Log in
        </a>
        <a className="ui-button ui-button--primary" href="/signup">
          Start assessment
        </a>
      </div>
    );
  }

  const roleLabel =
    user?.roles?.find(role => role.role !== "learner")?.role ?? user?.roles?.[0]?.role ?? "learner";

  return (
    <div className="nav-account">
      <NotificationBell />
      <div className="profile-menu" ref={containerRef}>
        <button
          className="profile-trigger"
          type="button"
          onClick={() => setOpen(value => !value)}
          aria-expanded={open}
          aria-haspopup="menu"
        >
          <span className="avatar-placeholder" aria-hidden="true">
            {initials}
          </span>
          <span className="profile-menu-name">{displayName}</span>
          <ChevronDown />
        </button>
        {open ? (
          <div className="profile-dropdown" role="menu">
            <div className="profile-dropdown-heading">
              <strong>{displayName}</strong>
              <span>{roleLabel.toUpperCase()} ACCOUNT</span>
              <small>{user?.email || user?.phone || ""}</small>
              {mode !== "live" ? <small className="ui-badge ui-badge--warning">Preview data</small> : null}
            </div>
            <a href="/dashboard" role="menuitem">
              Dashboard
            </a>
            <a href="/learn/software-engineering" role="menuitem">
              Learning path
            </a>
            <a href="/access" role="menuitem">
              Access &amp; billing
            </a>
            <a href="/settings" role="menuitem">
              Settings
            </a>
            <a href="/security/2fa" role="menuitem">
              Account security
            </a>
            <button
              className="profile-sign-out"
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                await logout();
                setSigningOut(false);
              }}
            >
              <LogOut /> {signingOut ? "Signing out…" : "Log out"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
