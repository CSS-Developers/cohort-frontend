"use client";
import { CheckCircle2, CircleDot, Eye, PencilLine } from "lucide-react";
import { Chip, useT, type Tone } from "@cohort/ui";
import type { ContentStatus } from "@cohort/api-client";

const map: Record<ContentStatus, { tone: Tone; icon: typeof CheckCircle2 }> = {
  draft: { tone: "neutral", icon: PencilLine },
  in_review: { tone: "warning", icon: Eye },
  approved: { tone: "info", icon: CircleDot },
  published: { tone: "success", icon: CheckCircle2 },
};

export function ContentStatusChip({ status }: { status: ContentStatus }) {
  const t = useT();
  const { tone, icon: Icon } = map[status];
  return (
    <Chip tone={tone} icon={<Icon className="h-3 w-3" aria-hidden />}>
      {t(`cms.status.${status}`)}
    </Chip>
  );
}
