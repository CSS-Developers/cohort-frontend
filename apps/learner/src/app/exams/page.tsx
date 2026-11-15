import LearnerShell from "../../components/LearnerShell";
import ExamCatalogue from "../../components/ExamCatalogue";
import { ArrowRight, CircleDot } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">EXAM POLICY</span>
      <strong className="rail-status">SERVER-TIMED</strong>
      <p>Every answer saves to the server. Time keeps running if you close the tab.</p>
      <a href="/readiness">
        Readiness gate <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">BEFORE CERTIFICATION</span>
      <div className="rail-checks">
        <span>
          <CircleDot /> Two mocks at 85%+
        </span>
        <span>
          <CircleDot /> All projects approved
        </span>
        <span>
          <CircleDot /> Identity check approved
        </span>
      </div>
      <a href="/projects">
        Review projects <ArrowRight />
      </a>
    </div>
  </>
);

export default function ExamsPage() {
  return (
    <LearnerShell rail={rail}>
      <ExamCatalogue />
    </LearnerShell>
  );
}
