import { expect, test } from "vitest";
import {
  daySeed,
  kobiAllowed,
  kobiAlt,
  kobiForNotification,
  kobiLine,
  kobiPoseFor,
  kobiSurfaceForPath,
  kobiPoseLabels,
  type KobiPose,
} from "./kobi";

test("every event maps to one of the seven v1 poses", () => {
  expect(kobiPoseFor("welcome")).toBe("hello");
  expect(kobiPoseFor("empty")).toBe("hello");
  expect(kobiPoseFor("hint")).toBe("hint");
  expect(kobiPoseFor("passed")).toBe("well-done");
  expect(kobiPoseFor("celebrate")).toBe("well-done");
  expect(kobiPoseFor("completed")).toBe("nest-complete");
  expect(kobiPoseFor("failed")).toBe("concerned");
  expect(kobiPoseFor("at-risk")).toBe("concerned");
  expect(kobiPoseFor("offline")).toBe("resting");
  expect(kobiPoseFor("focus")).toBe("focused");

  const poses: KobiPose[] = [
    "hello",
    "hint",
    "well-done",
    "nest-complete",
    "concerned",
    "resting",
    "focused",
  ];
  expect(Object.keys(kobiPoseLabels).sort()).toEqual([...poses].sort());
});

test("scripted lines are deterministic and stay inside the event set", () => {
  expect(kobiLine("welcome", 0)).toBe("One strand at a time.");
  expect(kobiLine("welcome", 1)).toBe("Welcome back. Pick up where you left off.");
  expect(kobiLine("welcome", 2)).toBe("Let's build.");
  expect(kobiLine("welcome", 3)).toBe(kobiLine("welcome", 0));
  expect(kobiLine("welcome", -1)).toBe(kobiLine("welcome", 1));
  expect(kobiLine("passed", 0)).toContain("Chale");
});

test("Kobi is allowed on learning surfaces only", () => {
  expect(kobiAllowed("learning")).toBe(true);
  expect(kobiAllowed("exam")).toBe(false);
  expect(kobiAllowed("admin")).toBe(false);
  expect(kobiAllowed("payment")).toBe(false);
});

test("routes resolve to the surface rule Kobi needs", () => {
  expect(kobiSurfaceForPath("/dashboard")).toBe("learning");
  expect(kobiSurfaceForPath("/labs/demo-terminal")).toBe("learning");
  expect(kobiSurfaceForPath("/exams")).toBe("learning");
  expect(kobiSurfaceForPath("/exams/attempt-1")).toBe("exam");
  expect(kobiSurfaceForPath("/admin/users")).toBe("admin");
  expect(kobiSurfaceForPath("/access")).toBe("payment");
  expect(kobiSurfaceForPath("/pricing")).toBe("payment");
  expect(kobiSurfaceForPath("/checkout/complete")).toBe("payment");
});

test("the day seed is stable inside a day and changes across days", () => {
  const morning = new Date(2026, 2, 4, 8, 0);
  const evening = new Date(2026, 2, 4, 22, 30);
  expect(daySeed(morning)).toBe(daySeed(evening));
  expect(daySeed(morning)).not.toBe(daySeed(new Date(2026, 2, 5, 8, 0)));
  expect(String(daySeed(morning))).toContain("2026");
});

test("notification avatars follow the event and skip money moments", () => {
  expect(kobiForNotification("exam_reminder")).toBe("focused");
  expect(kobiForNotification("certificate_issued")).toBe("nest-complete");
  expect(kobiForNotification("project_reviewed")).toBe("concerned");
  expect(kobiForNotification("access_at_risk")).toBe("concerned");
  expect(kobiForNotification("streak_broken")).toBe("concerned");
  expect(kobiForNotification("weekly_digest")).toBe("hello");
  expect(kobiForNotification("payment_succeeded")).toBeNull();
  expect(kobiForNotification("payment_failed")).toBeNull();
});

test("alt text names the pose and repeats the line", () => {
  expect(kobiAlt("passed", "All green.")).toBe(
    "Kobi celebrating with both wings up: All green.",
  );
  expect(kobiAlt("focus", "Read twice.")).toContain("reading glasses");
});
