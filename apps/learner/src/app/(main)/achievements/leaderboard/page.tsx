"use client";
/*
 * Cohort leaderboard (§7.4): weekly XP, resets on Monday, opt-in. Learners always see their
 * own position and the 2 people above and below; anyone opted out sees only their own rank.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { Card, ErrorState, Skeleton, Switch, cn, useT } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useCurrentTrack } from "@/lib/use-track";

type Row = { rank: number; name: string; xp: number; me: boolean };

function Rows({ rows, label }: { rows: Row[]; label: string }) {
  const t = useT();
  return (
    <ol aria-label={label} className="flex flex-col gap-1">
      {rows.map((r) => (
        <li
          key={`${r.rank}-${r.name}`}
          aria-current={r.me ? "true" : undefined}
          className={cn("flex min-h-touch items-center gap-3 rounded-input border-2 px-3 text-small", r.me ? "border-ink bg-brand-secondary/30 font-semibold" : "border-transparent")}
        >
          <span className="w-8 text-right font-semibold">#{r.rank}</span>
          <span className="min-w-0 flex-1 truncate">
            {r.name}
            {r.me && ` (${t("leaderboard.you")})`}
          </span>
          <span className="font-semibold">{t("shell.xp", { n: r.xp })}</span>
        </li>
      ))}
    </ol>
  );
}

export default function LeaderboardPage() {
  const t = useT();
  const qc = useQueryClient();
  const { enrollment } = useCurrentTrack();
  const cohortId = enrollment?.cohort_id ?? "";
  const q = useQuery({ queryKey: qk.leaderboard(cohortId), queryFn: () => api.leaderboard(cohortId), enabled: !!cohortId });
  const optIn = useMutation({
    mutationFn: (v: boolean) => api.updateMe({ leaderboard_opt_in: v }),
    onSuccess: (m) => {
      qc.setQueryData(qk.me, m);
      void qc.invalidateQueries({ queryKey: qk.leaderboard(cohortId) });
    },
  });

  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-64 w-full" />;
  const b = q.data;
  const inTop = b.top.some((r) => r.me);

  return (
    <>
      <Card className="flex flex-col gap-2 p-5">
        <h2 className="flex items-center gap-2 text-h2">
          <Trophy className="h-5 w-5 text-brand-primary" aria-hidden /> {b.cohort_name}
        </h2>
        <p className="text-small text-fg-muted">{t("leaderboard.week", { date: formatDate(b.week_starts, { day: "numeric", month: "short" }) })}</p>
        <Switch id="lb-opt" label={t("leaderboard.optIn")} checked={b.opted_in} onChange={(v) => optIn.mutate(v)} />
        <p className="text-caption text-fg-muted">{t("leaderboard.optHint")}</p>
        {optIn.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(optIn.error)}</p>}
      </Card>

      {b.opted_in ? (
        <div className={cn("grid gap-4", b.top.length > 0 && "md:grid-cols-2")}>
          {b.top.length > 0 && (
            <Card className="flex flex-col gap-2 p-5">
              <h2 className="text-h3">{t("leaderboard.top")}</h2>
              <Rows rows={b.top} label={t("leaderboard.top")} />
            </Card>
          )}
          <Card className="flex flex-col gap-2 p-5">
            <h2 className="text-h3">{t("leaderboard.around")}</h2>
            <Rows rows={b.around} label={t("leaderboard.around")} />
            {inTop && <p className="text-caption text-fg-muted">{t("leaderboard.inTop")}</p>}
          </Card>
        </div>
      ) : (
        <Card className="flex flex-col gap-1 p-5">
          <p className="text-h1">#{b.me.rank}</p>
          <p className="text-small">{b.size > 0 ? t("leaderboard.ownRank", { n: b.size, xp: b.me.xp }) : t("leaderboard.ownRankNoSize", { xp: b.me.xp })}</p>
          <p className="text-caption text-fg-muted">{t("leaderboard.privateNote")}</p>
        </Card>
      )}
    </>
  );
}
