import LearnerShell from "../../components/LearnerShell";
import ProjectCatalogue from "../../components/ProjectCatalogue";
import { ArrowRight, Check, Clock } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">HOW PROJECTS WORK</span>
      <strong className="rail-status">MENTOR REVIEWED</strong>
      <p>
        Submit a public repository, a deployed link and a short write-up. A mentor marks it against
        the brief rubric.
      </p>
      <a href="/learn/software-engineering">
        Find a project in the path <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">SUBMISSION RULES</span>
      <div className="rail-checks">
        <span>
          <Clock /> Review within 3 working days
        </span>
        <span>
          <Check /> Public repo with a README
        </span>
        <span>
          <Check /> Maximum 4 attempts
        </span>
      </div>
      <a href="/achievements">
        See approved work <ArrowRight />
      </a>
    </div>
  </>
);

export default function ProjectsPage() {
  return (
    <LearnerShell rail={rail}>
      <ProjectCatalogue />
    </LearnerShell>
  );
}
