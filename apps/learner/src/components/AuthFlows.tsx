"use client";

import { FormEvent, useState } from "react";
import { ArrowRight } from "./Icons";
import { ApiError, isApiBaseConfigured, learnerApi, storeAccessToken } from "../lib/api";

export function SignupFlow() {
  const [step, setStep] = useState<"account" | "verify" | "quiz">("account");
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [showPassword, setShowPassword] = useState(false);
  const [answer, setAnswer] = useState("");

  function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep("verify");
  }

  function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep("quiz");
  }

  return <div className="auth-card">
    <div className="auth-progress"><span className={step === "account" ? "is-active" : "is-done"}>01 ACCOUNT</span><span className={step === "verify" ? "is-active" : step === "quiz" ? "is-done" : ""}>02 VERIFY</span><span className={step === "quiz" ? "is-active" : ""}>03 PLACEMENT</span></div>
    {step === "account" && <form className="simple-form auth-form" onSubmit={submitAccount}>
      <label>Full name<input name="name" autoComplete="name" required /></label>
      <div className="auth-channel"><button type="button" className={channel === "email" ? "is-selected" : ""} onClick={() => setChannel("email")}>Email</button><button type="button" className={channel === "phone" ? "is-selected" : ""} onClick={() => setChannel("phone")}>Phone</button></div>
      <label>{channel === "email" ? "Email address" : "Phone number"}<input name="contact" type={channel === "email" ? "email" : "tel"} autoComplete={channel === "email" ? "email" : "tel"} placeholder={channel === "phone" ? "+233 20 000 0000" : "you@example.com"} required /></label>
      <label>Password<div className="password-field"><input name="password" type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div></label>
      <button className="ui-button ui-button--primary">Send verification code <ArrowRight /></button>
    </form>}
    {step === "verify" && <form className="simple-form auth-form" onSubmit={submitVerification}><p className="auth-note">We sent a 6-digit code to your {channel}. Enter it below to continue.</p><label>Verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required /></label><button className="ui-button ui-button--primary">Verify contact <ArrowRight /></button><button type="button" className="text-button" onClick={() => setStep("account")}>Change contact</button></form>}
    {step === "quiz" && <form className="simple-form auth-form" onSubmit={event => { event.preventDefault(); window.location.href = "/dashboard"; }}><p className="auth-note">Three quick questions help us recommend the right starting point.</p><label>What do you want to build?<select value={answer} onChange={event => setAnswer(event.target.value)} required><option value="">Select one</option><option>Web and mobile products</option><option>Cloud infrastructure</option><option>Security systems</option><option>Data products</option></select></label><label>How would you describe your current level?<select required><option value="">Select one</option><option>Starting from zero</option><option>I have some practice</option><option>I work in tech already</option></select></label><label>How much time can you commit weekly?<select required><option value="">Select one</option><option>2–4 hours</option><option>5–8 hours</option><option>9+ hours</option></select></label><button className="ui-button ui-button--primary">See my recommended track <ArrowRight /></button></form>}
  </div>;
}

export function LoginFlow() {
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      if (!isApiBaseConfigured()) {
        window.location.href = "/dashboard";
        return;
      }
      const result = await learnerApi.login(identifier, password);
      storeAccessToken(result.access);
      window.location.href = "/dashboard";
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Unable to log in. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return <form className="simple-form auth-form" onSubmit={submit}>
    <label>Email or phone<input autoComplete="username" value={identifier} onChange={event => setIdentifier(event.target.value)} required /></label>
    <label>Password<div className="password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></div></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="auth-options"><label className="checkbox-label"><input type="checkbox" /> Remember me</label><a href="/reset-password">Forgot password?</a></div>
    <button className="ui-button ui-button--primary" disabled={isSubmitting}>{isSubmitting ? "Logging in…" : "Log in"} <ArrowRight /></button>
    <a className="text-button" href="/verify">Need a new verification code?</a>
  </form>;
}
