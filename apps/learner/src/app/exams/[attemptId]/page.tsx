import ExamRunner from "../../../components/ExamRunner";

export default async function ExamAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  return <ExamRunner attemptId={attemptId} />;
}
