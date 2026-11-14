import LearnerShell from "../../components/LearnerShell";
import { ArrowLeft, ArrowRight, Check, CircleDot } from "../../components/Icons";

const domains = [
  { name: "Web foundations", score: 86, tone: "ready" },
  { name: "React and TypeScript", score: 64, tone: "building" },
  { name: "APIs and databases", score: 48, tone: "building" },
  { name: "Testing and delivery", score: 31, tone: "start" },
];

const gates = [
  ["Complete the foundation track", "6 of 8 modules complete", false],
  ["Submit two reviewed projects", "1 of 2 approved", false],
  ["Pass a mock exam at 85%+", "Best score: 78%", false],
  ["Confirm your exam plan", "Choose a target date", true],
];

export default function ReadinessPage() {
  return (
    <LearnerShell rail={
      <>
        <div className="rail-card">
          <span className="mono-label">NEXT BEST ACTION</span>
          <strong className="rail-status">PRACTISE</strong>
          <p>Close the API data-modelling gap with one focused lesson.</p>
          <a href="/learn/software-engineering/apis-and-databases/data-modelling">Start practice <ArrowRight /></a>
        </div>
        <div className="rail-card">
          <span className="mono-label">LAST MOCK</span>
          <strong className="rail-number">78<span>%</span></strong>
          <p>7 points from the ready threshold.</p>
        </div>
      </>
    }>
      <div className="readiness-page">
        <a className="back-link" href="/dashboard"><ArrowLeft /> Dashboard</a>
        <div className="readiness-heading">
          <div>
            <span className="mono-label">CERTIFICATION // READINESS</span>
            <h1>Make readiness<br /><span>visible.</span></h1>
            <p>Know what is strong, what needs practice, and the next step toward your exam.</p>
          </div>
          <div className="readiness-score">
            <span className="mono-label">OVERALL READINESS</span>
            <strong>68<span>%</span></strong>
            <small>Building confidence</small>
          </div>
        </div>

        <section className="readiness-panel">
          <div className="panel-heading">
            <div><span className="mono-label">DOMAIN MASTERY</span><h2>Progress by skill area</h2></div>
            <span className="mono-label">TARGET // 85%</span>
          </div>
          <div className="domain-list">
            {domains.map(domain => <div className="domain-row" key={domain.name}>
              <div className="domain-label"><strong>{domain.name}</strong><span>{domain.score >= 80 ? "Ready" : domain.score >= 50 ? "Building" : "Start here"}</span></div>
              <div className="domain-bar"><span className={`domain-bar-fill is-${domain.tone}`} style={{ width: `${domain.score}%` }} /></div>
              <strong className="domain-score">{domain.score}%</strong>
            </div>)}
          </div>
        </section>

        <div className="readiness-grid">
          <section className="readiness-panel">
            <div className="panel-heading"><div><span className="mono-label">READINESS GATES</span><h2>Almost there</h2></div><span className="mono-label">2/4 COMPLETE</span></div>
            <div className="gate-list">{gates.map(([title, detail, pending]) => <div className={`gate-row ${pending ? "is-pending" : ""}`} key={title as string}>
              <span className="gate-icon">{pending ? <CircleDot /> : <Check />}</span>
              <div><strong>{title}</strong><small>{detail}</small></div>
              {pending && <ArrowRight />}
            </div>)}</div>
          </section>
          <section className="readiness-panel">
            <div className="panel-heading"><div><span className="mono-label">MOCK EXAMS</span><h2>Recent attempts</h2></div><a href="/readiness">View all <ArrowRight /></a></div>
            <div className="mock-history"><div><span>12 Nov</span><strong>78%</strong><small>Needs practice</small></div><div><span>28 Oct</span><strong>71%</strong><small>Needs practice</small></div><div><span>14 Oct</span><strong>64%</strong><small>Keep building</small></div></div>
            <a className="ui-button ui-button--primary readiness-action" href="/learn/software-engineering/react-typescript/component-thinking">Practise next <ArrowRight /></a>
          </section>
        </div>
      </div>
    </LearnerShell>
  );
}
