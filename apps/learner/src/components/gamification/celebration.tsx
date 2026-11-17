"use client";
/*
 * Badge and level-up celebration overlay (§18.4). Short (§18.3: celebrations up to 1.2s),
 * still for reduced motion and data saver, and dismissible.
 */
import * as React from "react";
import { Button, Kobi, useT, type KobiPose } from "@cohort/ui";

export function Celebration({ title, body, pose = "well-done", onClose }: { title: string; body: string; pose?: KobiPose; onClose: () => void }) {
  const t = useT();
  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="celebrate-h" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="celebrate-pop relative flex max-w-sm flex-col items-center gap-3 overflow-hidden rounded-card border-2 border-ink bg-surface-raised p-6 text-center">
        <span aria-hidden className="confetti" />
        <Kobi pose={pose} size={128} decorative />
        <h2 id="celebrate-h" className="text-h1">
          {title}
        </h2>
        <p className="text-small">{body}</p>
        <Button ref={ref} onClick={onClose}>
          {t("achievements.nice")}
        </Button>
      </div>
    </div>
  );
}
