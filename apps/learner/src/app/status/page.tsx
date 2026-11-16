import PublicShell from "../../components/PublicShell";
import StatusBoard from "../../components/StatusBoard";

export const metadata = { title: "System status" };

export default function StatusPage() {
  return (
    <PublicShell>
      <StatusBoard />
    </PublicShell>
  );
}
