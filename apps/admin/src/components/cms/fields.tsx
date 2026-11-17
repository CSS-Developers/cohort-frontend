"use client";
import * as React from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { IconButton, cn, useT } from "@cohort/ui";

export const mono = "font-mono text-code";

/** Small row controls for ordered lists (blocks, tests, options). */
export function RowControls({
  index,
  count,
  onMove,
  onDelete,
  label,
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onDelete: (i: number) => void;
  label: string;
}) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center">
      <IconButton label={`${t("common.moveUp")}: ${label}`} disabled={index === 0} onClick={() => onMove(index, index - 1)} className="disabled:opacity-30">
        <ArrowUp className="h-4 w-4" aria-hidden />
      </IconButton>
      <IconButton label={`${t("common.moveDown")}: ${label}`} disabled={index === count - 1} onClick={() => onMove(index, index + 1)} className="disabled:opacity-30">
        <ArrowDown className="h-4 w-4" aria-hidden />
      </IconButton>
      <IconButton label={`${t("common.delete")}: ${label}`} onClick={() => onDelete(index)} className="text-status-danger">
        <Trash2 className="h-4 w-4" aria-hidden />
      </IconButton>
    </div>
  );
}

export function move<T>(arr: T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

export function Section({ title, children, className, action }: { title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3 rounded-card border-2 border-ink bg-surface-raised p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="text-h3">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
