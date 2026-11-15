import LabWorkspace from "../../../components/LabWorkspace";

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LabPage({
  params,
  searchParams,
}: {
  params: Promise<{ labId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { labId } = await params;
  const query = await searchParams;

  return (
    <LabWorkspace
      unitId={labId}
      trackSlug={single(query.track)}
      moduleSlug={single(query.module)}
      enrollmentId={single(query.enrollment)}
      labTypeHint={single(query.type)}
    />
  );
}
