import { expect, test } from "vitest";
import {
  deadlineLabel,
  ordinal,
  parseTeamMembers,
  phaseFor,
  repoProblem,
  resultLabel,
  rosterProblem,
  standings,
  submissionProblem,
  teamNameProblem,
  writeupProblem,
  type ChallengeTeamDetail,
} from "./challenges";

const team = (
  id: string,
  name: string,
  score: number,
  members = 3,
  submission: ChallengeTeamDetail["submission"] = null,
): ChallengeTeamDetail => ({ id, name, score, members, submission });

const window = {
  starts_at: "2026-03-02T09:00:00Z",
  ends_at: "2026-03-09T09:00:00Z",
};

test("a challenge is upcoming before the start, open inside it, closed after the end", () => {
  expect(phaseFor(window.starts_at, window.ends_at, Date.parse("2026-03-01T09:00:00Z"))).toBe(
    "upcoming",
  );
  expect(phaseFor(window.starts_at, window.ends_at, Date.parse("2026-03-05T09:00:00Z"))).toBe(
    "open",
  );
  expect(phaseFor(window.starts_at, window.ends_at, Date.parse("2026-03-10T09:00:00Z"))).toBe(
    "closed",
  );
});

test("deadline labels count down in the largest sensible unit", () => {
  const start = Date.parse("2026-03-05T09:00:00Z");
  expect(deadlineLabel("2026-03-09T09:00:00Z", start)).toBe("4d 0h left");
  expect(deadlineLabel("2026-03-05T14:30:00Z", start)).toBe("5h 30m left");
  expect(deadlineLabel("2026-03-05T09:20:00Z", start)).toBe("20m left");
  expect(deadlineLabel("2026-03-05T08:00:00Z", start)).toBe("Closed");
});

test("member lists are split, trimmed and de-duplicated", () => {
  expect(parseTeamMembers(" ama@example.com, Kofi@example.com; efua@example.com ")).toEqual([
    "ama@example.com",
    "Kofi@example.com",
    "efua@example.com",
  ]);
  expect(parseTeamMembers("ama@example.com, AMA@example.com")).toEqual(["ama@example.com"]);
  expect(parseTeamMembers("  ,  ")).toEqual([]);
});

test("squads are capped at three to five learners", () => {
  expect(rosterProblem(2)).toContain("at least 3");
  expect(rosterProblem(3)).toBeNull();
  expect(rosterProblem(5)).toBeNull();
  expect(rosterProblem(6)).toContain("cap at 5");
});

test("squad names and submission fields are validated before the request", () => {
  expect(teamNameProblem("   ")).toBeTruthy();
  expect(teamNameProblem("AB")).toBeTruthy();
  expect(teamNameProblem("Packet Pirates")).toBeNull();

  expect(repoProblem("")).toBeTruthy();
  expect(repoProblem("github.com/cohort/repo")).toBeTruthy();
  expect(repoProblem("ftp://example.com/repo")).toBeTruthy();
  expect(repoProblem("https://github.com/cohort/repo")).toBeNull();

  expect(writeupProblem("")).toBeNull();
  expect(writeupProblem("too short")).toBeTruthy();
  expect(writeupProblem("x".repeat(40))).toBeNull();
});

test("submissions are blocked outside the open window and validate the link", () => {
  const open = Date.parse("2026-03-05T09:00:00Z");
  expect(submissionProblem(window, null, "https://github.com/x/y", "", open)).toContain(
    "Form or join",
  );
  expect(submissionProblem(window, team("t1", "One", 0), "", "", open)).toBeTruthy();
  expect(
    submissionProblem(
      window,
      team("t1", "One", 0),
      "https://github.com/x/y",
      "",
      Date.parse("2026-03-01T09:00:00Z"),
    ),
  ).toContain("open when");
  expect(
    submissionProblem(
      window,
      team("t1", "One", 0),
      "https://github.com/x/y",
      "",
      Date.parse("2026-03-10T09:00:00Z"),
    ),
  ).toContain("deadline");
  expect(
    submissionProblem(window, team("t1", "One", 0), "https://github.com/x/y", "", open),
  ).toBeNull();
});

test("standings sort by score, break ties by name, and share ranks", () => {
  const rows = standings([
    team("b", "Beta", 470),
    team("a", "Alpha", 540),
    team("c", "Charlie", 470),
    team("d", "Delta", 320),
  ]);

  expect(rows.map(row => row.team.name)).toEqual(["Alpha", "Beta", "Charlie", "Delta"]);
  expect(rows.map(row => row.rank)).toEqual([1, 2, 2, 4]);
  expect(rows.map(row => row.behind)).toEqual([0, 70, 70, 220]);
});

test("podium labels and ordinals read correctly", () => {
  expect(resultLabel(1)).toBe("CHAMPION");
  expect(resultLabel(2)).toBe("RUNNER-UP");
  expect(resultLabel(3)).toBe("THIRD");
  expect(resultLabel(4)).toBe("FINALIST");
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual([
    "1st",
    "2nd",
    "3rd",
    "4th",
    "11th",
    "12th",
    "13th",
    "21st",
    "22nd",
    "23rd",
  ]);
});
