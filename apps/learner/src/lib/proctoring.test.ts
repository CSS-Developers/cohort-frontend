import { expect, test } from "vitest";
import type { IdentityCheck } from "./api";
import {
  FLAG_REVIEW_THRESHOLD,
  eventCopy,
  flagStatus,
  identityStatus,
  nextSnapshotAt,
  proctoringPreflight,
  snapshotCountdown,
  SNAPSHOT_INTERVAL_MS,
} from "./proctoring";

const check = (overrides: Partial<IdentityCheck> = {}): IdentityCheck => ({
  id: "check-1",
  status: "approved",
  reason: "",
  created_at: "2026-03-01T09:00:00Z",
  reviewed_at: "2026-03-02T09:00:00Z",
  ...overrides,
});

test("three flags are still inside the line; four send the attempt to review", () => {
  expect(FLAG_REVIEW_THRESHOLD).toBe(3);

  const clear = flagStatus(0);
  expect(clear.tone).toBe("is-clear");
  expect(clear.label).toBe("No flags");
  expect(clear.remaining).toBe(4);
  expect(clear.review).toBe(false);

  const two = flagStatus(2);
  expect(two.tone).toBe("is-watch");
  expect(two.remaining).toBe(2);
  expect(two.detail).toContain("2 more flags");

  const three = flagStatus(3);
  expect(three.review).toBe(false);
  expect(three.remaining).toBe(1);
  expect(three.detail).toContain("1 more flag");

  const four = flagStatus(4);
  expect(four.review).toBe(true);
  expect(four.tone).toBe("is-review");
  expect(four.remaining).toBe(0);
  expect(four.detail).toContain("held for an admin");

  expect(flagStatus(-2).count).toBe(0);
  expect(flagStatus(Number.NaN).count).toBe(0);
  expect(flagStatus(9).percent).toBe(100);
});

test("every proctor event has plain-language copy", () => {
  for (const type of ["snapshot", "tab_switch", "fullscreen_exit", "copy_paste", "right_click"] as const) {
    const copy = eventCopy(type);
    expect(copy.label.length).toBeGreaterThan(3);
    expect(copy.detail.length).toBeGreaterThan(10);
  }
  expect(eventCopy("fullscreen_exit").label).toBe("Left full screen");
  expect(eventCopy("snapshot").detail).toContain("30 days");
});

test("identity states gate a certification attempt", () => {
  expect(identityStatus(null).state).toBe("missing");
  expect(identityStatus(null).canStart).toBe(false);
  expect(identityStatus(null).canSubmit).toBe(true);

  const pending = identityStatus(check({ status: "pending", reviewed_at: null }));
  expect(pending.state).toBe("pending");
  expect(pending.canStart).toBe(false);
  expect(pending.canSubmit).toBe(false);

  const approved = identityStatus(check());
  expect(approved.state).toBe("approved");
  expect(approved.canStart).toBe(true);
  expect(approved.canSubmit).toBe(false);
  expect(approved.tone).toBe("is-clear");

  const rejected = identityStatus(check({ status: "rejected", reason: "Selfie was too dark." }));
  expect(rejected.state).toBe("rejected");
  expect(rejected.canStart).toBe(false);
  expect(rejected.canSubmit).toBe(true);
  expect(rejected.detail).toBe("Selfie was too dark.");

  const fallback = identityStatus(check({ status: "rejected", reason: "" }));
  expect(fallback.detail).toContain("clearer photo");

  const unavailable = identityStatus(null, { unavailable: true });
  expect(unavailable.state).toBe("unavailable");
  expect(unavailable.canStart).toBe(false);
  expect(unavailable.canSubmit).toBe(false);
});

test("preflight blocks until identity, full screen and camera are real", () => {
  const identity = identityStatus(check());
  const ready = proctoringPreflight({
    identity,
    fullscreen: true,
    camera: "granted",
    rulesAccepted: true,
  });
  expect(ready.ready).toBe(true);
  expect(ready.blockers).toEqual([]);
  expect(ready.steps.map(step => step.key)).toEqual(["identity", "fullscreen", "camera", "rules"]);
  expect(ready.steps.every(step => step.state === "met")).toBe(true);

  const empty = proctoringPreflight({
    identity: identityStatus(null),
    fullscreen: false,
    camera: "idle",
    rulesAccepted: false,
  });
  expect(empty.ready).toBe(false);
  expect(empty.blockers).toEqual(["ID check", "Full screen", "Camera", "Exam rules"]);
  expect(empty.steps.find(step => step.key === "fullscreen")?.state).toBe("required");
  expect(empty.steps.find(step => step.key === "camera")?.state).toBe("required");

  const denied = proctoringPreflight({
    identity,
    fullscreen: true,
    camera: "denied",
    rulesAccepted: true,
  });
  expect(denied.blockers).toEqual(["Camera"]);
  expect(denied.steps.find(step => step.key === "camera")?.detail).toContain("Allow camera");

  const unsupported = proctoringPreflight({
    identity,
    fullscreen: true,
    camera: "unsupported",
    rulesAccepted: true,
  });
  expect(unsupported.ready).toBe(true);
  expect(unsupported.steps.find(step => step.key === "camera")?.state).toBe("note");

  const pending = proctoringPreflight({
    identity: identityStatus(check({ status: "pending" })),
    fullscreen: true,
    camera: "granted",
    rulesAccepted: true,
  });
  expect(pending.blockers).toEqual(["ID check"]);
});

test("mock exams skip the identity and camera steps", () => {
  const preflight = proctoringPreflight({
    identity: identityStatus(null),
    fullscreen: false,
    camera: "denied",
    rulesAccepted: true,
    proctored: false,
  });
  expect(preflight.steps.map(step => step.key)).toEqual(["rules"]);
  expect(preflight.ready).toBe(true);
});

test("snapshots land on a sixty-second cadence", () => {
  const start = Date.parse("2026-03-10T12:00:00Z");
  expect(nextSnapshotAt(null, start)).toBe(start);
  expect(nextSnapshotAt(start, start + 1_000)).toBe(start + SNAPSHOT_INTERVAL_MS);
  expect(nextSnapshotAt(start, start + SNAPSHOT_INTERVAL_MS + 5_000)).toBe(
    start + SNAPSHOT_INTERVAL_MS + 5_000,
  );

  expect(snapshotCountdown(start, start)).toBe(60);
  expect(snapshotCountdown(start, start + 30_000)).toBe(30);
  expect(snapshotCountdown(start, start + 61_000)).toBe(0);
  expect(snapshotCountdown(null, start)).toBe(0);
});
