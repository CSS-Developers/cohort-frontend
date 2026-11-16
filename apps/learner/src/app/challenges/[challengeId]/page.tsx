import LearnerShell from "../../../components/LearnerShell";
import ChallengeRoom from "../../../components/ChallengeRoom";
import { ArrowRight, Award, CircleDot } from "../../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">BEFORE YOU SUBMIT</span>
      <strong className="rail-status">ONE LINK, ONE SQUAD</strong>
      <p>
        The last repository save before the deadline is the one mentors score. A short write-up is
        optional, but it is the tiebreaker when scores are level.
      </p>
      <a href="/challenges">
        All challenges <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">FAIR PLAY</span>
      <div className="rail-checks">
        <span>
          <CircleDot /> Work only from the brief
        </span>
        <span>
          <Award /> Credit third-party assets
        </span>
        <span>
          <CircleDot /> Keep it inside the window
        </span>
      </div>
      <a href="/achievements">
        How XP works <ArrowRight />
      </a>
    </div>
  </>
);

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ challengeId: string }>;
}) {
  const { challengeId } = await params;

  return (
    <LearnerShell rail={rail}>
      <ChallengeRoom challengeId={challengeId} />
    </LearnerShell>
  );
}
