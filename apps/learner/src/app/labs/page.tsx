import LearnerShell from "../../components/LearnerShell";
import LabCatalogue from "../../components/LabCatalogue";
import { ArrowRight, Check, Clock } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">HOW LABS WORK</span>
      <strong className="rail-status">PRIVATE SANDBOX</strong>
      <p>
        Each session boots a fresh container or database for you alone. Nothing is shared with
        other learners.
      </p>
      <a href="/learn/software-engineering">
        Find a lab in the path <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">SESSION RULES</span>
      <div className="rail-checks">
        <span>
          <Clock /> 60 minutes per session
        </span>
        <span>
          <Check /> Reset without a penalty
        </span>
        <span>
          <Check /> Checker grades the end state
        </span>
      </div>
      <a href="/exams">
        Performance exams <ArrowRight />
      </a>
    </div>
  </>
);

export default function LabsPage() {
  return (
    <LearnerShell rail={rail}>
      <LabCatalogue />
    </LearnerShell>
  );
}
