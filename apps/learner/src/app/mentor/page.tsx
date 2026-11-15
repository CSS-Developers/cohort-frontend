import LearnerShell from "../../components/LearnerShell";
import MentorConsole from "../../components/MentorConsole";
import { ArrowRight, Check, Clock, ShieldCheck } from "../../components/Icons";

export const metadata = { title: "Mentor review" };

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">SERVICE LEVEL</span>
      <strong className="rail-status">5 DAYS, FIRST LOOK</strong>
      <p>
        Every assigned submission gets a first review inside five days. Anything older is flagged at
        the top of the queue so it cannot quietly rot.
      </p>
      <a href="/projects">
        See the learner side <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">RULES THAT BIND YOU</span>
      <div className="rail-checks">
        <span>
          <Check /> Score every criterion inside its bounds
        </span>
        <span>
          <Check /> Written feedback for both outcomes
        </span>
        <span>
          <ShieldCheck /> One in ten approvals is second-reviewed
        </span>
        <span>
          <Clock /> Reviews never count as learner activity
        </span>
      </div>
    </div>
    <div className="rail-card">
      <span className="mono-label">DISAGREEMENT</span>
      <p>
        On a second review, requesting changes after a first approval flags the submission for an
        admin. Both reviews stay immutable.
      </p>
    </div>
  </>
);

export default function MentorPage() {
  return (
    <LearnerShell rail={rail}>
      <MentorConsole />
    </LearnerShell>
  );
}
