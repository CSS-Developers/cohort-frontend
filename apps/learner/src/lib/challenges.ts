import { demoChallenges, type ChallengeState, type ChallengeTeam } from "./gamification";

export const TEAM_MIN = 3;
export const TEAM_MAX = 5;
export const WRITEUP_MIN = 40;

export type ChallengePhase = "upcoming" | "open" | "closed";

export type ChallengeSubmission = {
  repo_url: string;
  writeup: string;
  submitted_at: string;
  submitted_by: string;
};

export type ChallengeTeamDetail = ChallengeTeam & {
  submission: ChallengeSubmission | null;
};

export type ChallengeDetail = Omit<ChallengeState, "teams"> & {
  teams: ChallengeTeamDetail[];
  rules: string[];
  rubric: Array<{ label: string; points: number }>;
  judge_note: string;
};

export type RankedTeam = { rank: number; team: ChallengeTeamDetail; behind: number };

export type ChallengeDraft = { teams: ChallengeTeamDetail[]; myTeamId: string | null };

export function phaseFor(startsAt: string, endsAt: string, now = Date.now()): ChallengePhase {
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (now < start) return "upcoming";
  if (now > end) return "closed";
  return "open";
}

export function deadlineLabel(endsAt: string, now = Date.now()): string {
  const remaining = new Date(endsAt).getTime() - now;
  if (remaining <= 0) return "Closed";
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.max(1, Math.floor((remaining % 3_600_000) / 60_000));
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}

export function startsLabel(startsAt: string, now = Date.now()): string {
  if (new Date(startsAt).getTime() <= now) return "Started";
  return deadlineLabel(startsAt, now).replace(" left", " until start");
}

export function parseTeamMembers(raw: string): string[] {
  const seen = new Set<string>();
  const members: string[] = [];
  for (const piece of raw.split(/[\s,;]+/)) {
    const value = piece.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    members.push(value);
  }
  return members;
}

export function rosterProblem(totalMembers: number): string | null {
  if (totalMembers < TEAM_MIN) {
    const missing = TEAM_MIN - totalMembers;
    return `A squad needs at least ${TEAM_MIN} learners, including you. Add ${missing} more.`;
  }
  if (totalMembers > TEAM_MAX) {
    return `Squads cap at ${TEAM_MAX}. Remove ${totalMembers - TEAM_MAX}.`;
  }
  return null;
}

export function teamNameProblem(name: string): string | null {
  const value = name.trim();
  if (!value) return "Give your squad a name.";
  if (value.length < 3) return "Squad names need at least three characters.";
  if (value.length > 120) return "Keep the squad name under 120 characters.";
  return null;
}

export function repoProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Paste the repository URL for your submission.";
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "Use an http or https link to the repository.";
    }
    if (!url.hostname) return "That link is missing a host.";
  } catch {
    return "Paste the full repository URL, starting with https://.";
  }
  return null;
}

export function writeupProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.length < WRITEUP_MIN) {
    return `A write-up needs at least ${WRITEUP_MIN} characters, or leave it blank.`;
  }
  return null;
}

export function submissionProblem(
  challenge: Pick<ChallengeState, "starts_at" | "ends_at">,
  team: ChallengeTeamDetail | null,
  repoUrl: string,
  writeup: string,
  now = Date.now(),
): string | null {
  if (!team) return "Form or join a squad before submitting.";
  const phase = phaseFor(challenge.starts_at, challenge.ends_at, now);
  if (phase === "upcoming") return "Submissions open when the challenge starts.";
  if (phase === "closed") return "The deadline has passed. Submissions are locked.";
  return repoProblem(repoUrl) ?? writeupProblem(writeup);
}

export function standings(teams: ChallengeTeamDetail[]): RankedTeam[] {
  const sorted = [...teams].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const top = sorted[0]?.score ?? 0;
  let rank = 0;
  let previous: number | null = null;
  return sorted.map((team, index) => {
    if (previous === null || team.score !== previous) {
      rank = index + 1;
      previous = team.score;
    }
    return { rank, team, behind: top - team.score };
  });
}

export function ownStanding(ranked: RankedTeam[], teamId: string | null): RankedTeam | null {
  if (!teamId) return null;
  return ranked.find(row => row.team.id === teamId) ?? null;
}

export function resultLabel(rank: number): string {
  if (rank === 1) return "CHAMPION";
  if (rank === 2) return "RUNNER-UP";
  if (rank === 3) return "THIRD";
  return "FINALIST";
}

export function ordinal(rank: number): string {
  const rest = rank % 100;
  if (rest >= 11 && rest <= 13) return `${rank}th`;
  if (rank % 10 === 1) return `${rank}st`;
  if (rank % 10 === 2) return `${rank}nd`;
  if (rank % 10 === 3) return `${rank}rd`;
  return `${rank}th`;
}

/* ------------------------------------------------------------------ wire */

export function asDetail(challenge: ChallengeState): ChallengeDetail {
  const demo = demoChallengeDetails.find(candidate => candidate.id === challenge.id);
  const teams = challenge.teams.map(team => ({
    id: team.id,
    name: team.name,
    score: team.score ?? 0,
    members: team.members ?? 0,
    submission: demo?.teams.find(candidate => candidate.id === team.id)?.submission ?? null,
  }));
  return {
    ...(demo ?? {
      rules: defaultRules,
      rubric: defaultRubric,
      judge_note: "",
    }),
    ...challenge,
    teams,
  };
}

export function applyDraft(challenge: ChallengeDetail, draft?: ChallengeDraft): ChallengeDetail {
  if (!draft) return challenge;
  const known = new Set(challenge.teams.map(team => team.id));
  const extra = draft.teams.filter(team => !known.has(team.id));
  return {
    ...challenge,
    teams: [...challenge.teams, ...extra],
    my_team: draft.myTeamId ?? challenge.my_team,
  };
}

/* ------------------------------------------------------------- persistence */

const STORAGE_KEY = "cohort_challenge_drafts_v1";

export function readDrafts(): Record<string, ChallengeDraft> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, ChallengeDraft>) : {};
  } catch {
    return {};
  }
}

export function saveDraft(challengeId: string, draft: ChallengeDraft): void {
  if (typeof window === "undefined") return;
  try {
    const drafts = readDrafts();
    drafts[challengeId] = draft;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // A full or blocked storage must not take the challenge room down.
  }
}

/* --------------------------------------------------------------- demo data */

const defaultRules = [
  "Squads are three to five learners. Every member has to accept before the challenge starts.",
  "One submission per squad. The last save before the deadline is the one that counts.",
  "Scores follow the published rubric and are released when the challenge closes.",
  "Mentors can ask for a short demo call before confirming the top three places.",
];

const defaultRubric = [
  { label: "Completeness", points: 40 },
  { label: "Correctness", points: 30 },
  { label: "Write-up", points: 20 },
  { label: "Craft", points: 10 },
];

const rulesFor: Record<string, string[]> = {
  "challenge-ctf": [
    "Squads are three to five learners. Everyone on the roster has to accept the invite.",
    "Six flags. Flag submissions close at the deadline, not when the timer runs out.",
    "One shared repository per squad, with a short write-up per flag.",
    "Do not attack infrastructure outside the provided range. Doing so forfeits the squad.",
  ],
  "challenge-data": [
    "Squads are three to five learners and the roster locks when the challenge starts.",
    "Submit one notebook per squad. It must run top to bottom with no manual steps.",
    "Answers are scored against a hidden key; partial credit follows the rubric.",
    "A write-up is optional, but it is the tiebreaker when scores are level.",
  ],
  "challenge-hackathon": [
    "Squads are three to five learners. The roster locks at the opening bell.",
    "One repository and one demo link per squad. Late pushes are ignored.",
    "Judging is on usefulness, craft and the demo, in that order.",
    "Third-party assets are allowed with attribution in the README.",
  ],
};

const rubricFor: Record<string, Array<{ label: string; points: number }>> = {
  "challenge-ctf": [
    { label: "Flags captured", points: 60 },
    { label: "Write-up per flag", points: 25 },
    { label: "Method and clean-up", points: 15 },
  ],
  "challenge-data": [
    { label: "Correct answers", points: 50 },
    { label: "Cleaning and reproducibility", points: 30 },
    { label: "Write-up", points: 20 },
  ],
  "challenge-hackathon": [
    { label: "Usefulness", points: 40 },
    { label: "Craft", points: 35 },
    { label: "Demo", points: 25 },
  ],
};

function detailFor(challenge: ChallengeState): ChallengeDetail {
  const phase = phaseFor(challenge.starts_at, challenge.ends_at);
  return {
    ...challenge,
    rules: rulesFor[challenge.id] ?? defaultRules,
    rubric: rubricFor[challenge.id] ?? defaultRubric,
    judge_note:
      phase === "closed"
        ? "Scores are final. Mentors have signed off on the top three places."
        : "Scores update as mentors review submissions. The board is provisional until the deadline.",
    teams: challenge.teams.map((team, teamIndex) => {
      const submitted = phase === "closed" || (phase === "open" && teamIndex === 0);
      return {
        ...team,
        submission: submitted
          ? {
              repo_url: `https://github.com/cohort/${challenge.id}-${team.id}`,
              writeup:
                "What we built, what broke, and the one trade-off we would take back if we had another day.",
              submitted_at: challenge.starts_at,
              submitted_by: "Squad captain",
            }
          : null,
      };
    }),
  };
}

export const demoChallengeDetails: ChallengeDetail[] = demoChallenges.map(detailFor);
