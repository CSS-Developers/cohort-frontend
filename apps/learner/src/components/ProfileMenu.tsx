"use client";

import { useState } from "react";
import { ChevronDown, LogOut } from "./Icons";

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);

  return <div className="profile-menu">
    <button className="profile-trigger" type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">
      <span className="avatar-placeholder" aria-hidden="true">AM</span>
      <span className="profile-menu-name">Ama Mensah</span>
      <ChevronDown />
    </button>
    {open && <div className="profile-dropdown" role="menu">
      <div className="profile-dropdown-heading"><strong>Ama Mensah</strong><span>LEARNER ACCOUNT</span></div>
      <a href="/dashboard" role="menuitem">Dashboard</a>
      <a href="/learn/software-engineering" role="menuitem">Learning path</a>
      <a href="/access" role="menuitem">Access & billing</a>
      <a href="/security/2fa" role="menuitem">Account security</a>
      <a className="profile-sign-out" href="/login" role="menuitem"><LogOut /> Log out</a>
    </div>}
  </div>;
}
