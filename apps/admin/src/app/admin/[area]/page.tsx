"use client";
import { useParams } from "next/navigation";
import { EmptyState } from "@cohort/ui";
import type { AdminArea } from "@cohort/api-client";
import { AdminAreaPage } from "@/components/admin-template";

const AREAS: AdminArea[] = ["users", "access", "cohorts", "exams", "identity", "results", "certificates", "payments", "mentors", "projects", "gamification", "support", "reports", "audit"];

export default function AreaPage() {
  const { area } = useParams<{ area: string }>();
  if (!AREAS.includes(area as AdminArea)) return <EmptyState title="Unknown admin area" />;
  return <AdminAreaPage key={area} area={area as AdminArea} />;
}
