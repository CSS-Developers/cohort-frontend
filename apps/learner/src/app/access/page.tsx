import LearnerShell from "../../components/LearnerShell";
import AccessCenter from "../../components/AccessCenter";
import { ArrowRight, Check } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">THE RULE</span>
      <strong className="rail-status">3 WARNINGS</strong>
      <p>
        Nobody is locked out without three warnings first, and every lapsed learner has a free way
        back.
      </p>
      <a href="/dashboard">
        Back to dashboard <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">WHAT COUNTS</span>
      <div className="rail-checks">
        <span>
          <Check /> Lessons and practice
        </span>
        <span>
          <Check /> Labs, quizzes, projects
        </span>
        <span>
          <Check /> Mock exams and live sessions
        </span>
      </div>
      <p>Opening a page or watching a video does not count.</p>
    </div>
  </>
);

export default function AccessPage() {
  return (
    <LearnerShell rail={rail}>
      <AccessCenter />
    </LearnerShell>
  );
}
