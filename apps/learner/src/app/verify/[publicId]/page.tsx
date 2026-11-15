import PublicShell from "../../../components/PublicShell";
import CertificateVerify from "../../../components/CertificateVerify";

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return (
    <PublicShell>
      <CertificateVerify publicId={decodeURIComponent(publicId)} />
    </PublicShell>
  );
}
