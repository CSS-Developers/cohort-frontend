"use client";

import LearnerShell from "../../components/LearnerShell";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, KeyRound, Lock, ShieldCheck } from "../../components/Icons";
import { useTheme, type ThemeChoice } from "../../components/ThemeProvider";
import { useAuth } from "../../components/AuthProvider";
import { NotificationPreferencesPanel, ProfileForm } from "../../components/SettingsPanels";
import DataRightsPanel from "../../components/DataRightsPanel";
import AccessibilityPanel from "../../components/AccessibilityPanel";
import Kobi from "../../components/Kobi";
import { useKobi } from "../../components/KobiProvider";
import { kobiPoseLabels, type KobiPose } from "../../lib/kobi";
import { roleLabel, roleNeedsMfa } from "../../lib/security";

const themeOptions: Array<{ label: string; value: ThemeChoice }> = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "System", value: "system" },
];

const futureLanguages = ["Twi", "Ga", "Ewe", "French"];

const kobiPoses: KobiPose[] = [
  "hello",
  "hint",
  "well-done",
  "nest-complete",
  "concerned",
  "resting",
  "focused",
];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { quiet, setQuiet } = useKobi();
  const { user, mode } = useAuth();
  const mandatory = roleNeedsMfa(user?.roles);
  const enabled = Boolean(user?.two_factor_enabled);

  return (
    <LearnerShell
      rail={
        <div className="rail-card">
          <span className="mono-label">ACCOUNT STATUS</span>
          <strong className="rail-status">{enabled ? "PROTECTED" : "PASSWORD ONLY"}</strong>
          <p>
            {enabled
              ? "Two-factor is on. Your email and phone are both confirmed."
              : "Two-factor is off. Add an authenticator app before you sit a certification exam."}
          </p>
          <a href="/security/2fa">
            Security settings <ArrowRight />
          </a>
        </div>
      }
    >
      <div className="settings-page">
        <a className="back-link" href="/dashboard">
          <ArrowLeft /> Dashboard
        </a>

        <div className="settings-heading">
          <span className="mono-label">ACCOUNT // SETTINGS</span>
          <h1>
            Your learning
            <br />
            <span>your way.</span>
          </h1>
          <p>Manage how Cohort Learn looks, how we reach you, and what happens to your data.</p>
        </div>

        {mode !== "live" ? (
          <div className="demo-banner">
            <span className="mono-label">PREVIEW MODE</span>
            <span>
              The API is not connected. Profile edits, preferences and exports stay in this browser
              so you can see the flow without a backend.
            </span>
          </div>
        ) : null}

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">PROFILE</span>
            <h2>How we know you</h2>
          </div>
          <ProfileForm />
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">SECURITY</span>
            <h2>Protect the account</h2>
          </div>

          <div className="settings-choice">
            <div>
              <strong className="settings-choice-title">
                <ShieldCheck /> Two-factor authentication
              </strong>
              <small>
                {enabled
                  ? "An authenticator code is asked for at every login. Backup codes are available if your phone is lost."
                  : mandatory
                    ? "Your role requires it. Set it up now — you cannot reach other pages at login until it is on."
                    : "Optional for learners, strongly recommended before exams. A code at login, not just a password."}
              </small>
            </div>
            <span className={`security-state ${enabled ? "is-on" : mandatory ? "is-required" : "is-off"}`}>
              {enabled ? "Enabled" : mandatory ? "Required" : "Off"}
            </span>
          </div>
          <div className="settings-choice">
            <div>
              <strong className="settings-choice-title">
                <KeyRound /> Password
              </strong>
              <small>At least 10 characters, hashed with Argon2id, never logged in plain text.</small>
            </div>
            <a className="text-button" href="/security/2fa#password">
              Change <ArrowRight />
            </a>
          </div>
          <div className="settings-choice">
            <div>
              <strong className="settings-choice-title">
                <Lock /> Roles on this account
              </strong>
              <small>
                {roleLabel(user?.roles)}. Roles decide what you can see and whether two-factor is
                mandatory.
              </small>
            </div>
            <a className="text-button" href="/security/2fa">
              Review <ArrowRight />
            </a>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">PREFERENCES</span>
            <h2>Make the space yours</h2>
          </div>
          <div className="settings-choice">
            <div>
              <strong>Appearance</strong>
              <small>Choose the theme for your learning space.</small>
            </div>
            <div className="segmented-control" role="group" aria-label="Appearance">
              {themeOptions.map(option => (
                <button
                  className={theme === option.value ? "is-selected" : ""}
                  key={option.value}
                  aria-pressed={theme === option.value}
                  onClick={() => setTheme(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-choice">
            <div>
              <strong>Language</strong>
              <small>
                English for now. The interface is built so Twi, Ga, Ewe or French can be added
                without rewriting screens.
              </small>
            </div>
            <select defaultValue="English" aria-label="Interface language">
              <option>English</option>
              {futureLanguages.map(language => (
                <option key={language} disabled>
                  {language} — coming later
                </option>
              ))}
            </select>
          </div>
          <p className="account-note">
            <AlertTriangle />
            Language choice is shown for transparency: only English copy ships today, and nothing
            is machine-translated behind your back.
          </p>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">KOBI</span>
            <h2>Your study buddy</h2>
          </div>
          <div className="settings-choice">
            <div>
              <strong>Quiet mode</strong>
              <small>
                Kobi gives short scripted nudges and encouragement, never answers. Quiet mode turns
                off every bubble and hint button. Kobi never appears in the exam room, admin screens
                or payment pages either way.
              </small>
            </div>
            <button
              type="button"
              className="ui-switch"
              role="switch"
              aria-checked={quiet}
              onClick={() => setQuiet(!quiet)}
            >
              {quiet ? "Quiet" : "Speaking"}
            </button>
          </div>
          <div className="kobi-preview">
            {kobiPoses.map(pose => (
              <figure key={pose}>
                <Kobi pose={pose} size={64} decorative />
                <figcaption>{kobiPoseLabels[pose].split(" ").slice(1).join(" ")}</figcaption>
              </figure>
            ))}
          </div>
          <p className="account-note">
            <Check />
            Seven poses, flat two-colour art, readable at 24px. Motion follows your reduced-motion
            setting and shows the still pose instead.
          </p>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">NOTIFICATIONS</span>
            <h2>Useful, not noisy</h2>
          </div>
          <NotificationPreferencesPanel />
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">ACCESSIBILITY</span>
            <h2>Readable on the phone you own</h2>
          </div>
          <AccessibilityPanel />
        </section>

        <section className="settings-section settings-danger">
          <div className="settings-section-heading">
            <span className="mono-label">YOUR DATA</span>
            <h2>Take your data with you</h2>
          </div>
          <DataRightsPanel />
          <p className="account-note">
            <Check />
            Export and deletion work through the same account you are signed in to. No support
            ticket, no email chain.
          </p>
        </section>
      </div>
    </LearnerShell>
  );
}
