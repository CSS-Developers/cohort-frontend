import type {
  NotificationChannel,
  NotificationChannelFlags,
  NotificationItem,
  NotificationPreferences,
} from "./api";

export type Priority = "critical" | "high" | "normal" | "low";

export type NotificationTypeMeta = {
  key: string;
  label: string;
  family: string;
  priority: Priority;
  essential: boolean;
  defaults: NotificationChannel[];
  detail: string;
};

export const priorityMeta: Record<Priority, { label: string; tone: string; note: string }> = {
  critical: {
    label: "Critical",
    tone: "is-critical",
    note: "Cannot be turned off. Bypasses quiet hours and the daily cap.",
  },
  high: {
    label: "High",
    tone: "is-high",
    note: "Sent immediately outside quiet hours; exam-day messages ignore quiet hours.",
  },
  normal: {
    label: "Normal",
    tone: "is-normal",
    note: "Batched when possible and never more than two non-essential messages a day.",
  },
  low: {
    label: "Low",
    tone: "is-low",
    note: "Digest and nudge material. First to be held by quiet hours and the daily cap.",
  },
};

export const notificationTypes: NotificationTypeMeta[] = [
  {
    key: "access_at_risk",
    label: "Access at risk",
    family: "Access",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email", "whatsapp"],
    detail: "Five idle days. A warning before anything is locked.",
  },
  {
    key: "access_paused",
    label: "Access paused",
    family: "Access",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email"],
    detail: "A pause token was used, with the date it ends.",
  },
  {
    key: "access_lapsed",
    label: "Access lapsed",
    family: "Access",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email", "sms"],
    detail: "Access is read-only and the comeback route is available.",
  },
  {
    key: "access_comeback",
    label: "Comeback started",
    family: "Access",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email"],
    detail: "The seven-day challenge has started and when it ends.",
  },
  {
    key: "payment_succeeded",
    label: "Payment receipt",
    family: "Payments",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email"],
    detail: "Receipt with reference, amount and channel. Cannot be turned off.",
  },
  {
    key: "payment_failed",
    label: "Payment failed",
    family: "Payments",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email", "sms"],
    detail: "The provider rejected the payment and access is unchanged.",
  },
  {
    key: "exam_reminder",
    label: "Exam window",
    family: "Exams",
    priority: "high",
    essential: false,
    defaults: ["in_app", "email", "whatsapp"],
    detail: "Your booked window opens, with the readiness snapshot.",
  },
  {
    key: "exam_day",
    label: "Exam day",
    family: "Exams",
    priority: "critical",
    essential: true,
    defaults: ["in_app", "email", "sms"],
    detail: "The one message that ignores quiet hours.",
  },
  {
    key: "project_reviewed",
    label: "Project reviewed",
    family: "Projects",
    priority: "normal",
    essential: false,
    defaults: ["in_app", "email"],
    detail: "A mentor approved, requested changes or commented.",
  },
  {
    key: "mentor_feedback",
    label: "Mentor feedback",
    family: "Projects",
    priority: "normal",
    essential: false,
    defaults: ["in_app", "email"],
    detail: "Written feedback attached to a submission.",
  },
  {
    key: "certificate_issued",
    label: "Certificate issued",
    family: "Credentials",
    priority: "normal",
    essential: false,
    defaults: ["in_app", "email"],
    detail: "Public ID, verification link and sharing actions.",
  },
  {
    key: "streak_milestone",
    label: "Streak milestone",
    family: "Motivation",
    priority: "low",
    essential: false,
    defaults: ["in_app", "push"],
    detail: "A consistency milestone worth naming.",
  },
  {
    key: "streak_broken",
    label: "Streak paused",
    family: "Motivation",
    priority: "low",
    essential: false,
    defaults: ["in_app", "push"],
    detail: "A gentle nudge, never a scolding.",
  },
  {
    key: "weekly_digest",
    label: "Weekly summary",
    family: "Motivation",
    priority: "low",
    essential: false,
    defaults: ["email"],
    detail: "What you covered and what is next, once a week.",
  },
  {
    key: "welcome",
    label: "Welcome",
    family: "Account",
    priority: "normal",
    essential: false,
    defaults: ["in_app", "email"],
    detail: "The first step after enrollment.",
  },
];

export const notificationTypeMap: Record<string, NotificationTypeMeta> = Object.fromEntries(
  notificationTypes.map(type => [type.key, type]),
);

export const channelMeta: Record<
  NotificationChannel,
  { label: string; glyph: string; detail: string }
> = {
  in_app: { label: "In-app", glyph: "◉", detail: "The bell and this page. Always on." },
  email: { label: "Email", glyph: "✉", detail: "Receipts, reviews and warnings." },
  whatsapp: { label: "WhatsApp", glyph: "✆", detail: "Time-sensitive nudges, held in quiet hours." },
  sms: { label: "SMS", glyph: "▤", detail: "Fallback when other channels fail." },
  push: { label: "Web push", glyph: "⌁", detail: "This browser only, opt-in per device." },
};

export const channelOrder: NotificationChannel[] = ["in_app", "email", "whatsapp", "sms", "push"];

export function channelLabel(channel: NotificationChannel | string): string {
  return channelMeta[channel as NotificationChannel]?.label ?? channel;
}

export const defaultPreferences: NotificationPreferences = {
  channels: { in_app: true, email: true, whatsapp: false, sms: false, push: true },
  quiet_start: "21:00",
  quiet_end: "07:00",
};

export function channelEnabled(
  preferences: NotificationPreferences,
  channel: NotificationChannel,
): boolean {
  if (channel === "in_app") return true;
  const flags = preferences.channels ?? {};
  return flags[channel] ?? defaultPreferences.channels[channel] ?? false;
}

export function flagCount(channels: NotificationChannelFlags | undefined): number {
  if (!channels) return 0;
  return channelOrder.filter(channel => channel === "in_app" || channels[channel]).length;
}

function minutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value || "");
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function quietWindow(preferences: NotificationPreferences): string {
  return `${preferences.quiet_start.slice(0, 5)} – ${preferences.quiet_end.slice(0, 5)}`;
}

export function isQuietNow(preferences: NotificationPreferences, now = new Date()): boolean {
  const start = minutes(preferences.quiet_start);
  const end = minutes(preferences.quiet_end);
  if (start === null || end === null) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start === end) return false;
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}

export function quietEndsIn(preferences: NotificationPreferences, now = new Date()): string {
  const end = minutes(preferences.quiet_end);
  if (end === null) return "";
  const current = now.getHours() * 60 + now.getMinutes();
  const remaining = end > current ? end - current : 24 * 60 - current + end;
  const hours = Math.floor(remaining / 60);
  const mins = remaining % 60;
  if (hours === 0) return `${mins} min`;
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

export const statusMeta: Record<string, { label: string; tone: string }> = {
  queued: { label: "Queued", tone: "is-queued" },
  sent: { label: "Sent", tone: "is-sent" },
  delivered: { label: "Delivered", tone: "is-delivered" },
  failed: { label: "Failed", tone: "is-failed" },
  suppressed: { label: "Held", tone: "is-suppressed" },
};

export function statusLabel(status: string): { label: string; tone: string } {
  return statusMeta[status] ?? { label: status || "Unknown", tone: "is-sent" };
}

const fallbackCopy = { title: "Update from Cohort", body: "Open your dashboard for the latest." };

export function describeNotification(item: NotificationItem): { title: string; body: string } {
  const payload = item.payload ?? {};
  const meta = notificationTypeMap[item.type];
  const title = typeof payload.title === "string" && payload.title.trim() ? payload.title : meta?.label;
  const body = typeof payload.body === "string" && payload.body.trim() ? payload.body : meta?.detail ?? "";
  return { title: title || fallbackCopy.title, body: body || fallbackCopy.body };
}

export function isUnread(item: NotificationItem): boolean {
  if (item.read_at) return false;
  if (typeof item.unread === "boolean") return item.unread;
  return item.status === "sent" || item.status === "delivered";
}

export function relativeTime(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.round((now - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function dayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const today = new Date();
  const midnight = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((midnight(today) - midnight(date)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return date.toLocaleDateString(undefined, { weekday: "long" });
  return date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

export function groupByDay(items: NotificationItem[]): Array<{ day: string; items: NotificationItem[] }> {
  const groups: Array<{ day: string; items: NotificationItem[] }> = [];
  for (const item of items) {
    const day = dayKey(item.created_at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

export const dailyCap = 2;

export function sentToday(items: NotificationItem[], now = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return items.filter(item => {
    const at = new Date(item.created_at).getTime();
    if (Number.isNaN(at) || at < start) return false;
    const type = notificationTypeMap[item.type];
    if (type?.priority === "critical" || type?.priority === "high") return false;
    return item.status === "sent" || item.status === "delivered";
  }).length;
}

/* --------------------------------------------------------------- demo data */

const minutesAgo = (value: number) => new Date(Date.now() - value * 60_000).toISOString();
const hoursAgo = (value: number) => new Date(Date.now() - value * 3_600_000).toISOString();
const daysAgo = (value: number) => new Date(Date.now() - value * 86_400_000).toISOString();

export const demoNotifications: NotificationItem[] = [
  {
    id: "n-1",
    type: "exam_reminder",
    channel: "email",
    template: "exam_window_open",
    status: "delivered",
    sent_at: minutesAgo(42),
    read_at: null,
    created_at: minutesAgo(42),
    payload: {
      title: "Your exam window opens on 22 Nov",
      body: "Readiness is at 78%. Book the window from the exams page when you are ready.",
    },
  },
  {
    id: "n-2",
    type: "project_reviewed",
    channel: "in_app",
    template: "project_changes_requested",
    status: "sent",
    sent_at: hoursAgo(5),
    read_at: null,
    created_at: hoursAgo(5),
    payload: {
      title: "Changes requested on Query planner playground",
      body: "Add the missing index and re-submit. The reviewer left two notes on the rubric.",
    },
  },
  {
    id: "n-3",
    type: "access_at_risk",
    channel: "whatsapp",
    template: "access_at_risk",
    status: "delivered",
    sent_at: hoursAgo(20),
    read_at: new Date(hoursAgo(19)).toISOString(),
    created_at: hoursAgo(20),
    payload: {
      title: "Four idle days",
      body: "One focused session today puts the idle clock back to zero. Your access is still full.",
    },
  },
  {
    id: "n-4",
    type: "certificate_issued",
    channel: "in_app",
    template: "certificate_issued",
    status: "sent",
    sent_at: daysAgo(1),
    read_at: new Date(daysAgo(1)).toISOString(),
    created_at: daysAgo(1),
    payload: {
      title: "Level 1 certificate issued",
      body: "Public ID CHT-SEC-2027-04821. Add it to LinkedIn in one click.",
    },
  },
  {
    id: "n-5",
    type: "streak_broken",
    channel: "push",
    template: "streak_paused",
    status: "suppressed",
    sent_at: null,
    read_at: null,
    created_at: daysAgo(2),
    payload: {
      title: "Held until 07:00",
      body: "A quiet-hours message waited rather than waking you. It will arrive with the digest.",
    },
  },
  {
    id: "n-6",
    type: "payment_succeeded",
    channel: "email",
    template: "payment_receipt",
    status: "delivered",
    sent_at: daysAgo(3),
    read_at: new Date(daysAgo(3)).toISOString(),
    created_at: daysAgo(3),
    payload: {
      title: "Receipt · GH₵ 120.00",
      body: "Reference CHT-PAY-9F2K1, mobile money. Your access is paid until 18 Dec.",
    },
  },
  {
    id: "n-7",
    type: "weekly_digest",
    channel: "email",
    template: "weekly_digest",
    status: "failed",
    sent_at: null,
    read_at: null,
    created_at: daysAgo(4),
    payload: {
      title: "Weekly summary could not be delivered",
      body: "The mail provider rejected the address. Support can see the failure and retry it.",
    },
  },
];

export const demoPreferences: NotificationPreferences = {
  channels: { in_app: true, email: true, whatsapp: true, sms: false, push: true },
  quiet_start: "21:00",
  quiet_end: "07:00",
};
