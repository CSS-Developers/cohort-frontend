"use client";
/*
 * Access status banner (§6, §19.1 home: "access status banner if at risk or paused").
 * A learner is never locked out without warnings first; every lapsed learner has a free way back.
 * Buttons here are secondary: the home screen's one primary action stays Continue (§17.3 #2).
 */
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, Button, Kobi, ProgressBar, buttonClasses, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "");

export function AccessBanner() {
  const t = useT();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.access, queryFn: api.access });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.access });
    void qc.invalidateQueries({ queryKey: qk.streak });
  };
  const resume = useMutation({ mutationFn: api.resume, onSuccess: refresh });
  const comeback = useMutation({ mutationFn: api.startComeback, onSuccess: refresh });
  const a = q.data;
  if (!a || a.state === "active_free" || a.state === "active_paid") return null;

  const error = resume.error ?? comeback.error;
  return (
    <Card role="region" aria-label={t("access.bannerLabel")} className="flex flex-col gap-3 border-l-[6px] border-l-status-warning sm:flex-row sm:items-center">
      {a.state === "at_risk" && <Kobi pose="concerned" size={64} decorative idle={false} className="hidden sm:inline-block" />}
      {a.state === "paused" && <Kobi pose="resting" size={64} decorative idle={false} className="hidden sm:inline-block" />}
      {(a.state === "lapsed" || a.state === "comeback") && <Kobi pose="hello" size={64} decorative idle={false} className="hidden sm:inline-block" />}
      <div className="min-w-0 flex-1">
        {a.state === "at_risk" && (
          <>
            <p className="text-h3">{t("access.atRiskTitle", { n: a.idle_days })}</p>
            <p className="text-small">{t("access.atRiskBody", { left: a.lapse_after_days - a.idle_days })}</p>
          </>
        )}
        {a.state === "paused" && (
          <>
            <p className="text-h3">{t("access.pausedTitle", { date: fmtDate(a.paused_until) })}</p>
            <p className="text-small">{t("access.pausedBody")}</p>
          </>
        )}
        {a.state === "lapsed" && (
          <>
            <p className="text-h3">{t("access.lapsedTitle")}</p>
            <p className="text-small">{t("access.lapsedBody")}</p>
          </>
        )}
        {a.state === "comeback" && (
          <>
            <p className="text-h3">{t("access.comebackTitle", { done: a.comeback.completed_units, total: a.comeback.required_units })}</p>
            <p className="mb-2 text-small">{t("access.comebackBody", { date: fmtDate(a.comeback.ends_at) })}</p>
            <ProgressBar value={(a.comeback.completed_units / a.comeback.required_units) * 100} label={t("access.comebackTitle", { done: a.comeback.completed_units, total: a.comeback.required_units })} className="max-w-sm" />
          </>
        )}
        {error && <p role="alert" className="mt-1 text-small text-status-danger">{errorMessage(error)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {a.state === "at_risk" && (
          <Link href="/billing" className={buttonClasses("secondary")}>
            {t("access.pauseInstead")}
          </Link>
        )}
        {a.state === "paused" && (
          <Button variant="secondary" loading={resume.isPending} onClick={() => resume.mutate()}>
            {t("access.resumeNow")}
          </Button>
        )}
        {a.state === "lapsed" && a.comeback.available && (
          <Button variant="secondary" loading={comeback.isPending} onClick={() => comeback.mutate()}>
            {t("access.startComeback")}
          </Button>
        )}
        {a.state === "lapsed" && (
          <Link href="/billing" className={buttonClasses("secondary")}>
            {t("access.seePlans")}
          </Link>
        )}
      </div>
    </Card>
  );
}
