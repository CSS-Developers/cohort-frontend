import type { ApiError } from "./api";

export type XpEntry = {
  id: string;
  amount: number;
  reason: string;
  source_type: string;
  source_id: string;
  at: string;
};

export type XpState = { total: number; weekly_total: number };

export type StreakState = {
  daily: number;
  weekly: number;
  frozen: boolean;
  repair_available: boolean;
};

export type BadgeFamily =
  | "domain"
  | "milestone"
  | "streak"
  | "readiness"
  | "community";

export type BadgeState = {
  id: string;
  slug: string;
  name: string;
  family: BadgeFamily;
  rule: string;
  earned_at: string | null;
  progress: { current: number; target: number } | null;
};

export type RankRow = {
  display_name: string;
  rank: number;
  xp: number;
  is_self: boolean;
};

export type LeaderboardState = {
  week_start: string;
  opted_in: boolean;
  own_rank: number | null;
  neighbours: RankRow[];
};

export type ChallengeTeam = { id: string; name: string; score: number; members: number };

export type ChallengeState = {
  id: string;
  name: string;
  instructions: string;
  starts_at: string;
  ends_at: string;
  teams: ChallengeTeam[];
  my_team: string | null;
};

export const xpRules: Array<{ action: string; amount: string; note: string }> = [
  { action: "Complete a lesson", amount: "10 XP", note: "Once per lesson" },
  { action: "Pass a practice task", amount: "20 XP", note: "Minus 5 per hint, minimum 5" },
  { action: "Pass a quiz", amount: "30 XP", note: "Plus 10 for a perfect score" },
  { action: "Complete a lab", amount: "40 XP", note: "Checker must pass" },
  { action: "Project approved", amount: "150 XP", note: "The biggest reward, on purpose" },
  { action: "Mock exam completed", amount: "50 XP", note: "Plus 50 for 85%+" },
  { action: "Earn a domain badge", amount: "25 XP", note: "75%+ mastery in a domain" },
];

const LEVELS = [0, 500, 1_200, 2_000, 3_000, 4_200, 5_600];

export function levelFromXp(total: number): {
  level: number;
  into: number;
  span: number;
  next: number | null;
} {
  let level = 1;
  for (let index = 0; index < LEVELS.length; index += 1) {
    if (total >= LEVELS[index]) level = index + 1;
  }
  const floor = LEVELS[level - 1] ?? 0;
  const ceiling = LEVELS[level] ?? null;
  return {
    level,
    into: Math.max(0, total - floor),
    span: ceiling === null ? 0 : ceiling - floor,
    next: ceiling,
  };
}

export function xpPercent(total: number): number {
  const { into, span } = levelFromXp(total);
  if (span <= 0) return 100;
  return Math.min(100, Math.round((into / span) * 100));
}

export function reasonLabel(reason: string): string {
  const labels: Record<string, string> = {
    lesson_completed: "Lesson complete",
    practice_passed: "Practice passed",
    quiz_passed: "Quiz passed",
    quiz_perfect: "Perfect quiz",
    lab_completed: "Lab complete",
    project_approved: "Project approved",
    mock_completed: "Mock exam",
    mock_high_score: "Mock exam at 85%+",
    domain_badge: "Domain badge",
    hint_penalty: "Hint used",
    streak_repair: "Streak repair",
  };
  return labels[reason] ?? reason.replace(/_/g, " ");
}

export function badgeFamilyLabel(family: BadgeFamily): string {
  if (family === "domain") return "Domain";
  if (family === "milestone") return "Milestone";
  if (family === "streak") return "Streak";
  if (family === "readiness") return "Readiness";
  return "Community";
}

export function challengeStatus(challenge: ChallengeState): "open" | "upcoming" | "closed" {
  const now = Date.now();
  const start = new Date(challenge.starts_at).getTime();
  const end = new Date(challenge.ends_at).getTime();
  if (now < start) return "upcoming";
  if (now > end) return "closed";
  return "open";
}

export function challengeWindow(challenge: ChallengeState): string {
  const format = (value: string) =>
    new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${format(challenge.starts_at)} → ${format(challenge.ends_at)}`;
}

const WEEK_MS = 7 * 86_400_000;

export function weekStart(date: Date = new Date()): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function weekEnd(date: Date = new Date()): Date {
  return new Date(weekStart(date).getTime() + WEEK_MS);
}

export function weekLabel(date: Date = new Date()): string {
  return weekStart(date).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function resetCountdown(date: Date = new Date()): string {
  const remaining = weekEnd(date).getTime() - date.getTime();
  if (remaining <= 0) return "now";
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function rankWindow<T extends { rank: number }>(
  rows: T[],
  ownRank: number | null,
  radius = 2,
): T[] {
  if (ownRank === null) return rows;
  return rows.filter(row => Math.abs(row.rank - ownRank) <= radius);
}

/* --------------------------------------------------------------- demo data */

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const daysAhead = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

export const demoXp: XpState = { total: 2_460, weekly_total: 320 };

export const demoXpEntries: XpEntry[] = [
  {
    id: "xp-1",
    amount: 150,
    reason: "project_approved",
    source_type: "project",
    source_id: "demo-project-portfolio",
    at: daysAgo(2),
  },
  {
    id: "xp-2",
    amount: 40,
    reason: "lab_completed",
    source_type: "lab",
    source_id: "demo-linux-basics",
    at: daysAgo(3),
  },
  {
    id: "xp-3",
    amount: 50,
    reason: "mock_completed",
    source_type: "exam",
    source_id: "demo-se-mock",
    at: daysAgo(4),
  },
  {
    id: "xp-4",
    amount: 50,
    reason: "mock_high_score",
    source_type: "exam",
    source_id: "demo-se-mock",
    at: daysAgo(4),
  },
  {
    id: "xp-5",
    amount: 20,
    reason: "practice_passed",
    source_type: "unit",
    source_id: "semantic-html",
    at: daysAgo(5),
  },
  {
    id: "xp-6",
    amount: -5,
    reason: "hint_penalty",
    source_type: "unit",
    source_id: "semantic-html",
    at: daysAgo(5),
  },
];

export const demoStreak: StreakState = {
  daily: 7,
  weekly: 4,
  frozen: false,
  repair_available: true,
};

export const demoBadges: BadgeState[] = [
  {
    id: "b-first-commit",
    slug: "first-commit",
    name: "First commit",
    family: "milestone",
    rule: "Push your first practice solution",
    earned_at: daysAgo(46),
    progress: null,
  },
  {
    id: "b-ten-labs",
    slug: "ten-labs",
    name: "Ten labs",
    family: "milestone",
    rule: "Complete ten lab sessions",
    earned_at: null,
    progress: { current: 4, target: 10 },
  },
  {
    id: "b-flame-7",
    slug: "seven-day-flame",
    name: "7-day flame",
    family: "streak",
    rule: "Seven consecutive active days",
    earned_at: daysAgo(9),
    progress: null,
  },
  {
    id: "b-flame-30",
    slug: "thirty-day-flame",
    name: "30-day flame",
    family: "streak",
    rule: "Thirty consecutive active days",
    earned_at: null,
    progress: { current: 7, target: 30 },
  },
  {
    id: "b-network-security",
    slug: "network-security",
    name: "Network security",
    family: "domain",
    rule: "75%+ mastery in the domain over the last 30 questions",
    earned_at: daysAgo(12),
    progress: null,
  },
  {
    id: "b-data-modelling",
    slug: "data-modelling",
    name: "Data modelling",
    family: "domain",
    rule: "75%+ mastery in the domain over the last 30 questions",
    earned_at: null,
    progress: { current: 64, target: 75 },
  },
  {
    id: "b-ready-sec",
    slug: "ready-security-plus",
    name: "Ready to book: Security+",
    family: "readiness",
    rule: "Pass the readiness gate for the exam",
    earned_at: null,
    progress: { current: 1, target: 3 },
  },
  {
    id: "b-helper",
    slug: "helper",
    name: "Helper",
    family: "community",
    rule: "Three forum answers marked helpful",
    earned_at: null,
    progress: { current: 2, target: 3 },
  },
];

export const demoLeaderboard: LeaderboardState = {
  week_start: daysAgo(3).slice(0, 10),
  opted_in: true,
  own_rank: 8,
  neighbours: [
    { display_name: "Adjoa Nyarko", rank: 6, xp: 410, is_self: false },
    { display_name: "Kwame Asante", rank: 7, xp: 355, is_self: false },
    { display_name: "You", rank: 8, xp: 320, is_self: true },
    { display_name: "Efua Owusu", rank: 9, xp: 290, is_self: false },
    { display_name: "Yaa Boateng", rank: 10, xp: 240, is_self: false },
  ],
};

export const demoChallenges: ChallengeState[] = [
  {
    id: "challenge-ctf",
    name: "Capture the flag: web edition",
    instructions:
      "Form a squad of three to five, work through the six challenge flags, and submit your team repository with a short write-up per flag.",
    starts_at: daysAgo(2),
    ends_at: daysAhead(5),
    my_team: null,
    teams: [
      { id: "team-1", name: "Null Terminators", score: 540, members: 4 },
      { id: "team-2", name: "Packet Pirates", score: 470, members: 3 },
      { id: "team-3", name: "Query Queens", score: 320, members: 5 },
    ],
  },
  {
    id: "challenge-data",
    name: "Data challenge: clinic waiting times",
    instructions:
      "Clean the dataset, answer the four questions in a notebook, and submit the repository. Scores are relative to the hidden answer key.",
    starts_at: daysAhead(9),
    ends_at: daysAhead(23),
    my_team: null,
    teams: [],
  },
  {
    id: "challenge-hackathon",
    name: "Cohort hackathon: civic tools",
    instructions:
      "One weekend, one small product for a local problem. Teams of three to five. Judged on usefulness, craft and the demo.",
    starts_at: daysAgo(40),
    ends_at: daysAgo(33),
    my_team: "team-3",
    teams: [
      { id: "team-3", name: "Query Queens", score: 610, members: 5 },
      { id: "team-4", name: "Null Terminators", score: 580, members: 4 },
    ],
  },
];

export function isNotAvailable(error: unknown): boolean {
  const status = (error as ApiError | undefined)?.status;
  return status === 404 || status === 405 || status === 501;
}
