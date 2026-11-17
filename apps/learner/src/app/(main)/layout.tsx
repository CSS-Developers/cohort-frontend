import { AppShell } from "@/components/shell/app-shell";
import { RequireSession } from "@/lib/session";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession>
      <AppShell>{children}</AppShell>
    </RequireSession>
  );
}
