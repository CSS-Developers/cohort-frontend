import LearnerShell from "../../components/LearnerShell";
import ReadinessPanel from "../../components/ReadinessPanel";
import { ArrowRight, CircleDot } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">HOW THE GATE WORKS</span>
      <strong className="rail-status">COMPUTED, NOT TICKED</strong>
      <p>
        Three conditions: every linked project approved, two passing mocks at least seven days
        apart, and every domain above the floor on the latest mock.
      </p>
      <a href="/projects">
        Open your projects <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">AFTER THE REAL EXAM</span>
      <div className="rail-checks">
        <span>
          <CircleDot /> Report pass or fail
        </span>
        <span>
          <CircleDot /> Upload the score report
        </span>
        <span>
          <CircleDot /> An admin verifies it
        </span>
      </div>
      <a href="/certificates">
        Certificates <ArrowRight />
      </a>
    </div>
  </>
);

export default function ReadinessPage() {
  return (
    <LearnerShell rail={rail}>
      <ReadinessPanel />
    </LearnerShell>
  );
}
