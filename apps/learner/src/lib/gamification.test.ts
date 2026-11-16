import { expect, test } from "vitest";
import { rankWindow, resetCountdown, weekEnd, weekLabel, weekStart } from "./gamification";

test("the XP week starts on Monday at midnight", () => {
  const wednesday = new Date(2026, 2, 4, 12, 30);
  const start = weekStart(wednesday);
  expect(start.getDay()).toBe(1);
  expect(start.getDate()).toBe(2);
  expect(start.getHours()).toBe(0);
  expect(start.getMinutes()).toBe(0);

  const sunday = weekStart(new Date(2026, 2, 8, 23, 59));
  expect(sunday.getDate()).toBe(2);
});

test("the week ends seven days after it starts", () => {
  const wednesday = new Date(2026, 2, 4, 12, 30);
  const end = weekEnd(wednesday);
  expect(end.getTime() - weekStart(wednesday).getTime()).toBe(7 * 86_400_000);
  expect(end.getDay()).toBe(1);
});

test("the reset countdown is measured to the next Monday", () => {
  expect(resetCountdown(new Date(2026, 2, 4, 12, 0))).toBe("4d 12h");
  expect(resetCountdown(new Date(2026, 2, 8, 23, 0))).toBe("1h 0m");
  expect(resetCountdown(new Date(2026, 2, 9, 0, 0))).toBe("7d 0h");
});

test("the week label names the Monday that opened the window", () => {
  expect(weekLabel(new Date(2026, 2, 4, 12, 0))).toContain("2");
});

test("the rank window keeps the learner and the rows either side", () => {
  const rows = [
    { rank: 1, name: "a" },
    { rank: 5, name: "b" },
    { rank: 6, name: "c" },
    { rank: 7, name: "you" },
    { rank: 8, name: "d" },
    { rank: 9, name: "e" },
    { rank: 12, name: "f" },
  ];
  expect(rankWindow(rows, 7).map(row => row.rank)).toEqual([5, 6, 7, 8, 9]);
  expect(rankWindow(rows, null)).toEqual(rows);
  expect(rankWindow(rows, 7, 0).map(row => row.rank)).toEqual([7]);
});
