export type KobiPose =
  | "hello"
  | "hint"
  | "well-done"
  | "nest-complete"
  | "concerned"
  | "resting"
  | "focused";

export type KobiEvent =
  | "welcome"
  | "empty"
  | "hint"
  | "passed"
  | "celebrate"
  | "completed"
  | "failed"
  | "at-risk"
  | "offline"
  | "focus";

export type KobiSurface = "learning" | "exam" | "admin" | "payment";

export const KOBI_QUIET_KEY = "cohort_kobi_quiet";

export const kobiPoseLabels: Record<KobiPose, string> = {
  hello: "Kobi waving hello",
  hint: "Kobi with a lightbulb",
  "well-done": "Kobi celebrating with both wings up",
  "nest-complete": "Kobi sitting on a finished nest",
  concerned: "Kobi looking concerned but kind",
  resting: "Kobi asleep",
  focused: "Kobi wearing reading glasses",
};

const poseFor: Record<KobiEvent, KobiPose> = {
  welcome: "hello",
  empty: "hello",
  hint: "hint",
  passed: "well-done",
  celebrate: "well-done",
  completed: "nest-complete",
  failed: "concerned",
  "at-risk": "concerned",
  offline: "resting",
  focus: "focused",
};

const linesFor: Record<KobiEvent, string[]> = {
  welcome: [
    "One strand at a time.",
    "Welcome back. Pick up where you left off.",
    "Let's build.",
  ],
  empty: [
    "Empty nest, ready to build.",
    "Nothing here yet. Good a place as any to start.",
  ],
  hint: [
    "Read the failing test name out loud. It usually names the next step.",
    "Small step first: what does the task expect to see?",
    "Check the input before you change the logic.",
  ],
  passed: ["Chale, nice one!", "All green. That was clean.", "Well done — the checker passed."],
  celebrate: ["Nest complete!", "That is a strong strand woven in.", "Look at that. Keep going."],
  completed: ["Nest complete!", "Level done. The nest holds.", "That track is woven."],
  failed: [
    "Close! Let's look at the first failing test.",
    "Not yet — that is where the learning happens.",
    "One more pass. Read the message, then try again.",
  ],
  "at-risk": [
    "Your streak needs one small session today.",
    "A short session still counts. Ten minutes is enough.",
  ],
  offline: [
    "No network. Your saved work is safe on this device.",
    "Offline for now. I will keep the nest warm.",
  ],
  focus: [
    "Read the question twice. Answer once.",
    "Steady pace. No hints from me in the exam room.",
  ],
};

export function kobiPoseFor(event: KobiEvent): KobiPose {
  return poseFor[event];
}

export function kobiLine(event: KobiEvent, seed = 0): string {
  const lines = linesFor[event];
  return lines[Math.abs(Math.trunc(seed)) % lines.length];
}

export function kobiAllowed(surface: KobiSurface): boolean {
  return surface === "learning";
}

export function kobiSurfaceForPath(pathname: string): KobiSurface {
  if (/^\/exams\/[^/]+/.test(pathname)) return "exam";
  if (pathname.startsWith("/admin")) return "admin";
  if (
    pathname.startsWith("/access") ||
    pathname.startsWith("/pricing") ||
    pathname.startsWith("/checkout")
  ) {
    return "payment";
  }
  return "learning";
}

export function daySeed(date: Date = new Date()): number {
  return date.getFullYear() * 10_000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function kobiAlt(event: KobiEvent, text: string): string {
  return `${kobiPoseLabels[kobiPoseFor(event)]}: ${text}`;
}

export function kobiForNotification(type: string): KobiPose | null {
  if (type.startsWith("payment")) return null;
  if (type === "exam_reminder") return "focused";
  if (type === "certificate_issued") return "nest-complete";
  if (type === "project_reviewed" || type === "access_at_risk" || type === "streak_broken") {
    return "concerned";
  }
  return "hello";
}
