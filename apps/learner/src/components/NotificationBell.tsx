"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { notificationApi, type NotificationItem } from "../lib/api";
import {
  demoNotifications,
  describeNotification,
  isUnread,
  relativeTime,
} from "../lib/notifications";

export default function NotificationBell() {
  const { mode } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (mode !== "live") {
      setItems(demoNotifications);
      setLoading(false);
      return;
    }
    try {
      const page = await notificationApi.list({ limit: 12 });
      setItems(page.results);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = items.filter(isUnread).length;

  async function markRead(item: NotificationItem) {
    if (!isUnread(item)) return;
    const stamp = new Date().toISOString();
    setItems(current =>
      current.map(entry =>
        entry.id === item.id ? { ...entry, read_at: stamp, unread: false } : entry,
      ),
    );
    if (mode === "live") {
      await notificationApi.markRead(item.id).catch(() => undefined);
    }
  }

  async function markAll() {
    const stamp = new Date().toISOString();
    setItems(current =>
      current.map(entry => ({ ...entry, read_at: entry.read_at ?? stamp, unread: false })),
    );
    if (mode === "live") {
      await notificationApi.markAllRead().catch(() => undefined);
    }
  }

  return (
    <div className="notification-bell" ref={containerRef}>
      <button
        type="button"
        className="ui-icon-button notification-trigger"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(value => !value)}
      >
        <span aria-hidden="true" className="notification-glyph">
          ⌁
        </span>
        {unread > 0 ? (
          <span className="notification-count" aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="notification-panel" role="dialog" aria-label="Notifications">
          <div className="notification-panel-head">
            <strong>Notifications</strong>
            {unread > 0 ? (
              <button type="button" className="text-button" onClick={markAll}>
                Mark all read
              </button>
            ) : null}
          </div>
          {loading ? (
            <p className="notification-empty">Loading updates…</p>
          ) : failed ? (
            <p className="notification-empty">Updates are unavailable right now. Try again shortly.</p>
          ) : items.length === 0 ? (
            <p className="notification-empty">You&apos;re all caught up.</p>
          ) : (
            <div className="ui-notification-list">
              {items.map(item => {
                const copy = describeNotification(item);
                const unreadItem = isUnread(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ui-notification ${unreadItem ? "is-unread" : ""}`.trim()}
                    onClick={() => void markRead(item)}
                  >
                    {unreadItem ? (
                      <span className="ui-notification-dot" aria-hidden="true" />
                    ) : (
                      <span className="notification-dot-spacer" aria-hidden="true" />
                    )}
                    <span>
                      <strong>{copy.title}</strong>
                      {copy.body ? <small>{copy.body}</small> : null}
                      <small className="notification-time">
                        {relativeTime(item.created_at)}
                        {unreadItem ? " · unread" : ""}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <a className="notification-panel-foot" href="/notifications">
            Open the notification centre
          </a>
        </div>
      ) : null}
    </div>
  );
}
