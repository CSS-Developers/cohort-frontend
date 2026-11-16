"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  Lock,
} from "./Icons";
import { ApiError, apiRequest } from "../lib/api";
import {
  applyDraft,
  asDetail,
  deadlineLabel,
  demoChallengeDetails,
  ordinal,
  ownStanding,
  parseTeamMembers,
  phaseFor,
  readDrafts,
  repoProblem,
  resultLabel,
  rosterProblem,
  saveDraft,
  standings,
  startsLabel,
  submissionProblem,
  teamNameProblem,
  TEAM_MAX,
  TEAM_MIN,
  type ChallengeDetail,
  type ChallengeTeamDetail,
} from "../lib/challenges";
import { challengeWindow, isNotAvailable, type ChallengeState } from "../lib/gamification";

function timestamp(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChallengeRoom({ challengeId }: { challengeId: string }) {
  const { mode, user, displayName } = useAuth();
  const live = mode === "live";

  const [challenge, setChallenge] = useState<ChallengeDetail | null>(
    () => demoChallengeDetails.find(item => item.id === challengeId) ?? null,
  );
  const [preview, setPreview] = useState(!live);
  const [loading, setLoading] = useState(live);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);

  const [teamName, setTeamName] = useState("");
  const [mates, setMates] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [writeup, setWriteup] = useState("");

  useEffect(() => {
    setNow(Date.now());
    const tick = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    const draft = readDrafts()[challengeId];
    if (draft) setChallenge(current => (current ? applyDraft(current, draft) : current));
  }, [challengeId]);

  useEffect(() => {
    if (!live) {
      setPreview(true);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    const load = async () => {
      try {
        const page = await apiRequest<{ results: ChallengeState[] }>("/challenges");
        if (!active) return;
        const found = page.results.find(item => item.id === challengeId);
        if (found) {
          setChallenge(applyDraft(asDetail(found), readDrafts()[challengeId]));
        }
        setPreview(page.results.length === 0);
      } catch {
        if (active) setPreview(true);
      }
    };

    load().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [challengeId, live]);

  const clock = now || Date.now();
  const phase = challenge ? phaseFor(challenge.starts_at, challenge.ends_at, clock) : null;
  const ranked = useMemo(() => (challenge ? standings(challenge.teams) : []), [challenge]);
  const myTeam = useMemo(
    () => (challenge?.my_team ? challenge.teams.find(team => team.id === challenge.my_team) ?? null : null),
    [challenge],
  );
  const mine = ownStanding(ranked, challenge?.my_team ?? null);
  const mateList = parseTeamMembers(mates);
  const squadSize = mateList.length + 1;
  const yourEmail = user?.email ?? "you@example.com";

  async function createTeam(event: FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    setError("");
    setNotice("");

    const problem = teamNameProblem(teamName) ?? rosterProblem(squadSize);
    if (problem) {
      setError(problem);
      return;
    }

    const created: ChallengeTeamDetail = {
      id: `team-local-${Date.now()}`,
      name: teamName.trim(),
      score: 0,
      members: squadSize,
      submission: null,
    };

    setBusy(true);
    let localOnly = preview;
    try {
      if (!preview) {
        try {
          await apiRequest(`/challenges/${challenge.id}/teams`, {
            method: "POST",
            body: JSON.stringify({ name: created.name, member_ids: mateList }),
          });
        } catch (requestError) {
          if (!isNotAvailable(requestError)) throw requestError;
          localOnly = true;
        }
      }

      const next = {
        ...challenge,
        teams: [...challenge.teams, created],
        my_team: created.id,
      };
      setChallenge(next);
      saveDraft(challenge.id, { teams: next.teams, myTeamId: created.id });
      setTeamName("");
      setMates("");
      setNotice(
        localOnly
          ? "Squad saved on this device. Live invites need the challenge service."
          : "Squad created. Every teammate gets an invite to accept.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Unable to create the squad right now.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitWork(event: FormEvent) {
    event.preventDefault();
    if (!challenge || !myTeam) return;
    setError("");
    setNotice("");

    const problem = submissionProblem(challenge, myTeam, repoUrl, writeup, clock);
    if (problem) {
      setError(problem);
      return;
    }

    const submission = {
      repo_url: repoUrl.trim(),
      writeup: writeup.trim(),
      submitted_at: new Date().toISOString(),
      submitted_by: displayName,
    };

    setBusy(true);
    let localOnly = preview;
    try {
      if (!preview) {
        try {
          await apiRequest(`/challenges/${challenge.id}/teams/${myTeam.id}/submission`, {
            method: "POST",
            body: JSON.stringify({ repo_url: submission.repo_url, writeup: submission.writeup }),
          });
        } catch (requestError) {
          if (!isNotAvailable(requestError)) throw requestError;
          localOnly = true;
        }
      }

      const teams = challenge.teams.map(team =>
        team.id === myTeam.id ? { ...team, submission } : team,
      );
      const next = { ...challenge, teams };
      setChallenge(next);
      saveDraft(challenge.id, { teams, myTeamId: challenge.my_team });
      setRepoUrl("");
      setWriteup("");
      setNotice(
        localOnly
          ? "Submission saved on this device. It will not reach the board until the challenge service is on."
          : "Submission received. The last save before the deadline is the one that counts.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiError ? requestError.message : "Unable to submit right now.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="challenge-room shell" aria-busy="true">
        <span className="ui-skeleton" style={{ display: "block", height: 18, width: 210 }} />
        <span className="ui-skeleton" style={{ display: "block", height: 64, marginTop: 22 }} />
        <span className="ui-skeleton" style={{ display: "block", height: 240, marginTop: 32 }} />
      </main>
    );
  }

  if (!challenge) {
    return (
      <main className="challenge-room shell">
        <a className="challenge-back" href="/challenges">
          <ArrowLeft /> All challenges
        </a>
        <section className="achievement-panel certificate-empty">
          <span className="mono-label">CHALLENGE NOT FOUND</span>
          <h1>This challenge is not on the board.</h1>
          <p>The link may be old, or your cohort has not opened it yet.</p>
          <a className="ui-button ui-button--primary" href="/challenges">
            Back to challenges <ArrowRight />
          </a>
        </section>
      </main>
    );
  }

  const phaseLabel =
    phase === "open" ? "OPEN NOW" : phase === "upcoming" ? "UPCOMING" : "CLOSED";
  const tied = mine ? ranked.filter(row => row.rank === mine.rank).length > 1 : false;

  return (
    <main className="challenge-room shell">
      <a className="challenge-back" href="/challenges">
        <ArrowLeft /> All challenges
      </a>

      <div className="challenge-room-head">
        <div>
          <span className="mono-label">TEAM CHALLENGE // {phaseLabel}</span>
          <h1>{challenge.name}</h1>
          <p>{challenge.instructions}</p>
          <div className="challenge-meta-row">
            <span className="mono-label">{challengeWindow(challenge)}</span>
            <span className="mono-label">
              {challenge.teams.length} {challenge.teams.length === 1 ? "SQUAD" : "SQUADS"}
            </span>
            <span className="mono-label">
              {TEAM_MIN}–{TEAM_MAX} PER SQUAD
            </span>
          </div>
        </div>
        <div className={`challenge-clock is-${phase}`}>
          <span className="mono-label">
            {phase === "open" ? "CLOSES" : phase === "upcoming" ? "STARTS" : "WINDOW CLOSED"}
          </span>
          <strong>
            {phase === "open"
              ? deadlineLabel(challenge.ends_at, clock)
              : phase === "upcoming"
                ? startsLabel(challenge.starts_at, clock)
                : "Final"}
          </strong>
          {myTeam ? <small>Your squad: {myTeam.name}</small> : <small>No squad yet</small>}
        </div>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {live
              ? "The challenge service is not switched on, so squads and submissions are stored on this device. The board is a local sample."
              : "This preview runs the full flow against sample squads. Nothing is sent to a server."}
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="form-error challenge-alert" role="alert">
          <AlertTriangle /> {error}
        </p>
      ) : null}

      {notice ? (
        <p className="check-feedback is-correct challenge-alert" role="status">
          {notice}
        </p>
      ) : null}

      <div className="challenge-room-grid">
        <div className="challenge-room-main">
          {phase === "closed" ? (
            <section className="achievement-panel">
              <div className="panel-heading">
                <div>
                  <span className="mono-label">RESULTS</span>
                  <h2>How the board finished</h2>
                </div>
                <span className="mono-label">{ranked.length} SQUADS SCORED</span>
              </div>

              {ranked.length > 0 ? (
                <div className="challenge-awards">
                  {ranked.slice(0, 3).map(row => (
                    <article
                      className={`challenge-award is-${row.rank} ${
                        row.team.id === challenge.my_team ? "is-you" : ""
                      }`}
                      key={row.team.id}
                    >
                      <span className="mono-label">{resultLabel(row.rank)}</span>
                      <strong>{row.team.name}</strong>
                      <span className="challenge-award-score">{row.team.score} pts</span>
                      <small>{row.team.members} members</small>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="panel-muted">No squads were scored in this window.</p>
              )}

              {mine ? (
                <div className={`challenge-mine is-${mine.rank}`}>
                  <Award />
                  <div>
                    <strong>
                      Your squad finished {tied ? "joint " : ""}
                      {ordinal(mine.rank)} of {ranked.length}
                    </strong>
                    <p>
                      {resultLabel(mine.rank)} · {mine.team.score} points
                      {mine.team.submission
                        ? ` · submitted ${timestamp(mine.team.submission.submitted_at)}`
                        : " · no submission was recorded"}
                    </p>
                  </div>
                </div>
              ) : null}

              {challenge.judge_note ? (
                <p className="challenge-judge-note">{challenge.judge_note}</p>
              ) : null}
            </section>
          ) : phase === "upcoming" ? (
            <section className="achievement-panel challenge-locked">
              <Lock />
              <div>
                <span className="mono-label">NOT OPEN YET</span>
                <h2>Squad formation opens when the window starts</h2>
                <p>
                  {startsLabel(challenge.starts_at, clock)}. You can read the rules and rubric now;
                  the roster locks once the challenge opens.
                </p>
              </div>
            </section>
          ) : myTeam ? (
            <>
              <section className="achievement-panel">
                <div className="challenge-squad">
                  <div>
                    <span className="mono-label">YOUR SQUAD</span>
                    <h2>{myTeam.name}</h2>
                    <p>
                      {myTeam.members} members
                      {mine
                        ? ` · ${tied ? "joint " : ""}${ordinal(mine.rank)} of ${ranked.length}`
                        : " · waiting for the first score"}
                    </p>
                  </div>
                  <div className="challenge-squad-score">
                    <strong>{myTeam.score}</strong>
                    <span>points</span>
                  </div>
                </div>
                {mine && mine.behind > 0 ? (
                  <p className="leaderboard-note">
                    {mine.behind} points behind the leader. Scores update as mentors review
                    submissions.
                  </p>
                ) : null}
              </section>

              <section className="achievement-panel">
                <div className="panel-heading">
                  <div>
                    <span className="mono-label">SUBMISSION</span>
                    <h2>{myTeam.submission ? "Replace your work" : "Send your work"}</h2>
                  </div>
                  <span className="mono-label">
                    {myTeam.submission ? "RESUBMIT UNTIL THE DEADLINE" : "ONE PER SQUAD"}
                  </span>
                </div>

                {myTeam.submission ? (
                  <div className="challenge-submission">
                    <div>
                      <span className="mono-label">
                        SUBMITTED {timestamp(myTeam.submission.submitted_at)}
                      </span>
                      <a
                        href={myTeam.submission.repo_url}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {myTeam.submission.repo_url}
                      </a>
                      {myTeam.submission.writeup ? <p>{myTeam.submission.writeup}</p> : null}
                    </div>
                    <Check />
                  </div>
                ) : null}

                <form className="challenge-form" onSubmit={submitWork}>
                  <label>
                    Repository URL
                    <input
                      value={repoUrl}
                      onChange={event => setRepoUrl(event.target.value)}
                      placeholder="https://github.com/your-squad/challenge"
                      inputMode="url"
                      required
                    />
                  </label>
                  <label>
                    Write-up <span className="mono-label">OPTIONAL</span>
                    <textarea
                      value={writeup}
                      onChange={event => setWriteup(event.target.value)}
                      placeholder="What you built, what broke, and the trade-off you would take back."
                      rows={4}
                    />
                  </label>
                  <p className="field-hint">
                    One repository per squad. The last save before the deadline counts; mentors may
                    ask for a short demo call.
                  </p>
                  {repoProblem(repoUrl) && repoUrl.trim() ? (
                    <p className="form-error">{repoProblem(repoUrl)}</p>
                  ) : null}
                  <div className="challenge-form-actions">
                    <button type="submit" className="ui-button ui-button--primary" disabled={busy}>
                      {busy
                        ? "Saving…"
                        : myTeam.submission
                          ? "Replace submission"
                          : "Submit work"}{" "}
                      <ArrowRight />
                    </button>
                    <span className="field-hint challenge-deadline">
                      <Clock /> {deadlineLabel(challenge.ends_at, clock)}
                    </span>
                  </div>
                </form>
              </section>
            </>
          ) : (
            <section className="achievement-panel">
              <div className="panel-heading">
                <div>
                  <span className="mono-label">SQUAD FORMATION</span>
                  <h2>Three to five learners</h2>
                </div>
                <span className="mono-label">
                  {squadSize} OF {TEAM_MAX}
                </span>
              </div>
              <p className="leaderboard-note">
                Name the squad and list your teammates. You are already on the roster as{" "}
                <strong>{yourEmail}</strong>. Every teammate has to accept before the window
                closes.
              </p>
              <form className="challenge-form" onSubmit={createTeam}>
                <label>
                  Squad name
                  <input
                    value={teamName}
                    onChange={event => setTeamName(event.target.value)}
                    placeholder="e.g. Packet Pirates"
                    required
                  />
                  {teamNameProblem(teamName) && teamName ? (
                    <span className="field-hint">{teamNameProblem(teamName)}</span>
                  ) : null}
                </label>
                <label>
                  Teammates <span className="mono-label">EMAILS, COMMA SEPARATED</span>
                  <input
                    value={mates}
                    onChange={event => setMates(event.target.value)}
                    placeholder="kofi@example.com, efua@example.com"
                  />
                </label>
                <p className="field-hint">
                  {mateList.length} teammate{mateList.length === 1 ? "" : "s"} added. Squads need{" "}
                  {TEAM_MIN} to {TEAM_MAX} learners including you.
                </p>
                {rosterProblem(squadSize) && mates ? (
                  <p className="field-hint">{rosterProblem(squadSize)}</p>
                ) : null}
                <div className="challenge-form-actions">
                  <button type="submit" className="ui-button ui-button--primary" disabled={busy}>
                    {busy ? "Creating…" : "Create squad"} <ArrowRight />
                  </button>
                  <span className="field-hint challenge-deadline">
                    <Clock /> {deadlineLabel(challenge.ends_at, clock)}
                  </span>
                </div>
              </form>
            </section>
          )}

          <section className="achievement-panel">
            <div className="panel-heading">
              <div>
                <span className="mono-label">SCOREBOARD</span>
                <h2>{phase === "closed" ? "Final standings" : "Live standings"}</h2>
              </div>
              <span className="mono-label">
                {phase === "closed" ? "SIGNED OFF" : "PROVISIONAL"}
              </span>
            </div>

            {ranked.length > 0 ? (
              <ol className="challenge-standings">
                {ranked.map(row => (
                  <li
                    className={row.team.id === challenge.my_team ? "is-you" : ""}
                    key={row.team.id}
                  >
                    <span className="challenge-rank">{String(row.rank).padStart(2, "0")}</span>
                    <div>
                      <strong>
                        {row.team.name}
                        {row.team.id === challenge.my_team ? <em> YOUR SQUAD</em> : null}
                      </strong>
                      <small>
                        {row.team.members} members ·{" "}
                        {row.team.submission ? "submitted" : "no submission yet"}
                      </small>
                    </div>
                    <div className="challenge-points">
                      <strong>{row.team.score}</strong>
                      <small>
                        {row.rank === 1
                          ? "leader"
                          : `${row.behind} point${row.behind === 1 ? "" : "s"} behind`}
                      </small>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="panel-muted">No squads yet. Form the first one.</p>
            )}
          </section>
        </div>

        <aside className="challenge-room-side">
          <section className="achievement-panel">
            <div className="panel-heading">
              <div>
                <span className="mono-label">RULES</span>
                <h2>What counts</h2>
              </div>
            </div>
            <ul className="challenge-rules">
              {challenge.rules.map(rule => (
                <li key={rule}>
                  <Check /> {rule}
                </li>
              ))}
            </ul>
          </section>

          <section className="achievement-panel">
            <div className="panel-heading">
              <div>
                <span className="mono-label">RUBRIC</span>
                <h2>How points land</h2>
              </div>
              <span className="mono-label">
                {challenge.rubric.reduce((total, item) => total + item.points, 0)} PTS
              </span>
            </div>
            <div className="challenge-rubric">
              {challenge.rubric.map(item => (
                <div key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.points}</strong>
                  <span className="challenge-rubric-bar">
                    <span
                      style={{
                        width: `${
                          item.points /
                          Math.max(
                            1,
                            challenge.rubric.reduce((total, entry) => total + entry.points, 0),
                          ) *
                          100
                        }%`,
                      }}
                    />
                  </span>
                </div>
              ))}
            </div>
            {phase !== "closed" && challenge.judge_note ? (
              <p className="leaderboard-note">{challenge.judge_note}</p>
            ) : null}
          </section>
        </aside>
      </div>
    </main>
  );
}
