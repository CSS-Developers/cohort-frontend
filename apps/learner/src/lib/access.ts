import type { AccessStateName, AccessSummary, Payment, Plan } from "./api";

export type StateMeta = {
  label: string;
  chip: string;
  title: string;
  body: string;
  tone: "is-active" | "is-risk" | "is-paused" | "is-lapsed" | "is-comeback" | "is-paid";
};

export const stateMeta: Record<AccessStateName, StateMeta> = {
  active: {
    label: "Access // Active",
    chip: "ACTIVE",
    title: "You are clear to keep building.",
    body: "Full access. Five days without qualifying activity moves you to at risk, with warnings before anything is locked.",
    tone: "is-active",
  },
  at_risk: {
    label: "Access // At risk",
    chip: "AT RISK",
    title: "Your access needs attention.",
    body: "You still have full access, but the idle clock is running. One qualifying session puts you back on track.",
    tone: "is-risk",
  },
  paused: {
    label: "Access // Paused",
    chip: "PAUSED",
    title: "Your learning is on pause.",
    body: "Read-only until you resume. Progress, submissions and certificates are kept exactly as they are.",
    tone: "is-paused",
  },
  lapsed: {
    label: "Access // Lapsed",
    chip: "LAPSED",
    title: "Your comeback route is ready.",
    body: "Read-only, progress kept. Pay to restore full access, or take the free seven-day comeback challenge.",
    tone: "is-lapsed",
  },
  comeback: {
    label: "Access // Comeback challenge",
    chip: "COMEBACK",
    title: "Seven days to get back on track.",
    body: "Full access while the challenge runs. Finish the required week's units in seven days and you return to active, free.",
    tone: "is-comeback",
  },
  paid: {
    label: "Access // Active, paid",
    chip: "PAID",
    title: "Your access is paid.",
    body: "Full access until the paid period ends. When it ends without renewal, access lapses without the 14-day idle rule.",
    tone: "is-paid",
  },
};

export function stateMetaFor(state: AccessStateName | string): StateMeta {
  return stateMeta[state as AccessStateName] ?? stateMeta.active;
}

export const IDLE_LAPSE_DAYS = 14;

export const idleWarnings = [
  { day: 5, label: "Day 5 · at risk", detail: "A warning banner appears and full access continues." },
  { day: 9, label: "Day 9 · warning", detail: "A second heads-up is sent by email and in the app." },
  { day: 12, label: "Day 12 · final warning", detail: "Last notice before access becomes read-only on day 14." },
];

export function warningsSent(idleDays: number): number {
  return idleWarnings.filter(warning => idleDays >= warning.day).length;
}

export const accessPlaybook: Array<{ state: string; access: string; enter: string; leave: string }> = [
  {
    state: "Active",
    access: "Full",
    enter: "Enrolling, or any qualifying activity",
    leave: "5 idle days → at risk; a pause token → paused",
  },
  {
    state: "At risk",
    access: "Full, warning banner",
    enter: "5 idle days",
    leave: "Activity → active; pause → paused; day 14 → lapsed",
  },
  {
    state: "Paused",
    access: "Read-only",
    enter: "Using a pause token",
    leave: "Resume, or 14 days pass → active with the clock reset",
  },
  {
    state: "Lapsed",
    access: "Read-only, progress kept",
    enter: "14 idle days, or a paid period ending",
    leave: "Pays → paid; comeback challenge → comeback; admin move",
  },
  {
    state: "Comeback",
    access: "Full, for 7 days",
    enter: "Started from lapsed, once per level",
    leave: "Finish the required units → active free; fail → lapsed",
  },
  {
    state: "Active, paid",
    access: "Full",
    enter: "Successful payment",
    leave: "Subscription ends without renewal → lapsed",
  },
];

export const qualifyingActivity = [
  "Completing a lesson",
  "Passing or submitting a practice task",
  "Submitting a quiz, lab or project",
  "Sitting a mock exam",
  "Attending a tracked live session",
];

export const notQualifying = ["Logging in", "Opening a page", "Watching a video"];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatDay(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatPesewas(amountPesewas: number, currency = "GHS"): string {
  const symbol = currency === "GHS" ? "GH₵" : currency;
  return `${symbol} ${(amountPesewas / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function planInterval(days: number): string {
  if (days >= 360) return "per year";
  if (days >= 80) return `per ${Math.round(days / 30)} months`;
  if (days >= 25) return "per month";
  return `every ${days} days`;
}

export function channelLabel(channel: string): string {
  if (channel === "mobile_money") return "Mobile money";
  if (channel === "card") return "Card";
  return channel || "—";
}

export function paymentStatusTone(status: string): string {
  if (status === "succeeded") return "is-approved";
  if (status === "failed") return "is-changes";
  if (status === "refunded") return "is-review";
  return "is-review";
}

export function daysFromNow(value: string | null | undefined): number | null {
  if (!value) return null;
  const target = new Date(value).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / 86_400_000);
}

/* --------------------------------------------------------------- demo data */

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const daysAhead = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

export const demoAccess: AccessSummary = {
  enrollment_id: "demo-enrollment",
  state: "at_risk",
  is_read_only: false,
  idle_days: 4,
  days_until_lapse: 10,
  banner: "at_risk",
  pause_tokens_remaining: 2,
  pause_ends_at: null,
  comeback_available: false,
  comeback_ends_at: null,
  comeback_required_unit_ids: [],
  paid_until: null,
};

export const demoPlans: Plan[] = [
  {
    code: "focused-monthly",
    name: "Focused · monthly",
    amount_pesewas: 12_000,
    currency: "GHS",
    interval_days: 30,
  },
  {
    code: "level-upfront",
    name: "One level, paid upfront",
    amount_pesewas: 30_000,
    currency: "GHS",
    interval_days: 90,
  },
  {
    code: "exam-voucher",
    name: "Official exam voucher",
    amount_pesewas: 45_000,
    currency: "GHS",
    interval_days: 365,
  },
];

export const demoPayments: Payment[] = [
  {
    id: "pay-3",
    reference: "CHT-PAY-9F2K1",
    amount_pesewas: 12_000,
    currency: "GHS",
    status: "succeeded",
    channel: "mobile_money",
    created_at: daysAgo(33),
  },
  {
    id: "pay-2",
    reference: "CHT-PAY-8D1J7",
    amount_pesewas: 12_000,
    currency: "GHS",
    status: "succeeded",
    channel: "mobile_money",
    created_at: daysAgo(63),
  },
  {
    id: "pay-1",
    reference: "CHT-PAY-7C0H4",
    amount_pesewas: 12_000,
    currency: "GHS",
    status: "failed",
    channel: "card",
    created_at: daysAgo(64),
  },
];

export type AccessEventView = {
  id: string;
  at: string;
  from: string;
  to: string;
  reason: string;
};

export const demoAccessEvents: AccessEventView[] = [
  {
    id: "ev-3",
    at: daysAgo(4),
    from: "active",
    to: "at_risk",
    reason: "Five idle days. Three warnings began.",
  },
  {
    id: "ev-2",
    at: daysAgo(11),
    from: "paused",
    to: "active",
    reason: "Resumed early. Idle clock reset to zero.",
  },
  {
    id: "ev-1",
    at: daysAgo(18),
    from: "active",
    to: "paused",
    reason: "Pause token used for 7 days.",
  },
];

export function demoState(state: AccessStateName): AccessSummary {
  const base: AccessSummary = { ...demoAccess, state };
  if (state === "active") {
    return { ...base, idle_days: 1, days_until_lapse: 13, pause_tokens_remaining: 2 };
  }
  if (state === "paused") {
    return { ...base, is_read_only: true, idle_days: 0, days_until_lapse: null, pause_ends_at: daysAhead(6), pause_tokens_remaining: 1 };
  }
  if (state === "lapsed") {
    return {
      ...base,
      is_read_only: true,
      idle_days: 0,
      days_until_lapse: null,
      pause_tokens_remaining: 0,
      comeback_available: true,
    };
  }
  if (state === "comeback") {
    return {
      ...base,
      idle_days: 0,
      days_until_lapse: null,
      comeback_available: false,
      comeback_ends_at: daysAhead(4),
    };
  }
  if (state === "paid") {
    return { ...base, idle_days: 0, days_until_lapse: null, paid_until: daysAhead(26) };
  }
  return base;
}
