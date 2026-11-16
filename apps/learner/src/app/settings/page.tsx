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
import { useLocale } from "../../components/LocaleProvider";
import { kobiPoseLabels, type KobiPose } from "../../lib/kobi";
import type { Locale, MessageKey } from "../../lib/i18n";
import { roleLabel, roleNeedsMfa } from "../../lib/security";

const themeOptions: Array<{ label: MessageKey; value: ThemeChoice }> = [
  { label: "settings.theme.light", value: "light" },
  { label: "settings.theme.dark", value: "dark" },
  { label: "settings.theme.system", value: "system" },
];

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
  const { t, locale, setLocale, available, planned, names, coverage, formatNumber } = useLocale();
  const mandatory = roleNeedsMfa(user?.roles);
  const enabled = Boolean(user?.two_factor_enabled);

  return (
    <LearnerShell
      rail={
        <div className="rail-card">
          <span className="mono-label">{t("settings.status.section")}</span>
          <strong className="rail-status">
            {enabled ? t("settings.status.on") : t("settings.status.off")}
          </strong>
          <p>{enabled ? t("settings.status.onBody") : t("settings.status.offBody")}</p>
          <a href="/security/2fa">
            {t("settings.status.link")} <ArrowRight />
          </a>
        </div>
      }
    >
      <div className="settings-page">
        <a className="back-link" href="/dashboard">
          <ArrowLeft /> {t("settings.back")}
        </a>

        <div className="settings-heading">
          <span className="mono-label">{t("settings.label")}</span>
          <h1>
            {t("settings.title")}
            <br />
            <span>{t("settings.titleAccent")}</span>
          </h1>
          <p>{t("settings.lede")}</p>
        </div>

        {mode !== "live" ? (
          <div className="demo-banner">
            <span className="mono-label">PREVIEW MODE</span>
            <span>{t("settings.preview")}</span>
          </div>
        ) : null}

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">{t("settings.profile.section")}</span>
            <h2>{t("settings.profile.title")}</h2>
          </div>
          <ProfileForm />
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">{t("settings.security.section")}</span>
            <h2>{t("settings.security.title")}</h2>
          </div>

          <div className="settings-choice">
            <div>
              <strong className="settings-choice-title">
                <ShieldCheck /> {t("settings.twoFactor.title")}
              </strong>
              <small>
                {enabled
                  ? t("settings.twoFactor.on")
                  : mandatory
                    ? t("settings.twoFactor.required")
                    : t("settings.twoFactor.optional")}
              </small>
            </div>
            <span className={`security-state ${enabled ? "is-on" : mandatory ? "is-required" : "is-off"}`}>
              {enabled
                ? t("settings.twoFactor.enabled")
                : mandatory
                  ? t("settings.twoFactor.requiredState")
                  : t("settings.twoFactor.off")}
            </span>
          </div>
          <div className="settings-choice">
            <div>
              <strong className="settings-choice-title">
                <KeyRound /> {t("settings.password.title")}
              </strong>
              <small>{t("settings.password.body")}</small>
            </div>
            <a className="text-button" href="/security/2fa#password">
              {t("settings.change")} <ArrowRight />
            </a>
          </div>
          <div className="settings-choice">
            <div>
              <strong className="settings-choice-title">
                <Lock /> {t("settings.roles.title")}
              </strong>
              <small>{t("settings.roles.body", { roles: roleLabel(user?.roles) })}</small>
            </div>
            <a className="text-button" href="/security/2fa">
              {t("settings.review")} <ArrowRight />
            </a>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">{t("settings.preferences.section")}</span>
            <h2>{t("settings.preferences.title")}</h2>
          </div>
          <div className="settings-choice">
            <div>
              <strong>{t("settings.appearance")}</strong>
              <small>{t("settings.appearanceHint")}</small>
            </div>
            <div className="segmented-control" role="group" aria-label={t("settings.appearanceGroup")}>
              {themeOptions.map(option => (
                <button
                  className={theme === option.value ? "is-selected" : ""}
                  key={option.value}
                  aria-pressed={theme === option.value}
                  onClick={() => setTheme(option.value)}
                >
                  {t(option.label)}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-choice">
            <div>
              <strong>{t("language.title")}</strong>
              <small>{t("language.hint")}</small>
            </div>
            <select
              value={locale}
              aria-label={t("language.select")}
              onChange={event => setLocale(event.target.value as Locale)}
            >
              {available.map(option => (
                <option key={option} value={option}>
                  {names[option]}
                </option>
              ))}
              {planned.map(option => (
                <option key={option} value={option} disabled>
                  {t("language.option", { language: names[option] })}
                </option>
              ))}
            </select>
          </div>
          <div className="language-coverage">
            <span className="mono-label">{t("language.coverageTitle")}</span>
            <ul>
              {[...available, ...planned].map(option => {
                const report = coverage(option);
                return (
                  <li key={option}>
                    <span>{names[option]}</span>
                    <span>
                      {t("language.coverage", {
                        translated: formatNumber(report.translated),
                        total: formatNumber(report.total),
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="account-note">
            <AlertTriangle />
            {t("language.note")}
          </p>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">{t("kobi.section")}</span>
            <h2>{t("kobi.title")}</h2>
          </div>
          <div className="settings-choice">
            <div>
              <strong>{t("kobi.quiet")}</strong>
              <small>{t("kobi.quietBody")}</small>
            </div>
            <button
              type="button"
              className="ui-switch"
              role="switch"
              aria-checked={quiet}
              onClick={() => setQuiet(!quiet)}
            >
              {quiet ? t("kobi.quietOn") : t("kobi.quietOff")}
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
            {t("kobi.poses")}
          </p>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">{t("settings.notifications.section")}</span>
            <h2>{t("settings.notifications.title")}</h2>
          </div>
          <NotificationPreferencesPanel />
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <span className="mono-label">{t("settings.accessibility.section")}</span>
            <h2>{t("settings.accessibility.title")}</h2>
          </div>
          <AccessibilityPanel />
        </section>

        <section className="settings-section settings-danger">
          <div className="settings-section-heading">
            <span className="mono-label">{t("settings.data.section")}</span>
            <h2>{t("settings.data.title")}</h2>
          </div>
          <DataRightsPanel />
          <p className="account-note">
            <Check />
            {t("settings.data.note")}
          </p>
        </section>
      </div>
    </LearnerShell>
  );
}
