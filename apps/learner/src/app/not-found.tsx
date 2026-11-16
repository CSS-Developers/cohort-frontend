import PublicShell from "../components/PublicShell";
import NotFoundBody from "../components/NotFoundBody";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PublicShell>
      <NotFoundBody />
    </PublicShell>
  );
}
