"use client";

import { useState } from "react";
import LearnerShell from "../../components/LearnerShell";
import { ArrowLeft, ArrowRight } from "../../components/Icons";

export default function SettingsPage() {
  const [theme, setTheme] = useState("System");
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [productUpdates, setProductUpdates] = useState(false);

  return <LearnerShell rail={<div className="rail-card"><span className="mono-label">ACCOUNT STATUS</span><strong className="rail-status">VERIFIED</strong><p>Your email and phone number are both confirmed.</p><a href="/security/2fa">Security settings <ArrowRight /></a></div>}>
    <div className="settings-page"><a className="back-link" href="/dashboard"><ArrowLeft /> Dashboard</a><div className="settings-heading"><span className="mono-label">ACCOUNT // SETTINGS</span><h1>Your learning<br /><span>your way.</span></h1><p>Manage how Cohort Learn looks, sounds, and keeps you informed.</p></div>
      <section className="settings-section"><div className="settings-section-heading"><span className="mono-label">PROFILE</span><h2>How we know you</h2></div><div className="settings-form"><label>Full name<input defaultValue="Ama Mensah" /></label><label>Email address<input defaultValue="ama@example.com" type="email" /></label><label>Occupation<select defaultValue="Student"><option>Student</option><option>Working professional</option><option>Career changer</option></select></label></div><button className="ui-button ui-button--primary">Save profile</button></section>
      <section className="settings-section"><div className="settings-section-heading"><span className="mono-label">PREFERENCES</span><h2>Make the space yours</h2></div><div className="settings-choice"><div><strong>Appearance</strong><small>Choose the theme for your learning space.</small></div><div className="segmented-control">{["Light", "Dark", "System"].map(option => <button className={theme === option ? "is-selected" : ""} key={option} onClick={() => setTheme(option)}>{option}</button>)}</div></div><div className="settings-choice"><div><strong>Language</strong><small>Content and interface language.</small></div><select defaultValue="English"><option>English</option></select></div></section>
      <section className="settings-section"><div className="settings-section-heading"><span className="mono-label">NOTIFICATIONS</span><h2>Useful, not noisy</h2></div><Toggle label="Weekly progress digest" detail="A short summary every Monday." enabled={weeklyDigest} onChange={setWeeklyDigest} /><Toggle label="Product updates" detail="New features and learning resources." enabled={productUpdates} onChange={setProductUpdates} /></section>
      <section className="settings-section settings-danger"><div className="settings-section-heading"><span className="mono-label">YOUR DATA</span><h2>Take your data with you</h2></div><div className="settings-choice"><div><strong>Download a copy</strong><small>Export your profile, progress, and activity history.</small></div><button className="text-button">Request export <ArrowRight /></button></div><div className="settings-choice"><div><strong>Delete account</strong><small>This permanently removes your account and cannot be undone.</small></div><button className="text-button is-danger">Delete account</button></div></section>
    </div>
  </LearnerShell>;
}

function Toggle({ label, detail, enabled, onChange }: { label: string; detail: string; enabled: boolean; onChange: (value: boolean) => void }) {
  return <div className="settings-choice"><div><strong>{label}</strong><small>{detail}</small></div><button className={`settings-toggle ${enabled ? "is-on" : ""}`} aria-pressed={enabled} onClick={() => onChange(!enabled)}><span>{enabled ? "On" : "Off"}</span></button></div>;
}
