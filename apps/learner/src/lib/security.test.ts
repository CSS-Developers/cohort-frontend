import { expect, test } from "vitest";
import {
  backupCodesText,
  formatBackupCode,
  groupSecret,
  parseOtpauth,
  passwordReady,
  passwordScore,
  reviewPassword,
  roleNeedsMfa,
  twoFactorState,
} from "./security";
import type { Learner } from "./api";

const learner = (overrides: Partial<Learner> = {}): Learner => ({
  id: "u-1",
  email: "ama@example.com",
  phone: "+233200000000",
  name: "Ama Mensah",
  timezone: "Africa/Accra",
  status: "active",
  email_verified: true,
  phone_verified: true,
  two_factor_enabled: false,
  roles: [{ role: "learner", scope: {} }],
  ...overrides,
});

test("password rules require ten characters", () => {
  const checks = reviewPassword("short");
  const length = checks.find(check => check.key === "length");
  expect(length?.met).toBe(false);
  expect(length?.hard).toBe(true);
  expect(passwordReady("short")).toBe(false);
  expect(passwordReady("a-longer-passphrase-9")).toBe(true);
});

test("password rules reject the learner's own name and email", () => {
  const context = { email: "ama@example.com", name: "Ama Mensah" };
  expect(passwordReady("ama-mensah-91", context)).toBe(false);
  expect(passwordReady("ama-mensah-91")).toBe(true);
  expect(passwordReady("thunder-cactus-91", context)).toBe(true);
});

test("password score climbs with strength and is capped at four", () => {
  expect(passwordScore("")).toBe(0);
  expect(passwordScore("abcdefghij")).toBeLessThan(passwordScore("Abcdefghij1!"));
  expect(passwordScore("Abcdefghij1!-much-longer-passphrase")).toBeLessThanOrEqual(4);
});

test("password review flags a reused current password", () => {
  const checks = reviewPassword("same-password-1", { newPassword: true });
  expect(checks.some(check => check.key === "changed" && check.hard)).toBe(true);
});

test("backup codes are grouped for reading and writing", () => {
  expect(formatBackupCode("4f7k2m9q8xtr")).toBe("4F7K-2M9Q-8XTR");
  expect(formatBackupCode("short")).toBe("SHORT");
  const text = backupCodesText(["4f7k-2m9q-8xtr"], "ama@example.com");
  expect(text).toContain("Account: ama@example.com");
  expect(text).toContain("01.  4f7k-2m9q-8xtr");
});

test("the otpauth URI is parsed into its parts", () => {
  const uri = `otpauth://totp/${encodeURIComponent("Cohort Learn:ama@example.com")}?secret=JBSWY3DPEHPK3PXP&issuer=Cohort%20Learn&digits=6&period=30`;
  const parsed = parseOtpauth(uri);
  expect(parsed?.issuer).toBe("Cohort Learn");
  expect(parsed?.account).toBe("ama@example.com");
  expect(parsed?.secret).toBe("JBSWY3DPEHPK3PXP");
  expect(parseOtpauth("https://example.com")).toBeNull();
  expect(groupSecret("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
});

test("mandatory roles are read from role assignments", () => {
  expect(roleNeedsMfa([{ role: "learner", scope: {} }])).toBe(false);
  expect(roleNeedsMfa([{ role: "mentor", scope: {} }])).toBe(true);
  expect(roleNeedsMfa([])).toBe(false);
  expect(twoFactorState(learner())).toBe("optional");
  expect(twoFactorState(learner({ two_factor_enabled: true }))).toBe("on");
  expect(twoFactorState(learner({ roles: [{ role: "mentor", scope: {} }] }))).toBe("required");
  expect(
    twoFactorState(learner({ roles: [{ role: "admin", scope: {} }], two_factor_enabled: true })),
  ).toBe("on-required");
});
