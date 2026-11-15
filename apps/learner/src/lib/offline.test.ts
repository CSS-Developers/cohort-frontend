import { expect, test } from "vitest";
import { ApiError } from "./api";
import {
  enqueue,
  flushQueue,
  isNetworkError,
  labEstimate,
  queuedCount,
  videoEstimate,
} from "./offline";

test("only an unreachable API counts as a network failure", () => {
  expect(isNetworkError(new ApiError("offline", 0, "NETWORK_ERROR"))).toBe(true);
  expect(isNetworkError(new ApiError("server error", 500))).toBe(false);
  expect(isNetworkError(new ApiError("unauthorised", 401))).toBe(false);
});

test("queued work is a no-op outside the browser", async () => {
  expect(queuedCount()).toBe(0);
  enqueue({ label: "Complete lesson", path: "/units/1/complete", method: "POST", body: "{}" });
  expect(queuedCount()).toBe(0);
  expect(await flushQueue()).toEqual({ sent: 0, failed: 0 });
});

test("video estimates are rounded and never below four megabytes", () => {
  const estimate = videoEstimate(2);
  expect(estimate.mb).toBe(4);
  expect(estimate.label).toMatch(/^≈ \d+ MB$/);
  expect(estimate.note).toContain("360p");
  expect(videoEstimate(20).mb).toBeGreaterThan(videoEstimate(8).mb);
});

test("lab estimates differ by environment and read as megabytes", () => {
  expect(labEstimate("sql").mb).toBeLessThan(labEstimate("linux").mb);
  expect(labEstimate("sql").label).toContain("MB");
  expect(labEstimate("sql").note).toContain("30-minute");
});
