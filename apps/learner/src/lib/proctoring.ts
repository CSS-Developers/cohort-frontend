import type { IdentityCheck } from "./api";

/* Learner-side proctoring rules from spec 4.5. The backend stores the events and
   decides when a result is held; these helpers only describe what the learner is
   about to send so the UI can be honest before and during the attempt. */

export type ProctorEventType =
  | "snapshot"
  | "tab_switch"
  | "fullscreen_exit"
  | "copy_paste"
  | "right_click";

export const FLAG_TYPES: ProctorEventType[] = [
  "tab_switch",
  "fullscreen_exit",
  "copy_paste",
  "right_click",
];

/** More than this many flags holds the attempt for an admin (backend 4.5 #5). */
export const FLAG_REVIEW_THRESHOLD = 3;
export const SNAPSHOT_INTERVAL_MS = 60_000;
export const SNAPSHOT_MIN_INTERVAL_MS = 15_000;

export type FlagTone = "is-clear" | "is-watch" | "is-review";

export type FlagStatus = {
  count: number;
  threshold: number;
  remaining: number;
  percent: number;
  review: boolean;
  tone: FlagTone;
  label: string;
  detail: string;
};

export function flagStatus(count: number): FlagStatus {
  const safe = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  // Four completed flags trip the review queue, so three is still "one away".
  const reviewAt = FLAG_REVIEW_THRESHOLD + 1;
  const remaining = Math.max(0, reviewAt - safe);
  const review = safe >= reviewAt;
  const label =
    safe === 0 ? "No flags" : `${safe} flag${safe === 1 ? "" : "s"}`;
  const detail =
    safe === 0
      ? "Stay in full screen. Tab switches, copy, paste and right-click are logged."
      : review
        ? "This attempt will be held for an admin before the result is released."
        : `${remaining} more flag${remaining === 1 ? "" : "s"} and the attempt goes to admin review.`;

  return {
    count: safe,
    threshold: FLAG_REVIEW_THRESHOLD,
    remaining,
    percent: Math.min(100, Math.round((safe / reviewAt) * 100)),
    review,
    tone: review ? "is-review" : safe > 0 ? "is-watch" : "is-clear",
    label,
    detail,
  };
}

export function eventCopy(type: ProctorEventType): { label: string; detail: string } {
  switch (type) {
    case "snapshot":
      return {
        label: "Webcam snapshot",
        detail: "A still frame is stored for the reviewer and kept for 30 days.",
      };
    case "tab_switch":
      return {
        label: "Left the exam tab",
        detail: "Switching tabs or minimising the window is logged.",
      };
    case "fullscreen_exit":
      return {
        label: "Left full screen",
        detail: "Full screen is required for the whole attempt.",
      };
    case "copy_paste":
      return {
        label: "Copy or paste",
        detail: "Copying or pasting inside the exam is logged.",
      };
    case "right_click":
      return {
        label: "Right-click",
        detail: "The context menu is blocked and the attempt is logged.",
      };
  }
}

export type IdentityState = "missing" | "pending" | "approved" | "rejected" | "unavailable";

export type IdentityStatus = {
  state: IdentityState;
  label: string;
  detail: string;
  reason: string;
  tone: "is-clear" | "is-watch" | "is-review" | "is-muted";
  /** Only a verified check lets a certification attempt start. */
  canStart: boolean;
  /** Whether uploading another check makes sense right now. */
  canSubmit: boolean;
};

const IDENTITY_EMPTY = {
  state: "missing" as const,
  label: "No ID check yet",
  detail: "Proctored exams need a photo of your ID and a selfie before the timer starts.",
  reason: "",
  tone: "is-watch" as const,
  canStart: false,
  canSubmit: true,
};

export function identityStatus(
  check: IdentityCheck | null | undefined,
  options: { unavailable?: boolean } = {},
): IdentityStatus {
  if (options.unavailable) {
    return {
      state: "unavailable",
      label: "Identity service unavailable",
      detail:
        "The identity service did not answer. Practice mocks still work; a certification needs a verified check.",
      reason: "",
      tone: "is-muted",
      canStart: false,
      canSubmit: false,
    };
  }
  if (!check) return IDENTITY_EMPTY;
  const reason = check.reason?.trim() ?? "";

  if (check.status === "approved") {
    return {
      state: "approved",
      label: "Identity verified",
      detail: "An admin approved your ID check. The certification attempt can start.",
      reason,
      tone: "is-clear",
      canStart: true,
      canSubmit: false,
    };
  }
  if (check.status === "rejected") {
    return {
      state: "rejected",
      label: "ID check rejected",
      detail:
        reason ||
        "Upload a clearer photo of your ID and a new selfie. The exam stays locked until a reviewer approves it.",
      reason,
      tone: "is-review",
      canStart: false,
      canSubmit: true,
    };
  }
  return {
    state: "pending",
    label: "Waiting for approval",
    detail:
      reason ||
      "Your check is in the queue. An admin approves it before a certification attempt can start.",
    reason,
    tone: "is-watch",
    canStart: false,
    canSubmit: false,
  };
}

export type CameraState = "idle" | "granted" | "denied" | "unsupported";

export type PreflightStep = {
  key: "identity" | "fullscreen" | "camera" | "rules";
  label: string;
  state: "met" | "required" | "blocked" | "note";
  detail: string;
};

export type Preflight = {
  steps: PreflightStep[];
  ready: boolean;
  blockers: string[];
};

export function proctoringPreflight(input: {
  identity: IdentityStatus;
  fullscreen: boolean;
  camera: CameraState;
  rulesAccepted: boolean;
  proctored?: boolean;
}): Preflight {
  const proctored = input.proctored ?? true;
  const steps: PreflightStep[] = [];

  if (proctored) {
    steps.push({
      key: "identity",
      label: "ID check",
      state: input.identity.canStart ? "met" : "blocked",
      detail: input.identity.detail,
    });
    steps.push({
      key: "fullscreen",
      label: "Full screen",
      state: input.fullscreen ? "met" : "required",
      detail: input.fullscreen
        ? "The browser is in full screen. Leaving it is logged and counts as a flag."
        : "Proctored attempts run in full screen. Enter it before the timer starts.",
    });
    steps.push({
      key: "camera",
      label: "Camera",
      state:
        input.camera === "granted"
          ? "met"
          : input.camera === "denied"
            ? "blocked"
            : input.camera === "unsupported"
              ? "note"
              : "required",
      detail:
        input.camera === "granted"
          ? `Allowed. A snapshot is taken every ${SNAPSHOT_INTERVAL_MS / 1000} seconds.`
          : input.camera === "denied"
            ? "The browser blocked the camera. Allow camera access in the address bar, then try again."
            : input.camera === "unsupported"
              ? "This browser cannot share a camera. The session will still be flagged for a reviewer."
              : "A snapshot is taken every 60 seconds and kept for 30 days for review.",
    });
  }

  steps.push({
    key: "rules",
    label: "Exam rules",
    state: input.rulesAccepted ? "met" : "required",
    detail: input.rulesAccepted
      ? "You confirmed the rules and that the timer cannot be paused."
      : "Read the rules and confirm them before the timer starts.",
  });

  const blockers = steps
    .filter(step => step.state === "blocked" || step.state === "required")
    .map(step => step.label);
  return { steps, ready: blockers.length === 0, blockers };
}

/** Next snapshot instant, or null when one is already due. */
export function nextSnapshotAt(lastAt: number | null, now: number = Date.now()): number | null {
  if (lastAt === null) return now;
  return Math.max(now, lastAt + SNAPSHOT_INTERVAL_MS);
}

/** How many seconds until the next snapshot, for the on-screen countdown. */
export function snapshotCountdown(lastAt: number | null, now: number = Date.now()): number {
  if (lastAt === null) return 0;
  return Math.max(0, Math.ceil((lastAt + SNAPSHOT_INTERVAL_MS - now) / 1000));
}
