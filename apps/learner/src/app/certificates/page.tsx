import LearnerShell from "../../components/LearnerShell";
import CertificateBoard from "../../components/CertificateBoard";
import { ArrowRight, Check, ExternalLink } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">HOW CERTIFICATES ISSUE</span>
      <strong className="rail-status">AUTOMATIC</strong>
      <p>
        A level certificate needs every unit complete and every project approved. Exam and track
        certificates add proctored exams and the capstone.
      </p>
      <a href="/readiness">
        Check the readiness gate <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">SHARING</span>
      <div className="rail-checks">
        <span>
          <Check /> Public ID on every certificate
        </span>
        <span>
          <Check /> QR links to the verify page
        </span>
        <span>
          <Check /> LinkedIn and Open Badges
        </span>
      </div>
      <a href="/verify/CHT-SEC-2027-04821">
        See a verification page <ExternalLink />
      </a>
    </div>
  </>
);

export default function CertificatesPage() {
  return (
    <LearnerShell rail={rail}>
      <CertificateBoard />
    </LearnerShell>
  );
}
