import LearnerShell from "../../components/LearnerShell";
import NotificationCenter from "../../components/NotificationCenter";
import { ArrowRight, Lock } from "../../components/Icons";

const rail = (
  <>
    <div className="rail-card">
      <span className="mono-label">NOT SWITCHABLE</span>
      <div className="rail-checks">
        <span>
          <Lock /> Access warnings
        </span>
        <span>
          <Lock /> Payment receipts
        </span>
        <span>
          <Lock /> Exam-day messages
        </span>
      </div>
      <p>These always get through, even during quiet hours.</p>
    </div>
    <div className="rail-card">
      <span className="mono-label">QUIET HOURS</span>
      <strong className="rail-status">21:00 – 07:00</strong>
      <p>
        No WhatsApp, SMS or push in that window. In-app messages still arrive, and exam-day messages
        ignore it.
      </p>
      <a href="/settings">
        Account settings <ArrowRight />
      </a>
    </div>
  </>
);

export default function NotificationsPage() {
  return (
    <LearnerShell rail={rail}>
      <NotificationCenter />
    </LearnerShell>
  );
}
