"use client";
/*
 * Wide-screen side panels for a lesson (Build Mode). The reading column stays at 720px so lines stay
 * easy to read; the space either side does work instead of sitting empty.
 *   Left (xl+):  this module's steps, with the current unit highlighted.
 *   Right (lg+): the lesson's sections with the one being read highlighted, reading progress,
 *                checkpoint status with a jump link, and a way to ask for help.
 * Both are sticky under the focus header and hidden on smaller screens, where nothing changes.
 */
import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, Lock, MessagesSquare, Play } from "lucide-react";
import type { UnitDetail } from "@cohort/api-client";
import { cn, MonoLabel, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { unitIcon } from "./status";
import { headingId } from "./blocks";

export function ModuleSteps({ unit }: { unit: UnitDetail }) {
  const t = useT();
  const outline = useQuery({ queryKey: qk.outline(unit.level_id), queryFn: () => api.getLevelOutline(unit.level_id) });
  const mod = outline.data?.modules.find((m) => m.id === unit.module_id);
  if (!mod) return null;
  return (
    <nav aria-label={t("lesson.moduleSteps")} className="flex flex-col gap-3">
      <div>
        <MonoLabel>{t("lesson.moduleSteps")}</MonoLabel>
        <p className="mt-1 text-small font-semibold leading-snug">{mod.title}</p>
      </div>
      <ol className="flex flex-col gap-0.5">
        {mod.units.map((u, i) => {
          const Icon = unitIcon[u.type];
          const here = u.id === unit.id;
          const done = u.status === "completed";
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-input",
                  here ? "bg-brand-primary text-brand-on" : done ? "bg-status-success/10 text-status-success" : "bg-fg/[0.06] text-fg-muted",
                )}
              >
                {done && !here ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : u.locked ? <Lock className="h-3 w-3" /> : <Icon className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-small", here ? "font-semibold text-fg" : u.locked ? "text-fg-muted" : "text-fg")}>{u.title}</span>
                <span className="font-mono text-caption text-fg-muted">
                  {String(i + 1).padStart(2, "0")} · {u.minutes} min
                </span>
              </span>
            </>
          );
          const cls = cn("flex min-h-touch items-center gap-2.5 rounded-tile px-2 py-1.5", here && "bg-brand-primary/10");
          return (
            <li key={u.id}>
              {u.locked || here ? (
                <span className={cls} aria-current={here ? "step" : undefined}>
                  {body}
                  {u.locked && <span className="sr-only">{t("common.locked")}</span>}
                </span>
              ) : (
                <Link href={`/units/${u.id}`} className={cn(cls, "transition-colors hover:bg-fg/[0.05]")}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Scroll progress through one element, 0–100. */
function useReadProgress(ref: React.RefObject<HTMLElement | null>) {
  const [pct, setPct] = React.useState(0);
  React.useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setPct(total <= 0 ? 100 : Math.round(Math.min(1, Math.max(0, -r.top / total)) * 100));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref]);
  return pct;
}

/** The heading currently being read: the last one above the upper third of the screen. */
function useActiveHeading(ids: string[]) {
  const [active, setActive] = React.useState<string | null>(ids[0] ?? null);
  React.useEffect(() => {
    if (ids.length === 0) return;
    const on = () => {
      let cur = ids[0]!;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight / 3) cur = id;
      }
      setActive(cur);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [ids]);
  return active;
}

export function LessonGuide({
  unit,
  articleRef,
  answered,
  done,
}: {
  unit: UnitDetail;
  articleRef: React.RefObject<HTMLElement | null>;
  answered: number;
  done: boolean;
}) {
  const t = useT();
  const pct = useReadProgress(articleRef);
  const heads = React.useMemo(
    () => unit.blocks.flatMap((b) => (b.type === "heading" ? [{ id: headingId(b.text), text: b.text, level: b.level }] : [])),
    [unit.blocks],
  );
  const ids = React.useMemo(() => heads.map((h) => h.id), [heads]);
  const active = useActiveHeading(ids);
  const qs = unit.check_questions.length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex items-baseline justify-between">
          <MonoLabel>{t("lesson.readProgress")}</MonoLabel>
          <span className="font-mono text-caption font-semibold text-fg">{pct}%</span>
        </div>
        <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-fg/[0.08]">
          <div className="h-full rounded-full bg-brand-primary transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {heads.length > 0 && (
        <nav aria-label={t("lesson.onThisPage")}>
          <MonoLabel>{t("lesson.onThisPage")}</MonoLabel>
          <ol className="mt-2 flex flex-col">
            {heads.map((h) => {
              const on = h.id === active;
              return (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    aria-current={on ? "location" : undefined}
                    className={cn(
                      "relative flex min-h-[36px] items-center rounded-input py-1 pr-2 text-small transition-colors",
                      h.level === 3 ? "pl-6" : "pl-3",
                      on ? "font-semibold text-fg before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-primary" : "text-fg-muted hover:text-fg",
                    )}
                  >
                    {h.text}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      {qs > 0 && (
        <div className="rounded-card bg-surface-raised p-4 shadow-card">
          <MonoLabel>{t("lesson.checkLabel")}</MonoLabel>
          <p className="mt-1 text-small font-semibold">{done ? t("lesson.consoleAllPass") : t("lesson.answeredCount", { n: answered, total: qs })}</p>
          <div aria-hidden className="mt-3 flex gap-1">
            {Array.from({ length: qs }, (_, i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors", done ? "bg-status-success" : i < answered ? "bg-brand-primary" : "bg-fg/[0.08]")} />
            ))}
          </div>
          {!done && (
            <a href="#check-h" className="mt-3 inline-flex min-h-touch items-center gap-1.5 text-small font-semibold text-brand-primary hover:underline">
              <Play className="h-3.5 w-3.5" aria-hidden /> {t("lesson.checkpointJump")}
            </a>
          )}
        </div>
      )}

      <Link href={`/community/m/${unit.module_id}`} className="group flex items-start gap-3 rounded-card bg-fg/[0.04] p-4 transition-colors hover:bg-fg/[0.07]">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-hue-coral/15 text-hue-coral">
          <MessagesSquare className="h-4 w-4" />
        </span>
        <span>
          <span className="block text-small font-semibold">{t("lesson.stuck")}</span>
          <span className="block text-caption text-fg-muted group-hover:text-fg">{t("lesson.askDiscussion")}</span>
        </span>
      </Link>
    </div>
  );
}
