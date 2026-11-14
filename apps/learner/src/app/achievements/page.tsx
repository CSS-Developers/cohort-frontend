import LearnerShell from "../../components/LearnerShell";
import { ArrowLeft, ArrowRight, Check, Lock } from "../../components/Icons";

const badges = [
  ["First commit", "Complete your first practice task", true],
  ["Seven-day signal", "Learn for seven days in a row", true],
  ["Feedback loop", "Receive your first project review", true],
  ["Track finisher", "Complete every unit in a track", false],
  ["Exam ready", "Pass a mock exam at 85%+", false],
  ["Portfolio proof", "Publish three approved projects", false],
];

export default function AchievementsPage() {
  return <LearnerShell rail={<>
    <div className="rail-card"><span className="mono-label">CURRENT STREAK</span><strong className="rail-number">07<span> days</span></strong><p>Keep the signal alive with one session today.</p><a href="/dashboard">Continue learning <ArrowRight /></a></div>
    <div className="rail-card"><span className="mono-label">COHORT RANKING</span><strong className="rail-status">#08</strong><p>Top 20% this week</p><a href="#leaderboard">See leaderboard <ArrowRight /></a></div>
  </>}>
    <div className="achievements-page">
      <a className="back-link" href="/dashboard"><ArrowLeft /> Dashboard</a>
      <div className="achievements-heading"><div><span className="mono-label">PROGRESS // ACHIEVEMENTS</span><h1>Your work<br /><span>adds up.</span></h1><p>Small, consistent practice becomes visible progress. See what you have earned and what is next.</p></div><div className="xp-total"><span className="mono-label">TOTAL XP</span><strong>2,460</strong><div className="xp-progress"><span style={{ width: "72%" }} /></div><small>540 XP to level 5</small></div></div>
      <div className="achievement-stats"><div><span className="mono-label">CURRENT STREAK</span><strong>07 <small>days</small></strong><span>Best: 12 days</span></div><div><span className="mono-label">UNITS COMPLETE</span><strong>08 <small>/ 24</small></strong><span>42% of your track</span></div><div><span className="mono-label">BADGES EARNED</span><strong>03 <small>/ 06</small></strong><span>Keep going</span></div></div>
      <section className="achievement-panel"><div className="panel-heading"><div><span className="mono-label">BADGE CABINET</span><h2>Earned and on the horizon</h2></div><span className="mono-label">03 UNLOCKED</span></div><div className="badge-grid">{badges.map(([title, detail, earned]) => <article className={`badge-tile ${earned ? "is-earned" : "is-locked"}`} key={title as string}><div className="badge-mark">{earned ? <Check /> : <Lock />}</div><strong>{title}</strong><p>{detail}</p><span className="mono-label">{earned ? "EARNED" : "LOCKED"}</span></article>)}</div></section>
      <section className="achievement-panel" id="leaderboard"><div className="panel-heading"><div><span className="mono-label">COHORT // THIS WEEK</span><h2>Leaderboard</h2></div><a href="#leaderboard">Opt out <ArrowRight /></a></div><div className="leaderboard"><div><span>01</span><strong>Kojo Mensah</strong><small>3,240 XP</small></div><div className="is-you"><span>08</span><strong>You <em>AMA</em></strong><small>2,460 XP</small></div><div><span>09</span><strong>Efua Owusu</strong><small>2,410 XP</small></div></div></section>
      <section className="credential-banner"><div><span className="mono-label">CREDENTIALS</span><h2>Ready to share your proof?</h2><p>Your certificates and verified projects belong in one place.</p></div><a className="ui-button ui-button--primary" href="/certificates">View certificates <ArrowRight /></a></section>
    </div>
  </LearnerShell>;
}
