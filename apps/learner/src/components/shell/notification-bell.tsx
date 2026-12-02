"use client";
/*
 * In-app notifications: a bell with an unread count (§8.2). Kobi is the sender avatar (§20.3).
 * Opens a panel; Escape or a click outside closes it.
 */
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { IconButton, Kobi, cn, useT } from "@cohort/ui";
import { api, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";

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
          <span aria-hidden className="absolute right-1 top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-pill border border-ink bg-brand-secondary px-1 text-[11px] font-semibold text-brand-on-secondary">
            {unread}
          </span>
        )}
      </IconButton>
      {open && (
        <div className="fixed inset-x-2 top-16 z-40 flex max-h-[70vh] flex-col rounded-card border border-ink bg-surface-raised shadow-overlay sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between gap-2 border-b border-ink px-3 py-2">
            <h2 className="text-h3">{t("shell.notifications")}</h2>
            {unread > 0 && (
              <button type="button" onClick={() => read.mutate(undefined)} className="min-h-touch text-small font-semibold underline">
                {t("bell.markAll")}
              </button>
            )}
          </div>
          <ul className="flex-1 overflow-y-auto">
            {!q.data?.length && <li className="p-4 text-small text-fg-muted">{t("bell.empty")}</li>}
            {q.data?.map((n) => {
              const body = (
                <span className="flex gap-3">
                  <Kobi size={28} decorative idle={false} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-small", !n.read && "font-semibold")}>
                      {!n.read && <span className="sr-only">{t("bell.unread")} </span>}
                      {n.title}
                    </span>
                    <span className="block text-caption text-fg-muted">{n.body}</span>
                    <span className="block text-caption text-fg-muted">{formatDate(n.at, { day: "numeric", month: "short" })}</span>
                  </span>
                  {!n.read && <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-pill border border-ink bg-brand-primary" />}
                </span>
              );
              return (
                <li key={n.id} className="border-b border-border last:border-b-0">
                  {n.href ? (
                    <Link
                      href={n.href}
                      className="block px-3 py-3 hover:bg-surface-sunken"
                      onClick={() => {
                        if (!n.read) read.mutate([n.id]);
                        setOpen(false);
                      }}
                    >
                      {body}
                    </Link>
                  ) : (
                    <button type="button" className="block w-full px-3 py-3 text-left hover:bg-surface-sunken" onClick={() => !n.read && read.mutate([n.id])}>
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
