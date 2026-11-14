"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { notificationApi, type NotificationItem } from "../lib/api";

const typeLabels: Record<string, { title: string; body: string }> = {
  streak_broken: { title: "Your streak paused", body: "One short session today puts it back on track." },
  streak_milestone: { title: "Streak milestone reached", body: "Consistency is compounding. Keep going." },
  access_at_risk: { title: "Access needs attention", body: "Complete a session or review your access pause." },
  access_paused: { title: "Access paused", body: "Your place is held. Resume whenever you're ready." },
  access_comeback: { title: "Welcome back", body: "Your access resumed. Pick up where you left off." },
  project_reviewed: { title: "Project review available", body: "A mentor has reviewed your latest submission." },
  mentor_feedback: { title: "New mentor feedback", body: "Open your project to read the review." },
  exam_reminder: { title: "Exam window approaching", body: "Check your readiness score before you book." },
  certificate_issued: { title: "Certificate issued", body: "Your verifiable certificate is ready to share." },
  payment_failed: { title: "Payment failed", body: "Update your payment method to keep access." },
  weekly_digest: { title: "Your weekly summary", body: "See what you covered and what is next." },
  welcome: { title: "Welcome to Cohort", body: "Start with the placement check to map your path." },
};

const fallback = { title: "Update from Cohort", body: "Open your dashboard for the latest." };

function describe(item: NotificationItem) {
  if (typeof item.payload?.title === "string" && item.payload.title.trim()) {
    return {
      title: item.payload.title,
      body: typeof item.payload.body === "string" ? item.payload.body : "",
    };
  }
  return typeLabels[item.type] ?? fallback;
}

function relative(iso: string) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.round((Date.now() - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const demoNotifications: NotificationItem[] = [
  {
    id: "demo-1",
    type: "exam_reminder",
    channel: "in_app",
    status: "sent",
    read_at: null,
    created_at: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
  {
    id: "demo-2",
    type: "project_reviewed",
    channel: "in_app",
    status: "sent",
    read_at: null,
    created_at: new Date(Date.now() - 26 * 60 * 60_000).toISOString(),
  },
  {
    id: "demo-3",
    type: "weekly_digest",
    channel: "in_app",
    status: "sent",
    read_at: new Date(Date.now() - 3 * 24 * 60 * 60_000).toISOString(),
    created_at: new Date(Date.now() - 3 * 24 * 60 * 60_000).toISOString(),
  },
];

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
      const page = await notificationApi.list();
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

  const unread = items.filter(item => !item.read_at).length;

  async function markRead(item: NotificationItem) {
    if (item.read_at) return;
    const stamp = new Date().toISOString();
    setItems(current => current.map(entry => (entry.id === item.id ? { ...entry, read_at: stamp } : entry)));
    if (mode === "live") {
      await notificationApi.markRead(item.id).catch(() => undefined);
    }
  }

  async function markAll() {
    const stamp = new Date().toISOString();
    setItems(current => current.map(entry => ({ ...entry, read_at: entry.read_at ?? stamp })));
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
                const copy = describe(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ui-notification ${item.read_at ? "" : "is-unread"}`.trim()}
                    onClick={() => void markRead(item)}
                  >
                    {item.read_at ? <span className="notification-dot-spacer" aria-hidden="true" /> : <span className="ui-notification-dot" aria-hidden="true" />}
                    <span>
                      <strong>{copy.title}</strong>
                      {copy.body ? <small>{copy.body}</small> : null}
                      <small className="notification-time">
                        {relative(item.created_at)}
                        {item.read_at ? "" : " · unread"}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
