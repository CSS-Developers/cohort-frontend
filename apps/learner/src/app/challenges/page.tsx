import LearnerShell from "../../components/LearnerShell";
import ChallengesDesk from "../../components/ChallengesDesk";
import { ArrowRight, Award, CircleDot } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">TEAM SIZE</span>
      <strong className="rail-status">3 TO 5 LEARNERS</strong>
      <p>
        Every squad member has to accept the invite. The roster locks when the challenge window
        opens, so sort the team before the start.
      </p>
      <a href="/challenges">
        Browse challenges <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">SCORING</span>
      <div className="rail-checks">
        <span>
          <CircleDot /> One repository per squad
        </span>
        <span>
          <Award /> Scores follow the rubric
        </span>
        <span>
          <CircleDot /> Weekly XP resets Monday
        </span>
      </div>
      <a href="/achievements">
        Your XP and badges <ArrowRight />
      </a>
    </div>
  </>
);

export default function ChallengesPage() {
  return (
    <LearnerShell rail={rail}>
      <ChallengesDesk />
    </LearnerShell>
  );
}
