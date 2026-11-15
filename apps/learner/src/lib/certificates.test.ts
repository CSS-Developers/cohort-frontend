import { expect, test } from "vitest";
import {
  certificateKindLabel,
  certificateKindRule,
  isSlugValid,
  issuedLabel,
  shortIssued,
  suggestSlug,
  verifyPath,
} from "./certificates";

test("dates are formatted in UTC and survive bad input", () => {
  expect(issuedLabel("2026-03-09T22:00:00Z")).toBe("9 March 2026");
  expect(shortIssued("2026-03-09T22:00:00Z")).toBe("09 Mar 2026");
  expect(issuedLabel("not a date")).toBe("");
  expect(issuedLabel(null)).toBe("");
});

test("kinds carry a label and the rule they were issued under", () => {
  expect(certificateKindLabel("level")).toBe("Level certificate");
  expect(certificateKindLabel("exam")).toBe("Platform exam");
  expect(certificateKindLabel("track")).toBe("Track certificate");
  expect(certificateKindLabel("other")).toBe("Certificate");
  expect(certificateKindRule("exam")).toContain("Proctored platform exam");
  expect(certificateKindRule("other")).toBe("");
});

test("verification paths escape the public id", () => {
  expect(verifyPath("abc123")).toBe("/verify/abc123");
  expect(verifyPath("a b/c")).toBe("/verify/a%20b%2Fc");
});

test("portfolio slugs are suggested and validated", () => {
  expect(suggestSlug("Ama Mensah")).toBe("ama-mensah");
  expect(suggestSlug("  Kofi   Osei  ")).toBe("kofi-osei");
  expect(suggestSlug("!!!")).toBe("portfolio");
  expect(isSlugValid("ama-mensah")).toBe(true);
  expect(isSlugValid("Ama-Mensah")).toBe(false);
  expect(isSlugValid("ama--mensah")).toBe(false);
  expect(isSlugValid("")).toBe(false);
  expect(isSlugValid("a".repeat(51))).toBe(false);
});
