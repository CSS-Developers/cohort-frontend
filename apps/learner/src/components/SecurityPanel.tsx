"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "./AuthProvider";
import {
  ApiError,
  authApi,
} from "../lib/api";
import {
  authenticatorApps,
  backupCodesText,
  demoOtpauth,
  demoTwoFactor,
  downloadFile,
  formatBackupCode,
  groupSecret,
  parseOtpauth,
  passwordReady,
  passwordScore,
  reviewPassword,
  roleLabel,
  roleNeedsMfa,
  scoreLabels,
  securityChecklist,
  sessionFacts,
  twoFactorCopy,
  twoFactorState,
} from "../lib/security";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  KeyRound,
  Lock,
  QrCode,
  RotateCcw,
  ShieldCheck,
} from "./Icons";

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

type Stage = "idle" | "scan" | "codes";

export default function SecurityPanel({ setupToken }: { setupToken?: string }) {
  const { user, mode, status, refreshUser } = useAuth();
  const live = mode === "live";
  const forced = Boolean(setupToken) && status !== "authenticated";
  const mandatory = roleNeedsMfa(user?.roles);
  const state = twoFactorState(user);
  const copy = twoFactorCopy[state];

  const [localEnabled, setLocalEnabled] = useState<boolean | null>(null);
  const enabled = localEnabled ?? Boolean(user?.two_factor_enabled);

  const [stage, setStage] = useState<Stage>("idle");
  const [setupUri, setSetupUri] = useState("");
  const [setupQr, setSetupQr] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");
  const [codesSaved, setCodesSaved] = useState(false);

  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const context = useMemo(
    () => ({ email: user?.email, name: user?.name }),
    [user?.email, user?.name],
  );
  const checks = reviewPassword(newPassword, context);
  const score = passwordScore(newPassword, context);
  const canSubmitPassword =
    oldPassword.length > 0 &&
    passwordReady(newPassword, context) &&
    newPassword === confirmPassword &&
    !passwordBusy;

  const otpauth = useMemo(() => parseOtpauth(setupUri), [setupUri]);

  const beginSetup = useCallback(async () => {
    setError("");
    setNotice("");
    setBusy(true);
    setStage("scan");
    setCode("");
    setCodesSaved(false);
    try {
      if (!live) {
        setSetupUri(demoOtpauth());
        setSetupQr("");
        setNotice("Preview setup — the QR code and secret below are a demonstration, not a real device.");
        return;
      }
      const result = await authApi.setupTwoFactor(setupToken);
      setSetupUri(result.uri);
      setSetupQr(result.qr.startsWith("data:") ? result.qr : "");
      setNotice("");
    } catch (requestError) {
      setStage("idle");
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Two-factor setup could not be started. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }, [live, setupToken]);

  useEffect(() => {
    if (setupToken && stage === "idle" && !enabled) void beginSetup();
  }, [beginSetup, enabled, setupToken, stage]);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(current => (current === message ? "" : current)), 6000);
  }

  async function confirmSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!live) {
        setBackupCodes(demoTwoFactor.backupCodes);
      } else {
        const result = await authApi.confirmTwoFactor(code, setupToken);
        setBackupCodes(result.backup_codes);
        await refreshUser().catch(() => undefined);
      }
      setLocalEnabled(true);
      setStage("codes");
      setCode("");
      if (setupToken) {
        const url = new URL(window.location.href);
        url.searchParams.delete("token");
        window.history.replaceState({}, "", url.toString());
      }
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.code === "NO_PENDING_DEVICE"
            ? "The setup expired. Start again to get a fresh QR code."
            : requestError.message
          : "That code could not be verified. Check the clock on your phone and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function disableTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!live) {
        setLocalEnabled(false);
        flash("Two-factor turned off in this preview. Nothing was sent to a server.");
      } else {
        await authApi.disableTwoFactor(disablePassword, disableCode);
        await refreshUser().catch(() => undefined);
        setLocalEnabled(false);
        flash("Two-factor authentication is off. Your backup codes no longer work.");
      }
      setDisableOpen(false);
      setDisablePassword("");
      setDisableCode("");
      setStage("idle");
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.code === "MFA_REQUIRED_FOR_ROLE"
            ? "Your role requires two-factor. It cannot be switched off while you hold it."
            : requestError.message
          : "Two-factor could not be turned off. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordNotice("");
    if (newPassword !== confirmPassword) {
      setPasswordError("The two new passwords do not match.");
      return;
    }
    if (!passwordReady(newPassword, context)) {
      setPasswordError("The new password does not meet the rules below.");
      return;
    }
    setPasswordBusy(true);
    try {
      if (!live) {
        setPasswordNotice(
          "Password rules passed. In preview nothing is changed — connect the API to update your real password.",
        );
      } else {
        await authApi.changePassword(oldPassword, newPassword);
        setPasswordNotice("Password changed. Other devices keep working until their session expires.");
      }
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      setPasswordError(
        requestError instanceof ApiError
          ? requestError.code === "WRONG_PASSWORD"
            ? "Your current password is incorrect."
            : requestError.code === "WEAK_PASSWORD"
              ? "That password is too weak. Use a longer, less common one."
              : requestError.message
          : "The password could not be changed. Try again.",
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  async function copyValue(key: string, value: string) {
    const ok = await copyText(value);
    if (ok) {
      setCopied(key);
      window.setTimeout(() => setCopied(current => (current === key ? "" : current)), 2500);
    } else {
      setError("Copy failed. Select the text and copy it manually.");
    }
  }

  function downloadCodes() {
    downloadFile(
      `cohort-backup-codes-${new Date().toISOString().slice(0, 10)}.txt`,
      backupCodesText(backupCodes, user?.email),
      "text/plain",
    );
  }

  const shownState = enabled ? (mandatory ? "on-required" : "on") : state;
  const shownCopy = twoFactorCopy[shownState];

  return (
    <section className="security-page">
      <header className="security-heading">
        <div>
          <span className="mono-label">{forced ? "ACCOUNT SECURITY // FIRST LOGIN" : "ACCOUNT // SECURITY"}</span>
          <h1>
            Lock the door,
            <br />
            <span>then learn.</span>
          </h1>
          <p>
            {forced
              ? "Your role needs an authenticator app before you can continue. Scan the code, confirm one six-digit number, and save the backup codes."
              : "Two-factor, a strong password and an honest view of where your data goes. Nothing here is hidden behind a support ticket."}
          </p>
        </div>
        <div className={`security-shield ${enabled ? "is-on" : "is-off"}`} aria-hidden="true">
          <ShieldCheck />
          <span>{enabled ? "PROTECTED" : "NOT ENABLED"}</span>
          <small>{roleLabel(user?.roles)}</small>
        </div>
      </header>

      {!live ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            The API is not connected, so the QR code, backup codes and password checks are real
            rules applied to sample data. Nothing is changed on a server.
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="certificate-notice" role="status">
          {notice}
        </p>
      ) : null}

      <div className="security-layout">
        <div className="security-main">
          <section className="security-card" id="two-factor">
            <div className="security-card-head">
              <div>
                <span className="mono-label">TWO-FACTOR AUTHENTICATION</span>
                <h2>{enabled ? "A second key at login" : "Add a second key"}</h2>
              </div>
              <span className={`security-state ${shownCopy.tone}`}>{shownCopy.label}</span>
            </div>
            <p className="security-lede">{shownCopy.detail}</p>

            {stage === "codes" ? (
              <div className="backup-panel">
                <div className="backup-warning">
                  <AlertTriangle />
                  <div>
                    <strong>These ten codes are shown once.</strong>
                    <small>
                      Each one works once instead of an authenticator code. Store them offline —
                      print them, or put them in a password manager. Anyone with a code and your
                      password can sign in.
                    </small>
                  </div>
                </div>
                <ol className="backup-codes">
                  {backupCodes.map((entry, index) => (
                    <li key={entry}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <code>{formatBackupCode(entry)}</code>
                    </li>
                  ))}
                </ol>
                <div className="backup-actions">
                  <button
                    type="button"
                    className="ui-button ui-button--secondary"
                    onClick={() => void copyValue("codes", backupCodes.map(formatBackupCode).join("\n"))}
                  >
                    {copied === "codes" ? <Check /> : <Copy />}
                    {copied === "codes" ? "Copied" : "Copy all"}
                  </button>
                  <button type="button" className="ui-button ui-button--secondary" onClick={downloadCodes}>
                    <Download /> Download .txt
                  </button>
                  <button
                    type="button"
                    className="ui-button ui-button--primary"
                    onClick={() => {
                      setCodesSaved(true);
                      setStage("idle");
                    }}
                  >
                    I have saved them <ArrowRight />
                  </button>
                </div>
                {!codesSaved ? (
                  <p className="backup-fineprint">
                    Once you leave this screen the codes cannot be shown again. You can regenerate
                    them by disabling and re-enabling two-factor.
                  </p>
                ) : null}
              </div>
            ) : stage === "scan" ? (
              <div className="setup-panel">
                <div className="setup-grid">
                  <div className="setup-qr">
                    {setupQr ? (
                      // The API returns a PNG data URL; a real img keeps the exact QR.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={setupQr} alt="Two-factor QR code" width={188} height={188} />
                    ) : setupUri ? (
                      <QRCodeSVG value={setupUri} size={188} level="M" aria-label="Two-factor QR code" />
                    ) : (
                      <span className="setup-qr-placeholder">
                        <QrCode />
                      </span>
                    )}
                    <span className="mono-label">SCAN WITH YOUR APP</span>
                  </div>

                  <div className="setup-steps">
                    <ol>
                      <li>
                        <span>01</span>
                        <div>
                          <strong>Open your authenticator app</strong>
                          <small>Google Authenticator, Microsoft Authenticator, or a password manager.</small>
                        </div>
                      </li>
                      <li>
                        <span>02</span>
                        <div>
                          <strong>Scan the code, or type the secret</strong>
                          <small>Both add the same Cohort Learn account to the app.</small>
                        </div>
                      </li>
                      <li>
                        <span>03</span>
                        <div>
                          <strong>Enter the six-digit number below</strong>
                          <small>It changes every 30 seconds. Confirm once and the device is on.</small>
                        </div>
                      </li>
                    </ol>

                    {otpauth ? (
                      <div className="setup-secret">
                        <span className="mono-label">SECRET IF YOU CANNOT SCAN</span>
                        <div>
                          <code>{groupSecret(otpauth.secret)}</code>
                          <button
                            type="button"
                            onClick={() => void copyValue("secret", otpauth.secret)}
                            aria-label="Copy setup secret"
                          >
                            {copied === "secret" ? <Check /> : <Copy />}
                          </button>
                        </div>
                        <small>
                          {otpauth.issuer} · {otpauth.account} · {otpauth.digits} digits ·{" "}
                          {otpauth.period}s
                        </small>
                      </div>
                    ) : null}

                    <div className="setup-apps">
                      {authenticatorApps.map(app => (
                        <span key={app.name}>
                          {app.name} <i>{app.note}</i>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <form className="setup-confirm" onSubmit={confirmSetup}>
                  <label>
                    Authenticator code
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="000000"
                      value={code}
                      onChange={event => setCode(event.target.value.replace(/\D/g, ""))}
                      required
                      autoFocus
                    />
                  </label>
                  <button
                    type="submit"
                    className="ui-button ui-button--primary"
                    disabled={busy || code.length !== 6}
                  >
                    {busy ? "Verifying…" : <>Turn on two-factor <ArrowRight /></>}
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setStage("idle");
                      setCode("");
                      setError("");
                    }}
                  >
                    <RotateCcw /> Cancel setup
                  </button>
                </form>
              </div>
            ) : enabled ? (
              <div className="security-enabled">
                <div className="security-fact-row">
                  <div>
                    <strong>Authenticator app</strong>
                    <small>
                      {mandatory
                        ? "Required for your role — it stays on while you hold it."
                        : "You can turn it off with your password and a current code."}
                    </small>
                  </div>
                  <span className="security-pill is-on">
                    <Check /> Active
                  </span>
                </div>
                <div className="security-fact-row">
                  <div>
                    <strong>Backup codes</strong>
                    <small>
                      {codesSaved
                        ? "Saved. Ten single-use codes, each working once."
                        : "Ten single-use codes were issued when you turned it on. Regenerate them if they are lost."}
                    </small>
                  </div>
                </div>
                {mandatory ? (
                  <p className="security-inline-note">
                    <Lock /> Your role must keep two-factor on. An admin can review this only after
                    you give up the role.
                  </p>
                ) : (
                  <div className="security-enabled-actions">
                    <button
                      type="button"
                      className="ui-button ui-button--secondary"
                      onClick={() => setDisableOpen(value => !value)}
                    >
                      {disableOpen ? "Keep two-factor on" : "Turn off two-factor"}
                    </button>
                  </div>
                )}

                {disableOpen ? (
                  <form className="disable-form" onSubmit={disableTwoFactor}>
                    <p>
                      Confirm with your password and a current authenticator code. Both are checked
                      server side.
                    </p>
                    <div className="form-pair">
                      <label>
                        Current password
                        <input
                          type="password"
                          autoComplete="current-password"
                          value={disablePassword}
                          onChange={event => setDisablePassword(event.target.value)}
                          required
                        />
                      </label>
                      <label>
                        Authenticator code
                        <input
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          value={disableCode}
                          onChange={event => setDisableCode(event.target.value.replace(/\D/g, ""))}
                          required
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="ui-button ui-button--danger"
                      disabled={busy || disablePassword.length === 0 || disableCode.length !== 6}
                    >
                      {busy ? "Turning off…" : "Turn off two-factor"}
                    </button>
                  </form>
                ) : null}
              </div>
            ) : (
              <div className="security-off">
                <div className="security-off-points">
                  <span>
                    <Check /> One code now, not just a password
                  </span>
                  <span>
                    <Check /> Works offline, with no SMS needed
                  </span>
                  <span>
                    <Check /> Backup codes for a lost phone
                  </span>
                </div>
                <button
                  type="button"
                  className="ui-button ui-button--primary"
                  onClick={() => void beginSetup()}
                  disabled={busy}
                >
                  <QrCode /> {busy ? "Preparing…" : "Set up two-factor"} <ArrowRight />
                </button>
                {mandatory ? (
                  <p className="security-inline-note is-warning">
                    <AlertTriangle /> Your role requires this. You will be asked again at the next
                    login until it is on.
                  </p>
                ) : null}
              </div>
            )}
          </section>

          {!forced ? (
            <section className="security-card" id="password">
              <div className="security-card-head">
                <div>
                  <span className="mono-label">PASSWORD</span>
                  <h2>Change your password</h2>
                </div>
                <span className="security-state is-neutral">
                  <KeyRound /> Argon2id
                </span>
              </div>
              <p className="security-lede">
                At least 10 characters, and never reused from another site. We check the new
                password before saving it.
              </p>
              <form className="password-form" onSubmit={changePassword}>
                <label>
                  Current password
                  <input
                    type={showPasswords ? "text" : "password"}
                    autoComplete="current-password"
                    value={oldPassword}
                    onChange={event => setOldPassword(event.target.value)}
                    required
                  />
                </label>
                <div className="form-pair">
                  <label>
                    New password
                    <input
                      type={showPasswords ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={event => setNewPassword(event.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Confirm new password
                    <input
                      type={showPasswords ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={event => setConfirmPassword(event.target.value)}
                      required
                    />
                  </label>
                </div>

                <label className="show-password-toggle">
                  <input
                    type="checkbox"
                    checked={showPasswords}
                    onChange={event => setShowPasswords(event.target.checked)}
                  />
                  Show passwords
                </label>

                <div className="password-meter" aria-live="polite">
                  <div className="password-meter-head">
                    <span className="mono-label">STRENGTH</span>
                    <strong data-score={score}>{scoreLabels[score]}</strong>
                  </div>
                  <div className="password-meter-track">
                    {[0, 1, 2, 3].map(index => (
                      <span key={index} className={score > index ? "is-filled" : ""} />
                    ))}
                  </div>
                  <ul className="password-checks">
                    {checks.map(check => (
                      <li
                        key={check.key}
                        className={check.met ? "is-met" : check.hard && newPassword ? "is-missing" : ""}
                      >
                        <Check /> {check.label}
                        {check.hard ? <em>required</em> : null}
                      </li>
                    ))}
                    <li className={confirmPassword && confirmPassword === newPassword ? "is-met" : ""}>
                      <Check /> Both new passwords match
                    </li>
                  </ul>
                </div>

                {passwordError ? (
                  <p className="form-error" role="alert">
                    {passwordError}
                  </p>
                ) : null}
                {passwordNotice ? (
                  <p className="certificate-notice" role="status">
                    {passwordNotice}
                  </p>
                ) : null}

                <div className="password-actions">
                  <button type="submit" className="ui-button ui-button--primary" disabled={!canSubmitPassword}>
                    {passwordBusy ? "Saving…" : <>Change password <ArrowRight /></>}
                  </button>
                  <a className="text-button" href="/reset-password">
                    Forgot your current password?
                  </a>
                </div>
              </form>
            </section>
          ) : null}

          <section className="security-card">
            <div className="security-card-head">
              <div>
                <span className="mono-label">HOW THE SESSION WORKS</span>
                <h2>Short tokens, quiet refresh</h2>
              </div>
              <span className="security-state is-neutral">
                <Clock /> 15 min
              </span>
            </div>
            <div className="session-facts">
              {sessionFacts.map(fact => (
                <div key={fact.title}>
                  <strong>{fact.title}</strong>
                  <small>{fact.body}</small>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="security-side">
          <section className="security-note">
            <span className="mono-label">BEFORE YOU CONTINUE</span>
            <ul className="security-checklist">
              {securityChecklist.map(item => (
                <li key={item}>
                  <Check /> {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="security-note">
            <span className="mono-label">LOST YOUR PHONE?</span>
            <h3>Use a backup code</h3>
            <p>
              Enter any unused backup code at the login prompt instead of an authenticator number.
              Each code works once. If they are gone too, contact support — identity is verified
              before anything is reset.
            </p>
          </section>

          <section className="security-note">
            <span className="mono-label">DATA AND PRIVACY</span>
            <h3>Your data, your call</h3>
            <p>
              Export or delete from Account settings. Deletion removes personal data and keeps
              anonymised records for certificates and statistics.
            </p>
            <a className="text-button" href="/settings#data">
              Manage your data <ArrowRight />
            </a>
          </section>

          <section className="security-note is-quiet">
            <Lock />
            <p>
              Staff accounts are checked for mandatory two-factor on every login. If it is missing,
              the account cannot reach any other page until setup is finished.
            </p>
          </section>
        </aside>
      </div>
    </section>
  );
}
