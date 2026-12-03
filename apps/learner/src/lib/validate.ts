/*
 * Form checks for the auth and onboarding screens. They tell people what to fix before anything is
 * sent. The API still checks everything again (it's the authority), so these only need to match its
 * rules closely enough that a form the browser accepts is almost always accepted by the server:
 * - phone: Ghana numbers as 0XXXXXXXXX, +233XXXXXXXXX or 233XXXXXXXXX (apps/accounts/validators.py)
 * - password: at least 10 characters, not all numbers (Django's MinimumLength and Numeric validators);
 *   the server also rejects common and leaked passwords, which the browser can't check offline.
 *
 * Each check returns a message key under `validation.*`, or null when the value is fine.
 */

export type Check = string | null;

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
const GHANA_PHONE = /^(0\d{9}|\+233\d{9}|233\d{9})$/;
const NAME = /^[\p{L}][\p{L}\p{M}' .-]*$/u;

export const MIN_PASSWORD = 10;

export const cleanPhone = (v: string) => v.replace(/[\s\-()]/g, "");

export function checkEmail(v: string): Check {
  const s = v.trim();
  if (!s) return "validation.emailRequired";
  return EMAIL.test(s) ? null : "validation.emailFormat";
}

export function checkPhone(v: string): Check {
  const s = cleanPhone(v.trim());
  if (!s) return "validation.phoneRequired";
  return GHANA_PHONE.test(s) ? null : "validation.phoneFormat";
}

/** Email or Ghana phone, decided by whether there's an @. */
export function checkContact(v: string): Check {
  const s = v.trim();
  if (!s) return "validation.contactRequired";
  return s.includes("@") ? checkEmail(s) : /[a-z]/i.test(s) ? "validation.contactFormat" : checkPhone(s);
}

export function checkName(v: string): Check {
  const s = v.trim();
  if (!s) return "validation.nameRequired";
  if (s.length < 2) return "validation.nameShort";
  if (s.length > 80) return "validation.nameLong";
  return NAME.test(s) ? null : "validation.nameChars";
}

export function checkBirthYear(v: string, now = new Date().getFullYear()): Check {
  if (!v) return "validation.birthYearRequired";
  if (!/^\d{4}$/.test(v)) return "validation.birthYearFormat";
  const y = Number(v);
  if (y > now - 10) return "validation.birthYearYoung";
  if (y < now - 100) return "validation.birthYearOld";
  return null;
}

export function checkPassword(v: string, contact = ""): Check {
  if (!v) return "validation.passwordRequired";
  if (v.length < MIN_PASSWORD) return "validation.passwordShort";
  if (/^\d+$/.test(v)) return "validation.passwordNumeric";
  if (/^(.)\1+$/.test(v)) return "validation.passwordRepeated";
  const c = contact.trim().toLowerCase();
  if (c && (v.toLowerCase() === c || v.toLowerCase() === c.split("@")[0])) return "validation.passwordContact";
  return null;
}

export function checkCode(v: string, allowBackup = false): Check {
  if (!v) return "validation.codeRequired";
  if (/^\d{6}$/.test(v)) return null;
  if (allowBackup && /^[0-9a-z]{10}$/i.test(v)) return null;
  return allowBackup ? "validation.codeOrBackup" : "validation.codeFormat";
}

export function checkRequired(v: string, key: string): Check {
  return v.trim() ? null : key;
}

/** Run a set of checks; returns the errors that apply (field → message key). */
export function collect(checks: Record<string, Check>): Record<string, string> {
  return Object.fromEntries(Object.entries(checks).filter((e): e is [string, string] => e[1] !== null));
}

/** Move focus to the first field with an error, so keyboard and screen-reader users land on it. */
export function focusFirst(errors: Record<string, string>, order: string[]) {
  const first = order.find((f) => errors[f]);
  if (first && typeof document !== "undefined") document.getElementById(first)?.focus();
}
