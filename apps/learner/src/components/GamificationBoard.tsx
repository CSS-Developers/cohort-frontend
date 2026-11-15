"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { apiRequest, ApiError } from "../lib/api";
import {
  badgeFamilyLabel,
  challengeStatus,
  challengeWindow,
  demoBadges,
  demoChallenges,
  demoLeaderboard,
  demoStreak,
  demoXp,
  demoXpEntries,
  levelFromXp,
  reasonLabel,
  xpPercent,
  xpRules,
  type BadgeFamily,
  type BadgeState,
  type ChallengeState,
  type LeaderboardState,
  type StreakState,
  type XpEntry,
  type XpState,
} from "../lib/gamification";
import { ArrowRight, Check, CircleDot, Clock, Lock } from "./Icons";

type WireBadge = {
  id: string;
  slug: string;
  name: string;
  artwork: string;
  family?: string;
  description?: string;
  earned_at?: string | null;
  progress?: { current: number; target: number } | null;
};

const familyOrder: BadgeFamily[] = ["milestone", "domain", "streak", "readiness", "community"];

const FAMILY_ALIASES: Record<string, BadgeFamily> = {
  domain: "domain",
  milestones: "milestone",
  milestone: "milestone",
  streak: "streak",
  streaks: "streak",
  readiness: "readiness",
  community: "community",
};

function toBadgeFamily(value: string | undefined, fallback: BadgeFamily): BadgeFamily {
  if (!value) return fallback;
  return FAMILY_ALIASES[value.toLowerCase()] ?? fallback;
}

function dateLabel(value: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

export default function GamificationBoard() {
  const { mode } = useAuth();
  const live = mode === "live";

  const [xp, setXp] = useState<XpState>(demoXp);
  const [entries, setEntries] = useState<XpEntry[]>(demoXpEntries);
  const [streak, setStreak] = useState<StreakState>(demoStreak);
  const [badges, setBadges] = useState<BadgeState[]>(demoBadges);
  const [leaderboard, setLeaderboard] = useState<LeaderboardState>(demoLeaderboard);
  const [challenges, setChallenges] = useState<ChallengeState[]>(demoChallenges);
  const [preview, setPreview] = useState(!live);
  const [loading, setLoading] = useState(live);
  const [notice, setNotice] = useState("");

  const [teamName, setTeamName] = useState("");
  const [teamMembers, setTeamMembers] = useState("");
  const [teamError, setTeamError] = useState("");
  const [teamNotice, setTeamNotice] = useState("");
  const [selectedChallenge, setSelectedChallenge] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!live) {
      setPreview(true);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    const load = async () => {
      let fellBack = false;
      const get = async <T,>(path: string, fallback: T): Promise<T> => {
        try {
          return await apiRequest<T>(path);
        } catch {
          fellBack = true;
          return fallback;
        }
      };

      const [nextXp, ledger, nextStreak, badgePage, board, challengePage] = await Promise.all([
        get<XpState>("/me/xp", demoXp),
        get<{ results: XpEntry[] }>("/me/xp/ledger?limit=20", { results: demoXpEntries }),
        get<StreakState>("/me/streak", demoStreak),
        get<{ results: WireBadge[] }>("/me/badges", { results: [] }),
        get<LeaderboardState>("/me/leaderboard", demoLeaderboard),
        get<{ results: ChallengeState[] }>("/challenges", { results: demoChallenges }),
      ]);

      if (!active) return;
      setXp(nextXp);
      setEntries(ledger.results.length > 0 ? ledger.results : demoXpEntries);
      setStreak(nextStreak);
      if (badgePage.results.length > 0) {
        setBadges(
          badgePage.results.map((badge, index) => ({
            id: badge.id,
            slug: badge.slug,
            name: badge.name,
            family: toBadgeFamily(badge.family, demoBadges[index % demoBadges.length].family),
            rule: badge.description ?? "Awarded automatically by a rule",
            earned_at: badge.earned_at ?? null,
            progress: badge.progress ?? null,
          })),
        );
      }
      setLeaderboard(board);
      if (challengePage.results.length > 0) setChallenges(challengePage.results);
      setPreview(fellBack);
    };

    load()
      .catch(() => {
        if (active) setPreview(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [live]);

  const level = levelFromXp(xp.total);
  const earned = badges.filter(badge => badge.earned_at);
  const percent = xpPercent(xp.total);

  const groupedBadges = useMemo(() => {
    return familyOrder
      .map(family => ({
        family,
        items: badges.filter(badge => badge.family === family),
      }))
      .filter(group => group.items.length > 0);
  }, [badges]);

  const activeChallenge = challenges.find(challenge => challenge.id === selectedChallenge) ?? null;

  const toggleOptIn = useCallback(async () => {
    const next = !leaderboard.opted_in;
    setLeaderboard(previous => ({ ...previous, opted_in: next }));
    setNotice("");
    if (preview) {
      setNotice(
        next
          ? "Opted in for this preview. Live ranking needs the gamification service."
          : "Opted out for this preview. You would still see your own rank.",
      );
      return;
    }
    try {
      await apiRequest<{ opted_in: boolean }>("/me/leaderboard", {
        method: "PATCH",
        body: JSON.stringify({ opted_in: next }),
      });
      setNotice(next ? "You are on the cohort leaderboard." : "You are off the leaderboard.");
    } catch {
      setLeaderboard(previous => ({ ...previous, opted_in: !next }));
      setNotice("The leaderboard preference could not be saved. Try again later.");
    }
  }, [leaderboard.opted_in, preview]);

  const repairStreak = useCallback(() => {
    setNotice(
      "Streak repair unlocks when one day is missed. Complete double the next day's work to restore it.",
    );
  }, []);

  async function createTeam(event: FormEvent) {
    event.preventDefault();
    setTeamError("");
    setTeamNotice("");

    const members = teamMembers
      .split(/[\s,;]+/)
      .map(value => value.trim())
      .filter(Boolean);

    if (!activeChallenge) {
      setTeamError("Choose a challenge first.");
      return;
    }
    if (!teamName.trim()) {
      setTeamError("Give your squad a name.");
      return;
    }
    if (members.length < 3 || members.length > 5) {
      setTeamError("A squad needs three to five learners. Add their emails, separated by commas.");
      return;
    }
    if (challengeStatus(activeChallenge) !== "open") {
      setTeamError("This challenge is not open for team formation.");
      return;
    }

    setBusy(true);
    try {
      if (!preview) {
        await apiRequest(`/challenges/${activeChallenge.id}/teams`, {
          method: "POST",
          body: JSON.stringify({ name: teamName.trim(), member_ids: members }),
        });
      }
      const created = {
        id: `team-${Date.now()}`,
        name: teamName.trim(),
        score: 0,
        members: members.length,
      };
      setChallenges(previous =>
        previous.map(challenge =>
          challenge.id === activeChallenge.id
            ? { ...challenge, teams: [...challenge.teams, created], my_team: created.id }
            : challenge,
        ),
      );
      setTeamName("");
      setTeamMembers("");
      setTeamNotice(
        preview
          ? "Squad created for this preview. In a live cohort every member gets an invite."
          : "Squad created. Every member gets an invite.",
      );
    } catch (error) {
      setTeamError(
        error instanceof ApiError ? error.message : "Unable to create the squad right now.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="gamification-page shell">
      <div className="achievements-heading">
        <div>
          <span className="mono-label">PROGRESS // ACHIEVEMENTS</span>
          <h1>
            Your work
            <br />
            <span>adds up.</span>
          </h1>
          <p>
            XP comes from completed work only: lessons, practice, labs, approved projects and mock
            exams. Nothing is awarded for logging in.
          </p>
        </div>
        <div className="xp-total">
          <span className="mono-label">TOTAL XP</span>
          <strong>{xp.total.toLocaleString()}</strong>
          <div className="xp-progress">
            <span style={{ width: `${percent}%` }} />
          </div>
          <small>
            {level.next === null
              ? "Top level reached"
              : `${level.next - xp.total} XP to level ${level.level + 1}`}
          </small>
        </div>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {live
              ? "The gamification service is not switched on for this server yet, so this is a local sample of the XP, badge and leaderboard screens."
              : "Connect the API to see live XP, streaks and badges. This sample shows how the rewards read."}
          </span>
        </div>
      ) : null}

      {notice ? (
        <p className="gamification-notice" role="status">
          {notice}
        </p>
      ) : null}

      {loading ? (
        <div className="achievement-stats" aria-busy="true">
          {[0, 1, 2, 3].map(index => (
            <span className="ui-skeleton" style={{ display: "block", height: 96 }} key={index} />
          ))}
        </div>
      ) : (
        <div className="achievement-stats gamification-stats">
          <div>
            <span className="mono-label">LEVEL</span>
            <strong>{level.level}</strong>
            <span>
              {level.into}/{level.span || "—"} XP into this level
            </span>
          </div>
          <div>
            <span className="mono-label">THIS WEEK</span>
            <strong>{xp.weekly_total.toLocaleString()}</strong>
            <span>Resets Monday</span>
          </div>
          <div>
            <span className="mono-label">DAILY STREAK</span>
            <strong>
              {streak.daily} <small>days</small>
            </strong>
            <span>
              Weekly streak: {streak.weekly} day{streak.weekly === 1 ? "" : "s"}
              {streak.frozen ? " · frozen while paused" : ""}
            </span>
          </div>
          <div>
            <span className="mono-label">BADGES</span>
            <strong>
              {earned.length} <small>/ {badges.length}</small>
            </strong>
            <span>{badges.length - earned.length} still open</span>
          </div>
        </div>
      )}

      <div className="gamification-grid">
        <section className="achievement-panel">
          <div className="panel-heading">
            <div>
              <span className="mono-label">STREAK</span>
              <h2>Consistency, not attendance</h2>
            </div>
            <span className="mono-label">{streak.frozen ? "FROZEN" : "ACTIVE"}</span>
          </div>
          <div className="streak-body">
            <div className="streak-flame">
              <strong>{streak.daily}</strong>
              <span>consecutive days</span>
            </div>
            <ul className="streak-facts">
              <li>
                <Check /> One qualifying activity per day keeps it alive.
              </li>
              <li>
                <CircleDot /> A weekly streak counts three active days.
              </li>
              <li>
                <Clock /> Paused learners keep a frozen streak.
              </li>
            </ul>
          </div>
          <button
            type="button"
            className="ui-button ui-button--secondary"
            onClick={repairStreak}
            disabled={!streak.repair_available}
          >
            {streak.repair_available ? "Repair a missed day" : "Repair already used this month"}
          </button>
        </section>

        <section className="achievement-panel">
          <div className="panel-heading">
            <div>
              <span className="mono-label">XP LEDGER</span>
              <h2>Where the XP came from</h2>
            </div>
            <span className="mono-label">APPEND ONLY</span>
          </div>
          <ul className="xp-ledger">
            {entries.slice(0, 6).map(entry => (
              <li key={entry.id}>
                <span className={`xp-amount ${entry.amount < 0 ? "is-negative" : ""}`}>
                  {entry.amount > 0 ? "+" : ""}
                  {entry.amount}
                </span>
                <div>
                  <strong>{reasonLabel(entry.reason)}</strong>
                  <small>{dateLabel(entry.at)}</small>
                </div>
                <span className="mono-label">{entry.source_type}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="achievement-panel">
        <div className="panel-heading">
          <div>
            <span className="mono-label">BADGE CABINET</span>
            <h2>Earned and on the horizon</h2>
          </div>
          <span className="mono-label">
            {earned.length} OF {badges.length} UNLOCKED
          </span>
        </div>

        {groupedBadges.map(group => (
          <div className="badge-family" key={group.family}>
            <span className="mono-label">{badgeFamilyLabel(group.family).toUpperCase()}</span>
            <div className="badge-grid">
              {group.items.map(badge => {
                const isEarned = Boolean(badge.earned_at);
                const progressPercent =
                  badge.progress && badge.progress.target > 0
                    ? Math.min(100, Math.round((badge.progress.current / badge.progress.target) * 100))
                    : 0;
                return (
                  <article
                    className={`badge-tile ${isEarned ? "is-earned" : "is-locked"}`}
                    key={badge.id}
                  >
                    <div className="badge-mark">{isEarned ? <Check /> : <Lock />}</div>
                    <strong>{badge.name}</strong>
                    <p>{badge.rule}</p>
                    {badge.progress ? (
                      <div className="badge-progress">
                        <div className="xp-progress">
                          <span style={{ width: `${progressPercent}%` }} />
                        </div>
                        <small>
                          {badge.progress.current} / {badge.progress.target}
                        </small>
                      </div>
                    ) : null}
                    <span className="mono-label">
                      {isEarned ? `EARNED ${dateLabel(badge.earned_at)}` : "LOCKED"}
                    </span>
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="achievement-panel" id="leaderboard">
        <div className="panel-heading">
          <div>
            <span className="mono-label">COHORT // THIS WEEK</span>
            <h2>Leaderboard</h2>
          </div>
          <label className="checkbox-label leaderboard-optin">
            <input
              type="checkbox"
              checked={leaderboard.opted_in}
              onChange={() => void toggleOptIn()}
            />
            Show me on the board
          </label>
        </div>

        <p className="leaderboard-note">
          Weekly XP inside your cohort, resetting every Monday. You always see your own position and
          the two learners either side of you.
        </p>

        {leaderboard.opted_in ? (
          <div className="leaderboard">
            {leaderboard.neighbours.map(row => (
              <div className={row.is_self ? "is-you" : ""} key={`${row.rank}-${row.display_name}`}>
                <span>{String(row.rank).padStart(2, "0")}</span>
                <strong>
                  {row.display_name}
                  {row.is_self ? <em> YOU</em> : null}
                </strong>
                <small>{row.xp.toLocaleString()} XP</small>
              </div>
            ))}
          </div>
        ) : (
          <div className="leaderboard-off">
            <Lock />
            <div>
              <strong>You are opted out.</strong>
              <p>
                Your XP is still tracked. You would see only your own rank while opted out
                {leaderboard.own_rank ? ` (#${leaderboard.own_rank})` : ""}.
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="achievement-panel" id="challenges">
        <div className="panel-heading">
          <div>
            <span className="mono-label">TEAM CHALLENGES</span>
            <h2>Small squads, time-boxed</h2>
          </div>
          <span className="mono-label">{challenges.length} EVENTS</span>
        </div>

        <div className="challenge-list">
          {challenges.map(challenge => {
            const status = challengeStatus(challenge);
            const isActive = challenge.id === selectedChallenge;
            return (
              <article className={`challenge-card is-${status}`} key={challenge.id}>
                <div className="challenge-head">
                  <div>
                    <span className="mono-label">
                      {status === "open" ? "OPEN" : status === "upcoming" ? "UPCOMING" : "CLOSED"} ·{" "}
                      {challengeWindow(challenge)}
                    </span>
                    <h3>{challenge.name}</h3>
                  </div>
                  {challenge.my_team ? (
                    <span className="project-status is-approved">
                      <Check /> Your squad
                    </span>
                  ) : null}
                </div>
                <p>{challenge.instructions}</p>

                {challenge.teams.length > 0 ? (
                  <ol className="challenge-board">
                    {[...challenge.teams]
                      .sort((a, b) => b.score - a.score)
                      .map((team, index) => (
                        <li key={team.id} className={team.id === challenge.my_team ? "is-you" : ""}>
                          <span>{String(index + 1).padStart(2, "0")}</span>
                          <strong>{team.name}</strong>
                          <small>{team.members} members</small>
                          <strong className="challenge-score">{team.score}</strong>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="panel-muted">No squads yet. Form the first one.</p>
                )}

                {status === "open" && !challenge.my_team ? (
                  <button
                    type="button"
                    className="ui-button ui-button--secondary"
                    onClick={() => {
                      setSelectedChallenge(isActive ? "" : challenge.id);
                      setTeamError("");
                      setTeamNotice("");
                    }}
                  >
                    {isActive ? "Close form" : "Form a squad"} <ArrowRight />
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>

        {activeChallenge ? (
          <form className="challenge-form" onSubmit={createTeam}>
            <div className="panel-heading">
              <div>
                <span className="mono-label">SQUAD FOR {activeChallenge.name.toUpperCase()}</span>
                <h3>Three to five learners</h3>
              </div>
            </div>
            <label>
              Squad name
              <input
                value={teamName}
                onChange={event => setTeamName(event.target.value)}
                placeholder="e.g. Null Terminators"
                required
              />
            </label>
            <label>
              Members
              <input
                value={teamMembers}
                onChange={event => setTeamMembers(event.target.value)}
                placeholder="ama@example.com, kofi@example.com, efua@example.com"
              />
            </label>
            <p className="field-hint">
              Three to five learners, including you. Every member gets an invite before the challenge
              starts.
            </p>
            {teamError ? (
              <p className="form-error" role="alert">
                {teamError}
              </p>
            ) : null}
            <div className="challenge-form-actions">
              <button type="submit" className="ui-button ui-button--primary" disabled={busy}>
                {busy ? "Creating…" : "Create squad"} <ArrowRight />
              </button>
            </div>
          </form>
        ) : null}

        {teamNotice ? (
          <p className="check-feedback is-correct" role="status">
            {teamNotice}
          </p>
        ) : null}
      </section>

      <section className="achievement-panel">
        <div className="panel-heading">
          <div>
            <span className="mono-label">HOW XP IS EARNED</span>
            <h2>Set in config, not code</h2>
          </div>
          <span className="mono-label">TUNED WITHOUT A DEPLOY</span>
        </div>
        <div className="xp-rules">
          {xpRules.map(rule => (
            <div key={rule.action}>
              <strong>{rule.action}</strong>
              <span className="xp-rule-amount">{rule.amount}</span>
              <small>{rule.note}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="credential-banner">
        <div>
          <span className="mono-label">CREDENTIALS</span>
          <h2>Ready to share your proof?</h2>
          <p>Your certificates and verified projects belong in one place.</p>
        </div>
        <a className="ui-button ui-button--primary" href="/certificates">
          View certificates <ArrowRight />
        </a>
      </section>
    </main>
  );
}
