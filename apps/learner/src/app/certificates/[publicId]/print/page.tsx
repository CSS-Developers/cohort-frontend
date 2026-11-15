import CertificatePrint from "../../../../components/CertificatePrint";

export default async function CertificatePrintPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <CertificatePrint publicId={decodeURIComponent(publicId)} />;
}
