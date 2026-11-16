import LearnerShell from "../../../components/LearnerShell";
import AuthoringDesk from "../../../components/AuthoringDesk";
import { ArrowRight, Check, Clock, ShieldCheck } from "../../../components/Icons";

export const metadata = { title: "Authoring desk" };

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">PUBLISH GATE</span>
      <strong className="rail-status">DRAFT → REVIEW → APPROVED</strong>
      <p>
        A second author must approve before publishing. Publishing a new version never changes what
        a learner mid-unit started; they keep the version they were given.
      </p>
      <a href="/admin">
        Admin console <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">WHAT EVERY DRAFT NEEDS</span>
      <div className="rail-checks">
        <span>
          <Check /> Structured JSON blocks, never raw HTML
        </span>
        <span>
          <Check /> 1–2 check questions per lesson
        </span>
        <span>
          <ShieldCheck /> A passing solution run for practice tasks
        </span>
        <span>
          <Clock /> Original-question confirmation for items
        </span>
      </div>
    </div>
    <div className="rail-card">
      <span className="mono-label">COVERAGE</span>
      <p>
        The objective grid counts only current published content. Gaps and missing categories are
        shown so an exam cannot ask what nothing teaches.
      </p>
    </div>
  </>
);

export default function AuthoringPage() {
  return (
    <LearnerShell rail={rail}>
      <AuthoringDesk />
    </LearnerShell>
  );
}
