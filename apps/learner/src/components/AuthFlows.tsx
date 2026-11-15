"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowRight } from "./Icons";
import { useAuth } from "./AuthProvider";
import { ApiError, apiErrorDetail, authApi, isApiBaseConfigured } from "../lib/api";

function useNextPath() {
  const [next, setNext] = useState("/dashboard");
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("next");
    if (requested && requested.startsWith("/") && !requested.startsWith("//")) setNext(requested);
  }, []);
  return next;
}

export function SignupFlow() {
  const { login, updateProfile } = useAuth();
  const [step, setStep] = useState<"account" | "verify" | "quiz">("account");
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const demo = !isApiBaseConfigured();

  async function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (demo) {
      setStep("verify");
      return;
    }
    setBusy(true);
    try {
      const payload = channel === "email" ? { email: contact, password } : { phone: contact, password };
      await authApi.signup(payload);
      await authApi.sendOtp(contact, channel === "email" ? "verify_email" : "verify_phone");
      setStep("verify");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to create your account.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (demo) {
      setStep("quiz");
      return;
    }
    setBusy(true);
    try {
      await authApi.verifyOtp(contact, code, channel === "email" ? "verify_email" : "verify_phone");
      await login(contact, password);
      if (name.trim()) await updateProfile({ name: name.trim() }).catch(() => undefined);
      setStep("quiz");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "That code could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-card">
    <div className="auth-progress"><span className={step === "account" ? "is-active" : "is-done"}>01 ACCOUNT</span><span className={step === "verify" ? "is-active" : step === "quiz" ? "is-done" : ""}>02 VERIFY</span><span className={step === "quiz" ? "is-active" : ""}>03 PLACEMENT</span></div>
    {step === "account" && <form className="simple-form auth-form" onSubmit={submitAccount}>
      <label>Full name<input name="name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} required /></label>
      <div className="auth-channel"><button type="button" className={channel === "email" ? "is-selected" : ""} onClick={() => setChannel("email")}>Email</button><button type="button" className={channel === "phone" ? "is-selected" : ""} onClick={() => setChannel("phone")}>Phone</button></div>
      <label>{channel === "email" ? "Email address" : "Phone number"}<input name="contact" type={channel === "email" ? "email" : "tel"} autoComplete={channel === "email" ? "email" : "tel"} placeholder={channel === "phone" ? "+233 20 000 0000" : "you@example.com"} value={contact} onChange={event => setContact(event.target.value)} required /></label>
      <label>Password<div className="password-field"><input name="password" type={showPassword ? "text" : "password"} minLength={10} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="ui-button ui-button--primary" disabled={busy}>{busy ? "Creating account…" : <>Send verification code <ArrowRight /></>}</button>
    </form>}
    {step === "verify" && <form className="simple-form auth-form" onSubmit={submitVerification}><p className="auth-note">We sent a 6-digit code to your {channel}. Enter it below to continue.</p><label>Verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} required /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="ui-button ui-button--primary" disabled={busy}>{busy ? "Verifying…" : <>Verify contact <ArrowRight /></>}</button><button type="button" className="text-button" onClick={() => setStep("account")}>Change contact</button></form>}
    {step === "quiz" && <form className="simple-form auth-form" onSubmit={event => { event.preventDefault(); window.location.href = "/dashboard"; }}><p className="auth-note">Three quick questions help us recommend the right starting point.</p><label>What do you want to build?<select value={answer} onChange={event => setAnswer(event.target.value)} required><option value="">Select one</option><option>Web and mobile products</option><option>Cloud infrastructure</option><option>Security systems</option><option>Data products</option></select></label><label>How would you describe your current level?<select required defaultValue=""><option value="">Select one</option><option>Starting from zero</option><option>I have some practice</option><option>I work in tech already</option></select></label><label>How much time can you commit weekly?<select required defaultValue=""><option value="">Select one</option><option>2–4 hours</option><option>5–8 hours</option><option>9+ hours</option></select></label><button className="ui-button ui-button--primary">See my recommended track <ArrowRight /></button></form>}
  </div>;
}

export function LoginFlow() {
  const { login, completeTwoFactor, status } = useAuth();
  const next = useNextPath();
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [mfaToken, setMfaToken] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const result = await login(identifier, password);
      if (result.status === "mfa") {
        setMfaToken(result.mfaToken);
        return;
      }
      window.location.href = next;
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.code === "MFA_SETUP_REQUIRED") {
        const token = apiErrorDetail(requestError, "setup_token");
        if (token) {
          window.location.href = `/security/2fa?token=${encodeURIComponent(token)}`;
          return;
        }
        setError("Your role requires two-factor setup before you can continue. Open Security settings to finish it.");
        return;
      }
      setError(requestError instanceof ApiError ? requestError.message : "Unable to log in. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await completeTwoFactor(mfaToken, mfaCode);
      window.location.href = next;
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "That code could not be verified.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (mfaToken) {
    return <form className="simple-form auth-form" onSubmit={submitMfa}>
      <p className="auth-note">Two-factor authentication is enabled on this account. Enter your 6-digit authenticator code or a backup code.</p>
      <label>Authentication code<input inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={mfaCode} onChange={event => setMfaCode(event.target.value.trim())} autoFocus required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="ui-button ui-button--primary" disabled={isSubmitting}>{isSubmitting ? "Verifying…" : <>Verify and continue <ArrowRight /></>}</button>
      <button type="button" className="text-button" onClick={() => { setMfaToken(""); setMfaCode(""); setError(""); }}>Use a different account</button>
    </form>;
  }

  return <form className="simple-form auth-form" onSubmit={submit}>
    <label>Email or phone<input autoComplete="username" value={identifier} onChange={event => setIdentifier(event.target.value)} required /></label>
    <label>Password<div className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></div></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="auth-options"><label className="checkbox-label"><input type="checkbox" defaultChecked /> Keep me signed in</label><a href="/reset-password">Forgot password?</a></div>
    <button className="ui-button ui-button--primary" disabled={isSubmitting || status === "loading"}>{isSubmitting ? "Logging in…" : <>Log in <ArrowRight /></>}</button>
    <a className="text-button" href="/verify">Need a new verification code?</a>
  </form>;
}

export function PasswordResetFlow() {
  const [step, setStep] = useState<"request" | "confirm" | "done">("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isApiBaseConfigured()) await authApi.requestPasswordReset(identifier);
      setStep("confirm");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to send reset instructions.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isApiBaseConfigured()) await authApi.confirmPasswordReset(identifier, code, password);
      setStep("done");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to reset your password.");
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return <div className="simple-form auth-form"><p className="auth-note">Your password has been changed. Sign in with your new password.</p><a className="ui-button ui-button--primary" href="/login">Return to login <ArrowRight /></a></div>;
  }

  if (step === "confirm") {
    return <form className="simple-form auth-form" onSubmit={confirm}>
      <p className="auth-note">Enter the 6-digit code we sent to {identifier} and choose a new password.</p>
      <label>Verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} required /></label>
      <label>New password<input type="password" minLength={10} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="ui-button ui-button--primary" disabled={busy}>{busy ? "Updating…" : <>Set new password <ArrowRight /></>}</button>
      <button type="button" className="text-button" onClick={() => setStep("request")}>Use a different contact</button>
    </form>;
  }

  return <form className="simple-form auth-form" onSubmit={request}>
    <label>Email or phone<input autoComplete="username" value={identifier} onChange={event => setIdentifier(event.target.value)} required /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="ui-button ui-button--primary" disabled={busy}>{busy ? "Sending…" : <>Send reset code <ArrowRight /></>}</button>
  </form>;
}

export function VerifyContactFlow() {
  const [identifier, setIdentifier] = useState("");
  const [purpose, setPurpose] = useState<"verify_email" | "verify_phone">("verify_email");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isApiBaseConfigured()) await authApi.sendOtp(identifier, purpose);
      setSent(true);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to send a code.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isApiBaseConfigured()) {
        await authApi.verifyOtp(identifier, code, purpose);
      }
      window.location.href = "/dashboard";
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "That code could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="simple-form auth-form">
    {!sent ? <form className="simple-form auth-form" onSubmit={send}>
      <div className="auth-channel"><button type="button" className={purpose === "verify_email" ? "is-selected" : ""} onClick={() => setPurpose("verify_email")}>Email</button><button type="button" className={purpose === "verify_phone" ? "is-selected" : ""} onClick={() => setPurpose("verify_phone")}>Phone</button></div>
      <label>{purpose === "verify_email" ? "Email address" : "Phone number"}<input type={purpose === "verify_email" ? "email" : "tel"} autoComplete={purpose === "verify_email" ? "email" : "tel"} value={identifier} onChange={event => setIdentifier(event.target.value)} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="ui-button ui-button--primary" disabled={busy}>{busy ? "Sending…" : <>Send a new code <ArrowRight /></>}</button>
    </form> : <form className="simple-form auth-form" onSubmit={verify}>
      <p className="auth-note">Enter the 6-digit code we sent to {identifier}.</p>
      <label>Verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="ui-button ui-button--primary" disabled={busy}>{busy ? "Verifying…" : <>Verify code <ArrowRight /></>}</button>
      <button type="button" className="text-button" onClick={() => setSent(false)}>Use a different contact</button>
    </form>}
  </div>;
}
