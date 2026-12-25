"use client";
/*
 * In-app notifications: a bell with an unread count (§8.2). Each item shows what kind it is (icon)
 * and where tapping it goes ("Open thread", "See badge"); tapping opens that page and marks it read.
 * Items with nowhere to go just mark themselves read. Escape or a click outside closes the panel.
 */
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Award, BarChart3, Bell, MessageSquareReply, Rocket } from "lucide-react";
import { IconButton, cn, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";

const KIND: Record<string, { icon: typeof Bell; tint: string }> = {
  community_reply: { icon: MessageSquareReply, tint: "bg-brand-primary/[0.12] text-brand-primary" },
  badge: { icon: Award, tint: "bg-brand-secondary/25 text-brand-secondary-lip" },
  weekly_summary: { icon: BarChart3, tint: "bg-status-success/15 text-status-success" },
  welcome: { icon: Rocket, tint: "bg-brand-primary/[0.12] text-brand-primary" },
};

/** Kinds with their own "where this goes" label in bell.actions; the rest say "Open". */
const ACTIONS = { community_reply: 1, badge: 1, welcome: 1 };

export function NotificationBell() {
  const t = useT();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const q = useQuery({ queryKey: qk.notifications, queryFn: api.notifications, refetchInterval: 60_000 });
  const read = useMutation({ mutationFn: (ids?: string[]) => api.markNotificationsRead(ids), onSuccess: () => void qc.invalidateQueries({ queryKey: qk.notifications }) });
  const unread = q.data?.filter((n) => !n.read).length ?? 0;

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      if (ref.current?.contains(document.activeElement)) trigger.current?.focus();
    };
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <IconButton ref={trigger} label={unread ? t("bell.labelUnread", { n: unread }) : t("shell.notifications")} aria-expanded={open} className="relative" onClick={() => setOpen((o) => !o)}>
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span aria-hidden className="pop-scale absolute right-0.5 top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-pill bg-status-danger px-1 font-mono text-caption font-semibold text-white">
            {unread}
          </span>
        )}
      </IconButton>
      {open && (
        <div role="dialog" aria-label={t("shell.notifications")} className="pop-scale fixed inset-x-2 top-16 z-40 flex max-h-[70vh] flex-col overflow-hidden rounded-card bg-surface-raised shadow-overlay sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[400px]">
          <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
            <h2 className="flex items-center gap-2 font-display text-h3">
              {t("shell.notifications")}
              {unread > 0 && <span className="rounded-pill bg-status-danger/[0.12] px-2 font-mono text-caption font-semibold text-status-danger">{unread}</span>}
            </h2>
            {unread > 0 && (
              <button type="button" onClick={() => read.mutate(undefined)} className="min-h-touch rounded-input px-2 text-small font-semibold text-brand-primary hover:bg-brand-primary/[0.08]">
                {t("bell.markAll")}
              </button>
            )}
          </div>
          <ul className="flex-1 overflow-y-auto p-2">
            {!q.data?.length && <li className="p-4 text-small text-fg-muted">{t("bell.empty")}</li>}
            {q.data?.map((n) => {
              const kind = KIND[n.type] ?? { icon: Bell, tint: "bg-fg/[0.07] text-fg-muted" };
              const Icon = kind.icon;
              const action = n.href ? t(`bell.actions.${n.type in ACTIONS ? n.type : "default"}`) : null;
              const body = (
                <span className="flex gap-3">
                  <span aria-hidden className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-tile", kind.tint)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-small text-fg", !n.read ? "font-bold" : "font-medium")}>
                      {!n.read && <span className="sr-only">{t("bell.unread")} </span>}
                      {n.title}
                    </span>
                    <span className="line-clamp-2 block text-small text-fg-muted">{n.body}</span>
                    <span className="mt-1 flex items-center gap-2 font-mono text-caption text-fg-muted">
                      {formatDate(n.at, { day: "numeric", month: "short" })}
                      {action && (
                        <span className="inline-flex items-center gap-1 font-sans font-semibold text-brand-primary">
                          · {action} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                        </span>
                      )}
                    </span>
                  </span>
                  {!n.read && <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-pill bg-brand-primary" />}
                </span>
              );
              const row = cn("group block w-full rounded-tile px-3 py-3 text-left transition-colors hover:bg-fg/[0.05]", !n.read && "bg-brand-primary/[0.05]");
              return (
                <li key={n.id}>
                  {n.href ? (
                    <Link
                      href={n.href}
                      className={row}
                      onClick={() => {
                        if (!n.read) read.mutate([n.id]);
                        setOpen(false);
                      }}
                    >
                      {body}
                    </Link>
                  ) : (
                    <button type="button" className={row} onClick={() => !n.read && read.mutate([n.id])}>
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
