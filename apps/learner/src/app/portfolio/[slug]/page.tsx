import PublicShell from "../../../components/PublicShell";
import PublicPortfolioView from "../../../components/PublicPortfolioView";

export default async function PortfolioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <PublicShell>
      <PublicPortfolioView slug={decodeURIComponent(slug)} />
    </PublicShell>
  );
}
