import LearnerShell from "../../components/LearnerShell";
import GamificationBoard from "../../components/GamificationBoard";
import { ArrowRight, CircleDot } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">REAL LEARNING ONLY</span>
      <strong className="rail-status">NO LOGIN XP</strong>
      <p>
        XP comes from completed lessons, passed practice, finished labs, approved projects and mock
        exams. Page views and watch time earn nothing.
      </p>
      <a href="/dashboard">
        Continue learning <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">WHERE YOU STAND</span>
      <div className="rail-checks">
        <span>
          <CircleDot /> Rank shows your two neighbours
        </span>
        <span>
          <CircleDot /> Weekly board resets Monday
        </span>
        <span>
          <CircleDot /> Opt out and keep your XP
        </span>
      </div>
      <a href="#challenges">
        Team challenges <ArrowRight />
      </a>
    </div>
  </>
);

export default function AchievementsPage() {
  return (
    <LearnerShell rail={rail}>
      <GamificationBoard />
    </LearnerShell>
  );
}
