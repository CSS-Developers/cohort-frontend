"use client";

import LearnerShell from "../../components/LearnerShell";
import { ArrowLeft, ArrowRight } from "../../components/Icons";
import { useTheme, type ThemeChoice } from "../../components/ThemeProvider";
import { NotificationPreferencesPanel, ProfileForm } from "../../components/SettingsPanels";

const themeOptions: Array<{ label: string; value: ThemeChoice }> = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "System", value: "system" },
];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();

  return <LearnerShell rail={<div className="rail-card"><span className="mono-label">ACCOUNT STATUS</span><strong className="rail-status">VERIFIED</strong><p>Your email and phone number are both confirmed.</p><a href="/security/2fa">Security settings <ArrowRight /></a></div>}>
    <div className="settings-page"><a className="back-link" href="/dashboard"><ArrowLeft /> Dashboard</a><div className="settings-heading"><span className="mono-label">ACCOUNT // SETTINGS</span><h1>Your learning<br /><span>your way.</span></h1><p>Manage how Cohort Learn looks, sounds, and keeps you informed.</p></div>
      <section className="settings-section"><div className="settings-section-heading"><span className="mono-label">PROFILE</span><h2>How we know you</h2></div><ProfileForm /></section>
      <section className="settings-section"><div className="settings-section-heading"><span className="mono-label">PREFERENCES</span><h2>Make the space yours</h2></div><div className="settings-choice"><div><strong>Appearance</strong><small>Choose the theme for your learning space.</small></div><div className="segmented-control" role="group" aria-label="Appearance">{themeOptions.map(option => <button className={theme === option.value ? "is-selected" : ""} key={option.value} aria-pressed={theme === option.value} onClick={() => setTheme(option.value)}>{option.label}</button>)}</div></div><div className="settings-choice"><div><strong>Language</strong><small>Content and interface language.</small></div><select defaultValue="English"><option>English</option></select></div></section>
      <section className="settings-section"><div className="settings-section-heading"><span className="mono-label">NOTIFICATIONS</span><h2>Useful, not noisy</h2></div><NotificationPreferencesPanel /></section>
      <section className="settings-section settings-danger"><div className="settings-section-heading"><span className="mono-label">YOUR DATA</span><h2>Take your data with you</h2></div><div className="settings-choice"><div><strong>Download a copy</strong><small>Export your profile, progress, and activity history.</small></div><button className="text-button">Request export <ArrowRight /></button></div><div className="settings-choice"><div><strong>Delete account</strong><small>This permanently removes your account and cannot be undone.</small></div><button className="text-button is-danger">Delete account</button></div></section>
    </div>
  </LearnerShell>;
}
