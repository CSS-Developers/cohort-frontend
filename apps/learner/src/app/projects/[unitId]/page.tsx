import ProjectWorkspace from "../../../components/ProjectWorkspace";

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ unitId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { unitId } = await params;
  const query = await searchParams;

  return <ProjectWorkspace unitId={unitId} enrollmentId={single(query.enrollment)} />;
}
