"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import { ArrowRight, Check, CircleDot } from "./Icons";
import Kobi from "./Kobi";
import { KobiCallout } from "./KobiProvider";
import { apiRequest } from "../lib/api";
import {
  applyDraft,
  asDetail,
  deadlineLabel,
  demoChallengeDetails,
  ordinal,
  phaseFor,
  readDrafts,
  standings,
  startsLabel,
  TEAM_MAX,
  TEAM_MIN,
  type ChallengeDetail,
} from "../lib/challenges";
import {
  challengeWindow,
  demoLeaderboard,
  rankWindow,
  resetCountdown,
  weekLabel,
  type ChallengeState,
  type LeaderboardState,
} from "../lib/gamification";

export default function ChallengesDesk() {
  const { mode } = useAuth();
  const live = mode === "live";

  const [challenges, setChallenges] = useState<ChallengeDetail[]>(demoChallengeDetails);
  const [leaderboard, setLeaderboard] = useState<LeaderboardState>(demoLeaderboard);
  const [preview, setPreview] = useState(!live);
  const [loading, setLoading] = useState(live);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 60_000);
    setNow(Date.now());
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    const drafts = readDrafts();
    setChallenges(previous =>
      previous.map(challenge =>
        drafts[challenge.id] ? applyDraft(challenge, drafts[challenge.id]) : challenge,
      ),
    );
  }, []);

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

      const [page, board] = await Promise.all([
        get<{ results: ChallengeState[] }>("/challenges", { results: [] }),
        get<LeaderboardState>("/me/leaderboard", demoLeaderboard),
      ]);
      if (!active) return;

      const drafts = readDrafts();
      if (page.results.length > 0) {
        setChallenges(page.results.map(item => applyDraft(asDetail(item), drafts[item.id])));
      }
      setLeaderboard(board);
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

  const open = useMemo(
    () =>
      challenges.filter(challenge => phaseFor(challenge.starts_at, challenge.ends_at) === "open"),
    [challenges],
  );
  const upcoming = useMemo(
    () =>
      challenges.filter(
        challenge => phaseFor(challenge.starts_at, challenge.ends_at) === "upcoming",
      ),
    [challenges],
  );
  const closed = useMemo(
    () =>
      challenges.filter(
        challenge => phaseFor(challenge.starts_at, challenge.ends_at) === "closed",
      ),
    [challenges],
  );
  const clock = now || Date.now();
  const neighbourRows = rankWindow(leaderboard.neighbours, leaderboard.own_rank);

  return (
    <main className="challenges-page shell">
      <div className="achievements-heading">
        <div>
          <span className="mono-label">PROGRESS // TEAM CHALLENGES</span>
          <h1>
            Small squads.
            <br />
            <span>Real deadlines.</span>
          </h1>
          <p>
            Team challenges are time-boxed briefs inside your cohort. Form a squad of three to five,
            submit one repository, and see where you land when the board closes.
          </p>
        </div>
        <div className="xp-total">
          <span className="mono-label">OPEN NOW</span>
          <strong>{open.length}</strong>
          <small>
            {open.length === 1
              ? "1 challenge taking squads"
              : `${open.length} challenges taking squads`}
          </small>
        </div>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {live
              ? "The challenge service is not switched on for this server yet, so this is a local board. Squads and submissions stay on this device."
              : "Connect the API to run live squads. This preview shows the full challenge flow with sample data."}
          </span>
        </div>
      ) : null}

      <section className="challenge-week" aria-label="This week">
        <div>
          <span className="mono-label">WEEK OF</span>
          <strong>{weekLabel()}</strong>
        </div>
        <div>
          <span className="mono-label">WEEKLY RESET</span>
          <strong>{resetCountdown()}</strong>
          <small>Monday 00:00</small>
        </div>
        <div>
          <span className="mono-label">YOUR RANK</span>
          <strong>{leaderboard.own_rank ? `#${leaderboard.own_rank}` : "Hidden"}</strong>
          <small>{leaderboard.opted_in ? "Visible to the cohort" : "Opted out"}</small>
        </div>
        <div>
          <span className="mono-label">SQUAD SIZE</span>
          <strong>
            {TEAM_MIN}–{TEAM_MAX}
          </strong>
          <small>Everyone has to accept</small>
        </div>
      </section>

      <div className="challenge-desk">
        <section className="achievement-panel">
          <div className="panel-heading">
            <div>
              <span className="mono-label">COHORT // THIS WEEK</span>
              <h2>Your neighbours</h2>
            </div>
            <a className="mono-label challenge-inline-link" href="/achievements#leaderboard">
              Full board <ArrowRight />
            </a>
          </div>
          <p className="leaderboard-note">
            Weekly XP inside your cohort, resetting Monday. You always see your own position and the
            two learners either side of you. Opt in or out from the achievements page.
          </p>
          {leaderboard.opted_in ? (
            <div className="leaderboard challenge-mini-board">
              {neighbourRows.map(row => (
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
            <p className="panel-muted">
              You are opted out. Your XP is still tracked; the board just does not show your name.
            </p>
          )}
        </section>

        <section className="achievement-panel">
          <div className="panel-heading">
            <div>
              <span className="mono-label">CHALLENGE DESK</span>
              <h2>Three ways to play</h2>
            </div>
            <a className="mono-label challenge-inline-link" href="/achievements">
              XP and badges <ArrowRight />
            </a>
          </div>
          <ul className="challenge-facts">
            <li>
              <CircleDot /> Squads of {TEAM_MIN} to {TEAM_MAX}, formed inside the cohort.
            </li>
            <li>
              <CircleDot /> One repository per squad, submitted before the deadline.
            </li>
            <li>
              <CircleDot /> Scores follow the published rubric and land when the board closes.
            </li>
            <li>
              <CircleDot /> Weekly XP resets Monday; challenge scores keep their own window.
            </li>
          </ul>
        </section>
      </div>

      {loading ? (
        <div className="challenge-skeletons" aria-busy="true">
          {[0, 1, 2].map(index => (
            <span className="ui-skeleton" style={{ display: "block", height: 180 }} key={index} />
          ))}
        </div>
      ) : null}

      {!loading && challenges.length === 0 ? (
        <section className="achievement-panel certificate-empty">
          <Kobi pose="hello" size={88} decorative />
          <span className="mono-label">NO EVENTS</span>
          <h2>Nothing on the board yet</h2>
          <p>Challenges appear here when your cohort opens one.</p>
          <KobiCallout event="empty" />
        </section>
      ) : null}

      {!loading &&
        [
          { label: "OPEN NOW", items: open, tone: "open" },
          { label: "UPCOMING", items: upcoming, tone: "upcoming" },
          { label: "CLOSED", items: closed, tone: "closed" },
        ].map(group =>
          group.items.length > 0 ? (
            <section className="challenge-group" key={group.label} aria-label={group.label}>
              <div className="panel-heading">
                <div>
                  <span className="mono-label">{group.label}</span>
                  <h2>
                    {group.tone === "open"
                      ? "Form a squad"
                      : group.tone === "upcoming"
                        ? "On the horizon"
                        : "Results are in"}
                  </h2>
                </div>
                <span className="mono-label">{group.items.length} EVENTS</span>
              </div>
              <div className="challenge-tiles">
                {group.items.map(challenge => {
                  const ranked = standings(challenge.teams);
                  const own = challenge.my_team
                    ? ranked.find(row => row.team.id === challenge.my_team) ?? null
                    : null;
                  const phase = phaseFor(challenge.starts_at, challenge.ends_at);
                  return (
                    <article className={`challenge-tile is-${phase}`} key={challenge.id}>
                      <div className="challenge-head">
                        <div>
                          <span className="mono-label">
                            {phase === "open"
                              ? "OPEN"
                              : phase === "upcoming"
                                ? "UPCOMING"
                                : "CLOSED"}{" "}
                            · {challengeWindow(challenge)}
                          </span>
                          <h3>{challenge.name}</h3>
                        </div>
                        {own ? (
                          <span className="project-status is-approved">
                            <Check /> {ordinal(own.rank)} place
                          </span>
                        ) : (
                          <span className="mono-label">
                            {phase === "open"
                              ? deadlineLabel(challenge.ends_at, clock)
                              : phase === "upcoming"
                                ? startsLabel(challenge.starts_at, clock)
                                : "Final"}
                          </span>
                        )}
                      </div>
                      <p>{challenge.instructions}</p>
                      <div className="challenge-tile-meta">
                        <span>
                          {challenge.teams.length}{" "}
                          {challenge.teams.length === 1 ? "squad" : "squads"}
                        </span>
                        <span>
                          {TEAM_MIN}–{TEAM_MAX} per squad
                        </span>
                        {own ? <span className="is-you">Your squad</span> : null}
                      </div>
                      {ranked.length > 0 ? (
                        <ol className="challenge-board">
                          {ranked.slice(0, 3).map(row => (
                            <li
                              className={row.team.id === challenge.my_team ? "is-you" : ""}
                              key={row.team.id}
                            >
                              <span>{String(row.rank).padStart(2, "0")}</span>
                              <strong>{row.team.name}</strong>
                              <small>{row.team.members} members</small>
                              <strong className="challenge-score">{row.team.score}</strong>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="panel-muted">No squads yet. Be the first.</p>
                      )}
                      <a
                        className="ui-button ui-button--secondary"
                        href={`/challenges/${challenge.id}`}
                      >
                        {phase === "closed"
                          ? "View results"
                          : phase === "upcoming"
                            ? "Read the brief"
                            : challenge.my_team
                              ? "Open your squad"
                              : "Form a squad"}{" "}
                        <ArrowRight />
                      </a>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null,
        )}
    </main>
  );
}
