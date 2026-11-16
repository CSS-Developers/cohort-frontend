import LearnerShell from "../../components/LearnerShell";
import AdminConsole from "../../components/AdminConsole";
import { ArrowRight, Check, Clock, ShieldCheck } from "../../components/Icons";

export const metadata = { title: "Admin console" };

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">STRICTER ACCESS</span>
      <strong className="rail-status">ROLE + MFA + AUDIT</strong>
      <p>
        The admin panel requires the admin role and a two-factor session. Every action needs a
        reason and is written to the audit log, including reads of personal data.
      </p>
      <a href="/security/2fa">
        Two-factor settings <ArrowRight />
      </a>
    </div>
    <div className="rail-card">
      <span className="mono-label">WHAT BELONGS HERE</span>
      <div className="rail-checks">
        <span>
          <Check /> Users, access, cohorts and support
        </span>
        <span>
          <Check /> Exams, certificates and payments
        </span>
        <span>
          <ShieldCheck /> Mentors, gamification and flags
        </span>
        <span>
          <Clock /> Every write names its reason
        </span>
      </div>
    </div>
    <div className="rail-card">
      <span className="mono-label">CONTENT LIVES ELSEWHERE</span>
      <p>
        Lessons, practice tasks, labs and questions are authored in the CMS so second-author
        approval and versioning stay in one place.
      </p>
      <a href="/admin/authoring">
        Open authoring desk <ArrowRight />
      </a>
    </div>
  </>
);

export default function AdminPage() {
  return (
    <LearnerShell rail={rail}>
      <AdminConsole />
    </LearnerShell>
  );
}
