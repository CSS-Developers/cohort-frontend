import { RequireSession } from "@/lib/session";

export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return <RequireSession>{children}</RequireSession>;
}
