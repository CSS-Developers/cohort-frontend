"use client";

import { useEffect, useState } from "react";
import LearnerShell from "../../../components/LearnerShell";
import PublicShell from "../../../components/PublicShell";
import SecurityPanel from "../../../components/SecurityPanel";
import { useAuth } from "../../../components/AuthProvider";
import { ArrowRight, Lock, ShieldCheck } from "../../../components/Icons";

export default function TwoFactorPage() {
  const { status, user } = useAuth();
  const [setupToken, setSetupToken] = useState<string | undefined>(undefined);
  const [read, setRead] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    setSetupToken(token ?? undefined);
    setRead(true);
  }, []);

  const authenticated = status === "authenticated";
  const forced = Boolean(setupToken) && !authenticated;

  const rail = (
    <>
      <div className="rail-card">
        <span className="mono-label">ACCOUNT STATUS</span>
        <strong className="rail-status">{user?.two_factor_enabled ? "PROTECTED" : "PASSWORD ONLY"}</strong>
        <p>
          {user?.two_factor_enabled
            ? "Your account asks for a code at every login, on every device."
            : "A password alone can be reused or guessed. Add an authenticator app."}
        </p>
        <a href="/settings">
          Account settings <ArrowRight />
        </a>
      </div>
      <div className="rail-card">
        <span className="mono-label">WHY IT MATTERS</span>
        <div className="rail-checks">
          <span>
            <ShieldCheck /> Blocks reused passwords
          </span>
          <span>
            <Lock /> Staff roles must use it
          </span>
        </div>
        <p>Ten single-use backup codes keep you in if the phone is lost.</p>
      </div>
    </>
  );

  if (!read || status === "loading") {
    return (
      <PublicShell>
        <main className="simple-page shell auth-narrow" aria-busy="true">
          <span className="ui-skeleton security-skeleton" />
          <span className="ui-skeleton security-skeleton" />
        </main>
      </PublicShell>
    );
  }

  if (status === "anonymous" && !forced) {
    return (
      <PublicShell>
        <main className="simple-page shell auth-narrow">
          <span className="mono-label">ACCOUNT SECURITY // 2FA</span>
          <h1>
            Sign in,
            <br />
            <span>then set it up.</span>
          </h1>
          <p>
            Two-factor setup belongs to a signed-in account. Log in first, then open Security
            settings to scan the code.
          </p>
          <div className="twofa-guest-actions">
            <a className="ui-button ui-button--primary" href="/login?next=/security/2fa">
              Log in <ArrowRight />
            </a>
            <a className="ui-button ui-button--secondary" href="/signup">
              Create an account
            </a>
          </div>
        </main>
      </PublicShell>
    );
  }

  if (authenticated) {
    return (
      <LearnerShell rail={rail}>
        <SecurityPanel setupToken={setupToken} />
      </LearnerShell>
    );
  }

  return (
    <PublicShell>
      <main className="security-public shell">
        {forced ? (
          <div className="security-forced-banner">
            <Lock />
            <span>
              First login: your role requires two-factor. Finish setup below, then log in again.
            </span>
          </div>
        ) : null}
        <SecurityPanel setupToken={setupToken} />
      </main>
    </PublicShell>
  );
}
