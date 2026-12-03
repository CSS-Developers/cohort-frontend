"use client";
/*
 * Cohort leaderboard (§7.4): weekly XP, resets on Monday, opt-in. Learners always see their
 * own position and the 2 people above and below; anyone opted out sees only their own rank.
 * Build Mode: the learner's rank is the hero (a count-up and a strip showing where they stand),
 * then a podium for the top three and the people around them.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { ErrorState, InverseBand, MonoLabel, Switch, cn, useT, SkeletonRows } from "@cohort/ui";
import { api, errorMessage, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useCurrentTrack } from "@/lib/use-track";
import { CountUp, stagger } from "@/components/motion";

type Row = { rank: number; name: string; xp: number; me: boolean };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

const MEDAL = ["bg-[#FFC233] text-[#0C1220]", "bg-[#C9D1DE] text-[#0C1220]", "bg-[#E2955A] text-[#0C1220]"];

function Avatar({ name, me, className }: { name: string; me?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-input font-mono text-caption font-semibold", me ? "bg-brand-primary text-brand-on" : "bg-fg/[0.08] text-fg-muted", className)}>
      {initials(name)}
    </span>
  );
}

/** Where you stand: one tick per learner, last place on the left and first on the right. */
function Standing({ rank, size }: { rank: number; size: number }) {
  const n = Math.max(size, rank);
  const pos = n > 1 ? (n - rank) / (n - 1) : 1;
  return (
    <div aria-hidden className="w-full">
      <div className="relative h-8">
        <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between">
          {Array.from({ length: Math.min(n, 40) }, (_, i) => (
            <span key={i} className="h-2 w-[3px] rounded-full bg-white/25" />
          ))}
        </div>
        <span className="standing-marker absolute top-0 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-input bg-brand-secondary font-mono text-caption font-semibold text-brand-on-secondary" style={{ left: `${pos * 100}%` }}>
          {rank}
        </span>
      </div>
      <div className="mt-2 flex justify-between font-mono text-caption text-inverse-muted">
        <span>#{n}</span>
        <span className="inline-flex items-center gap-1">
          <Trophy className="h-3.5 w-3.5" /> #1
        </span>
      </div>
    </div>
  );
}

function Podium({ rows }: { rows: Row[] }) {
  const t = useT();
  const order = [rows[1], rows[0], rows[2]].filter(Boolean) as Row[];
  const height = (r: Row) => (r.rank === 1 ? "h-28" : r.rank === 2 ? "h-20" : "h-14");
  return (
    <ol aria-label={t("leaderboard.top")} className="grid grid-cols-3 items-end gap-2 pt-2">
      {order.map((r, i) => (
        <li key={r.rank} aria-current={r.me ? "true" : undefined} className="rise-in flex min-w-0 flex-col items-center gap-2 text-center" style={stagger(i)}>
          <Avatar name={r.name} me={r.me} className={r.rank === 1 ? "h-12 w-12 text-small" : "h-10 w-10"} />
          <span className="w-full truncate text-small font-semibold">
            {r.name}
            {r.me && <span className="text-brand-primary"> · {t("leaderboard.you")}</span>}
          </span>
          <span className="font-mono text-caption text-fg-muted">{r.xp} XP</span>
          <span className={cn("flex w-full items-start justify-center rounded-t-tile pt-2 font-display text-h2 font-bold", height(r), MEDAL[r.rank - 1])}>{r.rank}</span>
        </li>
      ))}
    </ol>
  );
}

function Rows({ rows, label, max }: { rows: Row[]; label: string; max: number }) {
  const t = useT();
  return (
    <ol aria-label={label} className="flex flex-col gap-1">
      {rows.map((r, i) => (
        <li
          key={`${r.rank}-${r.name}`}
          aria-current={r.me ? "true" : undefined}
          className={cn("rise-in flex min-h-[52px] items-center gap-3 rounded-tile px-3", r.me ? "bg-brand-primary/10" : "")}
          style={stagger(i)}
        >
          <span className="w-8 shrink-0 font-mono text-small font-semibold text-fg-muted">#{r.rank}</span>
          <Avatar name={r.name} me={r.me} className="h-8 w-8" />
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate text-small", r.me ? "font-semibold text-brand-primary" : "font-medium")}>
              {r.name}
              {r.me && ` · ${t("leaderboard.you")}`}
            </span>
            <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-fg/[0.06]">
              <span className="grow-x block h-full rounded-full bg-brand-primary/60" style={{ width: `${Math.round((r.xp / Math.max(1, max)) * 100)}%` }} />
            </span>
          </span>
          <span className="shrink-0 font-mono text-small font-semibold">{t("shell.xp", { n: r.xp })}</span>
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

  if (q.isError) return <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <SkeletonRows rows={6} />;
  const b = q.data;
  const inTop = b.top.some((r) => r.me);
  const max = Math.max(1, ...b.top.map((r) => r.xp), ...b.around.map((r) => r.xp));

  const optCard = (
    <section className="rounded-card bg-surface-raised p-5 shadow-card">
      <Switch id="lb-opt" label={t("leaderboard.optIn")} checked={b.opted_in} onChange={(v) => optIn.mutate(v)} />
      <p className="mt-1 text-caption text-fg-muted">{t("leaderboard.optHint")}</p>
      {optIn.isError && <p role="alert" className="mt-2 text-small text-status-danger">{errorMessage(optIn.error)}</p>}
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      <InverseBand className="rise-in grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div>
          <MonoLabel tone="inverse">{t("leaderboard.week", { date: formatDate(b.week_starts, { day: "numeric", month: "short" }) })}</MonoLabel>
          <p className="mt-2 font-display text-[72px] font-bold leading-none tracking-[-0.04em]">
            #<CountUp value={b.me.rank} />
          </p>
          <p className="mt-2 text-body text-inverse-muted">{b.size > 0 ? t("leaderboard.ownRank", { n: b.size, xp: b.me.xp }) : t("leaderboard.ownRankNoSize", { xp: b.me.xp })}</p>
          <p className="mt-1 font-mono text-caption text-inverse-label">{b.cohort_name}</p>
        </div>
        {b.size > 1 && <Standing rank={b.me.rank} size={b.size} />}
      </InverseBand>

      {b.opted_in ? (
        <div className={cn("grid gap-4", b.top.length > 0 && "lg:grid-cols-2")}>
          {b.top.length >= 3 && (
            <section className="rounded-card bg-surface-raised p-5 shadow-card">
              <h2 className="text-h3">{t("leaderboard.top")}</h2>
              <Podium rows={b.top.slice(0, 3)} />
            </section>
          )}
          <section className="rounded-card bg-surface-raised p-5 shadow-card">
            <h2 className="mb-2 text-h3">{t("leaderboard.around")}</h2>
            <Rows rows={b.around} label={t("leaderboard.around")} max={max} />
            {inTop && <p className="mt-2 text-caption text-fg-muted">{t("leaderboard.inTop")}</p>}
          </section>
          {optCard}
        </div>
      ) : (
        <>
          <p className="text-small text-fg-muted">{t("leaderboard.privateNote")}</p>
          {optCard}
        </>
      )}
    </div>
  );
}
