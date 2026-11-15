import type { Learner } from "./api";

/* ------------------------------------------------------------- 2FA and roles */

export const MFA_MANDATORY_ROLES = ["admin", "author", "mentor"];

export function roleNeedsMfa(roles: Learner["roles"] | undefined): boolean {
  if (!roles) return false;
  return roles.some(role => MFA_MANDATORY_ROLES.includes(role.role));
}

export function roleLabel(roles: Learner["roles"] | undefined): string {
  if (!roles || roles.length === 0) return "learner";
  return roles
    .map(role => role.role)
    .sort((a, b) => {
      const rank = (value: string) => {
        const index = ["admin", "author", "mentor", "learner"].indexOf(value);
        return index === -1 ? 99 : index;
      };
      return rank(a) - rank(b);
    })
    .join(" · ");
}

export type TwoFactorState = "optional" | "required" | "on" | "on-required";

export function twoFactorState(user: Learner | null): TwoFactorState {
  const required = roleNeedsMfa(user?.roles);
  if (user?.two_factor_enabled) return required ? "on-required" : "on";
  return required ? "required" : "optional";
}

export const twoFactorCopy: Record<TwoFactorState, { label: string; tone: string; detail: string }> = {
  optional: {
    label: "Not enabled",
    tone: "is-off",
    detail: "Optional for learners, strongly recommended before you sit a certification exam.",
  },
  required: {
    label: "Required for your role",
    tone: "is-required",
    detail: "Your role must use an authenticator app. You cannot use the platform until it is set up.",
  },
  on: {
    label: "Enabled",
    tone: "is-on",
    detail: "Your account asks for a six-digit code at every login, on every device.",
  },
  "on-required": {
    label: "Enabled · required",
    tone: "is-on",
    detail: "Enabled, and mandatory for your role. It cannot be switched off while you hold that role.",
  },
};

/* ---------------------------------------------------------- password policy */

export type PasswordCheck = { key: string; label: string; met: boolean; hard: boolean };

const commonPasswords = [
  "password",
  "password1",
  "1234567890",
  "qwertyuiop",
  "letmein123",
  "iloveyou1",
  "welcome123",
  "admin12345",
  "cohort1234",
  "ghana12345",
];

export function localPart(email: string | undefined): string {
  if (!email) return "";
  return email.split("@")[0]?.toLowerCase() ?? "";
}

export function reviewPassword(
  password: string,
  context: { email?: string; name?: string; newPassword?: boolean } = {},
): PasswordCheck[] {
  const value = password ?? "";
  const lower = value.toLowerCase();
  const userPart = localPart(context.email);
  const namePart = (context.name ?? "").trim().split(" ")[0]?.toLowerCase() ?? "";

  return [
    {
      key: "length",
      label: "At least 10 characters",
      met: value.length >= 10,
      hard: true,
    },
    {
      key: "long",
      label: "12 or more is better",
      met: value.length >= 12,
      hard: false,
    },
    {
      key: "cases",
      label: "Upper and lower case letters",
      met: /[a-z]/.test(value) && /[A-Z]/.test(value),
      hard: false,
    },
    {
      key: "digit",
      label: "At least one number",
      met: /\d/.test(value),
      hard: false,
    },
    {
      key: "symbol",
      label: "At least one symbol",
      met: /[^A-Za-z0-9]/.test(value),
      hard: false,
    },
    {
      key: "common",
      label: "Not a commonly used password",
      met: value.length === 0 ? false : !commonPasswords.some(entry => lower.includes(entry)),
      hard: true,
    },
    {
      key: "personal",
      label: "Not your name or email",
      met:
        value.length === 0
          ? false
          : !(userPart.length >= 3 && lower.includes(userPart)) &&
            !(namePart.length >= 3 && lower.includes(namePart)),
      hard: true,
    },
    ...(context.newPassword
      ? [
          {
            key: "changed",
            label: "Different from your current password",
            met: value.length > 0,
            hard: true,
          },
        ]
      : []),
  ];
}

export function passwordScore(password: string, context: { email?: string; name?: string } = {}): number {
  const checks = reviewPassword(password, context).filter(check => check.key !== "changed");
  const passed = checks.filter(check => check.met).length;
  if (!password) return 0;
  return Math.min(4, Math.round((passed / checks.length) * 4));
}

export const scoreLabels = ["Too weak", "Weak", "Fair", "Good", "Strong"];

export function passwordReady(password: string, context: { email?: string; name?: string } = {}): boolean {
  return reviewPassword(password, context)
    .filter(check => check.hard)
    .every(check => check.met);
}

/* ---------------------------------------------------------------- otpauth */

export type OtpauthParts = { issuer: string; account: string; secret: string; digits: string; period: string };

export function parseOtpauth(uri: string): OtpauthParts | null {
  if (!uri.startsWith("otpauth://")) return null;
  try {
    const url = new URL(uri);
    const label = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    const [issuerFromLabel, ...rest] = label.split(":");
    const account = rest.length > 0 ? rest.join(":") : label;
    return {
      issuer: url.searchParams.get("issuer") || issuerFromLabel || "Cohort Learn",
      account,
      secret: url.searchParams.get("secret") || "",
      digits: url.searchParams.get("digits") || "6",
      period: url.searchParams.get("period") || "30",
    };
  } catch {
    return null;
  }
}

export function groupSecret(secret: string): string {
  return (secret.match(/.{1,4}/g) ?? []).join(" ");
}

export function formatBackupCode(code: string): string {
  const clean = code.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (clean.length <= 8) return clean.toUpperCase();
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8)}`.toUpperCase();
}

export function backupCodesText(codes: string[], account?: string): string {
  const header = [
    "Cohort Learn — two-factor backup codes",
    account ? `Account: ${account}` : "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "Each code works once. Keep them offline and separate from your phone.",
    "",
  ].filter(Boolean);
  const body = codes.map((code, index) => `${String(index + 1).padStart(2, "0")}.  ${code}`);
  return [...header, ...body, "", "If a code is lost, disable and re-enable two-factor to regenerate all ten."].join(
    "\n",
  );
}

export const authenticatorApps = [
  { name: "Google Authenticator", note: "Android, iOS" },
  { name: "Microsoft Authenticator", note: "Android, iOS" },
  { name: "1Password / Bitwarden", note: "Any device with the app" },
  { name: "Authy", note: "Multi-device, with backups" },
];

/* ------------------------------------------------------------ demo fixtures */

export const demoTwoFactor = {
  secret: "JBSWY3DPEHPK3PXP",
  account: "ama@example.com",
  issuer: "Cohort Learn",
  backupCodes: [
    "4f7k-2m9q-8xtr",
    "9d3p-6v1n-5kwc",
    "2h8s-7b4m-1zqe",
    "6t1w-9r3k-4ypd",
    "8n5c-2j7v-6mxa",
    "3q9z-5g1h-7rtb",
    "7m2d-8k4p-1vne",
    "5r6t-3x9c-2zhw",
    "1v4n-7m2s-9qky",
    "9c8b-6t3r-5mjp",
  ],
};

export function demoOtpauth(): string {
  const label = encodeURIComponent(`${demoTwoFactor.issuer}:${demoTwoFactor.account}`);
  return `otpauth://totp/${label}?secret=${demoTwoFactor.secret}&issuer=${encodeURIComponent(
    demoTwoFactor.issuer,
  )}&algorithm=SHA1&digits=6&period=30`;
}

/* ------------------------------------------------------------- session copy */

export const sessionFacts = [
  {
    title: "15-minute access token",
    body: "The access token lives in memory for the session only. A refresh cycle happens silently, and signing out clears it.",
  },
  {
    title: "Refresh token in an HttpOnly cookie",
    body: "JavaScript can never read the refresh token. It is Secure and SameSite=Lax, so it is not exposed to a script or a cross-site request.",
  },
  {
    title: "Argon2id password hashing",
    body: "Passwords are never stored or logged in plain text, and a breached-password check runs at sign-up.",
  },
  {
    title: "Login lockout after repeated failures",
    body: "Five wrong attempts from the same address lock the login for a short window. Recovery always goes through email or phone.",
  },
];

export const securityChecklist = [
  "Two-factor enabled — required for admins, authors and mentors",
  "A password you do not reuse anywhere else",
  "Backup codes stored offline, not in your email",
  "Reviewed devices and signed out anything unfamiliar",
];

/* --------------------------------------------------------------- data rights */

export type DataCategory = { key: string; label: string; detail: string; kept: string };

export const dataCategories: DataCategory[] = [
  {
    key: "profile",
    label: "Profile and contact",
    detail: "Name, email, phone, timezone, verification state and roles.",
    kept: "Removed on deletion.",
  },
  {
    key: "learning",
    label: "Learning progress",
    detail: "Enrollments, unit progress, answers, attempts and streaks.",
    kept: "Progress statistics kept without your name.",
  },
  {
    key: "submissions",
    label: "Practice and project work",
    detail: "Code you submit, test results, mentor reviews and rubric scores.",
    kept: "Anonymised, kept for certificate evidence.",
  },
  {
    key: "labs",
    label: "Lab sessions",
    detail: "Which labs you opened, and the terminal transcript metadata.",
    kept: "Session metadata removed after 90 days.",
  },
  {
    key: "payments",
    label: "Payments and receipts",
    detail: "Plan, amount, currency, channel and provider reference.",
    kept: "Kept for accounting, without your name.",
  },
  {
    key: "notifications",
    label: "Notifications",
    detail: "Every message sent to you, its channel and delivery status.",
    kept: "Removed on deletion.",
  },
  {
    key: "credentials",
    label: "Certificates and readiness",
    detail: "Issued certificates, public IDs, exam attempts and integrity flags.",
    kept: "Kept with a pseudonymous public ID, so verification still works.",
  },
];

export const deletionReasons = [
  "I no longer use Cohort Learn",
  "I am switching to another course",
  "I am worried about my privacy",
  "I want to start again with a new account",
  "Something else",
];

export const deletionConsequences = [
  "Your profile, contact details and notification history are removed.",
  "Active access, pause tokens and comeback challenges are cancelled.",
  "Projects, lab sessions and practice submissions are anonymised.",
  "Certificates already issued stay verifiable through their public ID, without your name.",
  "Payment records are kept for accounting, without your name.",
  "This cannot be undone. A new account starts from zero and cannot reclaim past certificates.",
];

export const retentionNotes = [
  "ID photos are deleted within 30 days of verification.",
  "Webcam snapshots are deleted after 30 days unless attached to an integrity case.",
  "Anonymous learning and payment records are kept for statistics and accounting.",
  "A guardian consent step applies to learners under 18.",
];

/* ---------------------------------------------------------------- exporting */

export function buildLocalSnapshot(
  user: Learner | null,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const read = (key: string) => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  return {
    exported_at: new Date().toISOString(),
    source: "cohort-learn-learner",
    format_version: 1,
    note:
      "Built in the browser from cached account data because the data-export endpoint is not available on this server.",
    account: user
      ? {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          timezone: user.timezone,
          status: user.status,
          email_verified: user.email_verified,
          phone_verified: user.phone_verified,
          two_factor_enabled: user.two_factor_enabled,
          roles: user.roles,
        }
      : null,
    preferences: {
      theme: read("cohort_theme"),
      notifications: read("cohort_notification_draft"),
      data_saver: read("cohort_data_saver"),
    },
    ...extra,
  };
}

export function downloadFile(filename: string, content: string, type = "application/json"): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportFilename(user: Learner | null): string {
  const stamp = new Date().toISOString().slice(0, 10);
  const slug = (user?.id || "learner").slice(0, 8);
  return `cohort-learn-${slug}-${stamp}.json`;
}

/* -------------------------------------------------------------- demo state */

export function demoDeletionReference(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  return `DEL-${new Date().getFullYear()}-${stamp}`;
}
