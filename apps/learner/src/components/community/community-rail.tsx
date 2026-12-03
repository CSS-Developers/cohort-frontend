"use client";
/*
 * Right rail for community pages (wide screens): the thread's details, other questions in the same
 * module, and what makes a good reply. Supplementary only: everything here is reachable without it.
 */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import type { Thread } from "@cohort/api-client";
import { linkAction, RailCard, cn, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { PageRail } from "@/components/shell/app-shell";
import { DoneMark } from "@/components/learning/status";

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function CommunityRail({ moduleId, thread }: { moduleId: string; thread?: Thread }) {
  const t = useT();
  const threads = useQuery({ queryKey: qk.threads(moduleId), queryFn: () => api.threads(moduleId) });
  const others = (threads.data ?? []).filter((th) => th.id !== thread?.id).slice(0, 5);

  return (
    <PageRail>
      {thread && (
        <RailCard label={t("community.thisThread")}>
          <div className="flex flex-col gap-2">
            <p className="text-fg">{t("community.askedBy", { name: thread.author })}</p>
            <p className="font-mono text-caption">
              {formatDate(thread.created_at, { day: "numeric", month: "short" })} · {thread.reply_count === 1 ? t("community.replyOne") : t("community.replies", { n: thread.reply_count })}
            </p>
            {thread.solved && <DoneMark label={t("community.answered")} className="self-start" />}
          </div>
        </RailCard>
      )}

      {thread && others.length > 0 && (
        <RailCard
          label={t("community.more")}
          action={
            <Link href={`/community/m/${moduleId}`} className={linkAction}>
              {t("community.all")}
            </Link>
          }
        >
          <ul className="-mx-2 flex flex-col">
            {others.map((th) => (
              <li key={th.id}>
                <Link href={`/community/t/${th.id}`} className="flex min-h-touch items-start gap-2 rounded-input px-2 py-2 transition-colors hover:bg-fg/[0.05]">
                  <MessageSquare className={cn("mt-0.5 h-4 w-4 shrink-0", th.solved ? "text-status-success" : "text-fg-muted")} aria-hidden />
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-small font-medium text-fg">{th.title}</span>
                    <span className="font-mono text-caption text-fg-muted">
                      {th.reply_count} · {th.solved ? t("community.answered") : t("community.open")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </RailCard>
      )}

      <RailCard label={t("community.tipsTitle")}>
        <ol className="flex flex-col gap-2">
          {(["tip1", "tip2", "tip3"] as const).map((k, i) => (
            <li key={k} className="flex gap-2">
              <span className="font-mono text-caption font-semibold text-brand-primary">{String(i + 1).padStart(2, "0")}</span>
              <span>{t(`community.${k}`)}</span>
            </li>
          ))}
        </ol>
      </RailCard>
    </PageRail>
  );
}
