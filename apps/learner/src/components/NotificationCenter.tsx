"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import {
  ApiError,
  notificationApi,
  type NotificationChannel,
  type NotificationItem,
  type NotificationPreferences,
} from "../lib/api";
import {
  channelEnabled,
  channelLabel,
  channelMeta,
  channelOrder,
  dailyCap,
  defaultPreferences,
  demoNotifications,
  demoPreferences,
  describeNotification,
  groupByDay,
  isQuietNow,
  isUnread,
  notificationTypeMap,
  notificationTypes,
  priorityMeta,
  quietEndsIn,
  quietWindow,
  relativeTime,
  sentToday,
  statusLabel,
} from "../lib/notifications";
import { ArrowRight, Bell, Check, Clock, Lock, RotateCcw } from "./Icons";
import Kobi from "./Kobi";
import { kobiForNotification } from "../lib/kobi";

type Filter = "all" | "unread" | "held" | "failed";

function clockLabel(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export default function NotificationCenter() {
  const { mode } = useAuth();
  const live = mode === "live";

  const [items, setItems] = useState<NotificationItem[]>(demoNotifications);
  const [preferences, setPreferences] = useState<NotificationPreferences>(demoPreferences);
  const [savedPreferences, setSavedPreferences] = useState<NotificationPreferences>(demoPreferences);
  const [loading, setLoading] = useState(live);
  const [preview, setPreview] = useState(!live);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [family, setFamily] = useState("all");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    if (!live) {
      setPreview(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const page = await notificationApi.list({ limit: 100 });
      setItems(page.results);
      setPreview(false);
    } catch (requestError) {
      const status = requestError instanceof ApiError ? requestError.status : 0;
      if (status === 0 || status === 401 || status === 404 || status === 405 || status === 501) {
        setItems(demoNotifications);
        setPreview(true);
      } else {
        setLoadError(
          requestError instanceof ApiError
            ? requestError.message
            : "Notifications could not be loaded.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [live]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!live) return;
    let active = true;
    notificationApi
      .getPreferences()
      .then(next => {
        if (!active) return;
        const merged: NotificationPreferences = {
          channels: { ...defaultPreferences.channels, ...(next.channels ?? {}) },
          quiet_start: next.quiet_start || defaultPreferences.quiet_start,
          quiet_end: next.quiet_end || defaultPreferences.quiet_end,
        };
        setPreferences(merged);
        setSavedPreferences(merged);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [live]);

  const unread = items.filter(isUnread).length;
  const held = items.filter(item => item.status === "suppressed").length;
  const failed = items.filter(item => item.status === "failed").length;
  const sentNonEssential = sentToday(items, now);
  const quiet = isQuietNow(preferences, now);
  const prefsDirty =
    JSON.stringify(preferences) !== JSON.stringify(savedPreferences);

  const families = useMemo(() => {
    const set = new Set(notificationTypes.map(type => type.family));
    return ["all", ...Array.from(set)];
  }, []);

  const visible = useMemo(() => {
    let list = items;
    if (filter === "unread") list = list.filter(isUnread);
    if (filter === "held") list = list.filter(item => item.status === "suppressed");
    if (filter === "failed") list = list.filter(item => item.status === "failed");
    if (family !== "all") {
      list = list.filter(item => notificationTypeMap[item.type]?.family === family);
    }
    return list;
  }, [family, filter, items]);

  const groups = useMemo(() => groupByDay(visible), [visible]);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(current => (current === message ? "" : current)), 6000);
  }

  async function markRead(item: NotificationItem) {
    if (!isUnread(item)) return;
    const stamp = new Date().toISOString();
    setItems(current =>
      current.map(entry =>
        entry.id === item.id ? { ...entry, read_at: stamp, unread: false } : entry,
      ),
    );
    if (!live || preview) return;
    try {
      await notificationApi.markRead(item.id);
    } catch {
      setError("That read state could not be saved. It will retry next time you open the page.");
    }
  }

  async function markAll() {
    const stamp = new Date().toISOString();
    setItems(current =>
      current.map(entry => ({ ...entry, read_at: entry.read_at ?? stamp, unread: false })),
    );
    if (!live || preview) {
      flash("All notifications marked read in this preview.");
      return;
    }
    try {
      await notificationApi.markAllRead();
      flash("All notifications marked read.");
    } catch {
      setError("The bulk read could not be saved. Try again.");
    }
  }

  async function savePreferences() {
    setError("");
    setSavingPrefs(true);
    try {
      if (!live || preview) {
        setSavedPreferences(preferences);
        flash("Notification preferences saved in this preview.");
        return;
      }
      const saved = await notificationApi.savePreferences(preferences);
      const merged: NotificationPreferences = {
        channels: { ...preferences.channels, ...(saved.channels ?? {}) },
        quiet_start: saved.quiet_start || preferences.quiet_start,
        quiet_end: saved.quiet_end || preferences.quiet_end,
      };
      setPreferences(merged);
      setSavedPreferences(merged);
      flash("Notification preferences saved.");
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Notification preferences could not be saved.",
      );
    } finally {
      setSavingPrefs(false);
    }
  }

  function toggleChannel(channel: NotificationChannel, value: boolean) {
    if (channel === "in_app") return;
    setPreferences(current => ({
      ...current,
      channels: { ...current.channels, [channel]: value },
    }));
  }

  if (loading) {
    return (
      <main className="notifications-page shell" aria-busy="true">
        <span className="ui-skeleton notification-skeleton" />
        <span className="ui-skeleton notification-skeleton" />
        <span className="ui-skeleton notification-skeleton" />
      </main>
    );
  }

  const filters: Array<{ key: Filter; label: string; count: number }> = [
    { key: "all", label: "All", count: items.length },
    { key: "unread", label: "Unread", count: unread },
    { key: "held", label: "Held", count: held },
    { key: "failed", label: "Failed", count: failed },
  ];

  return (
    <main className="notifications-page shell">
      <div className="notifications-heading">
        <div>
          <span className="mono-label">ACCOUNT // NOTIFICATIONS</span>
          <h1>
            Useful,
            <br />
            <span>not noisy.</span>
          </h1>
          <p>
            One service sends everything. Every message has a type, a channel list and a priority,
            and access warnings and receipts cannot be switched off.
          </p>
        </div>
        <div className="notification-tally">
          <span className="mono-label">UNREAD</span>
          <strong>{unread}</strong>
          <small>
            {sentNonEssential} of {dailyCap} non-essential sent today
          </small>
          <button
            type="button"
            className="ui-button ui-button--secondary"
            onClick={() => void markAll()}
            disabled={unread === 0}
          >
            <Check /> Mark all read
          </button>
        </div>
      </div>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW MODE</span>
          <span>
            {live
              ? "The notification list or preferences could not be reached, so this is sample data. Preferences save locally until the service answers."
              : "Connect the API to see your own notifications. This sample shows delivery states, quiet hours and the type catalogue."}
          </span>
        </div>
      ) : null}

      {loadError ? (
        <p className="path-source path-source--warn" role="alert">
          {loadError} Refresh to try again.
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="certificate-notice" role="status">
          {notice}
        </p>
      ) : null}

      <section className={`quiet-banner ${quiet ? "is-quiet" : ""}`}>
        <Clock />
        <div>
          <strong>
            {quiet
              ? `Quiet hours are on until ${preferences.quiet_end.slice(0, 5)} (${quietEndsIn(preferences, now)} left)`
              : `Quiet hours run ${quietWindow(preferences)}`}
          </strong>
          <small>
            No WhatsApp, SMS or push in that window. In-app messages still arrive, exam-day messages
            ignore it, and critical messages always get through.
          </small>
        </div>
      </section>

      <div className="notification-layout">
        <section className="notification-board">
          <div className="panel-heading">
            <div>
              <span className="mono-label">INBOX</span>
              <h2>{visible.length} notifications</h2>
            </div>
            <span className="mono-label">{clockLabel(now)} LOCAL</span>
          </div>

          <div className="certificate-filters" aria-label="Filter notifications">
            {filters.map(item => (
              <button
                key={item.key}
                type="button"
                aria-pressed={filter === item.key}
                className={`certificate-filter ${filter === item.key ? "is-active" : ""}`}
                onClick={() => setFilter(item.key)}
              >
                {item.label}
                <span>{item.count}</span>
              </button>
            ))}
          </div>

          <div className="notification-families" aria-label="Filter by family">
            {families.map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={family === item}
                className={`notification-family ${family === item ? "is-active" : ""}`}
                onClick={() => setFamily(item)}
              >
                {item === "all" ? "Every family" : item}
              </button>
            ))}
          </div>

          {groups.length === 0 ? (
            <div className="certificate-empty">
              <Bell />
              <h2>Nothing here.</h2>
              <p>
                {filter === "all"
                  ? "No notifications yet. Exam reminders, review outcomes and access warnings land here."
                  : "Nothing matches this filter. Try another one."}
              </p>
            </div>
          ) : (
            <div className="notification-groups">
              {groups.map(group => (
                <div className="notification-group" key={group.day}>
                  <span className="mono-label">{group.day.toUpperCase()}</span>
                  <ul>
                    {group.items.map(item => {
                      const copy = describeNotification(item);
                      const meta = notificationTypeMap[item.type];
                      const priority = meta ? priorityMeta[meta.priority] : null;
                      const status = statusLabel(item.status);
                      const unreadItem = isUnread(item);
                      const kobiPose = kobiForNotification(item.type);
                      return (
                        <li
                          className={`notification-row ${unreadItem ? "is-unread" : ""}`}
                          key={item.id}
                        >
                          <span
                            className={`notification-mark ${unreadItem ? "is-unread" : ""}`}
                            aria-hidden="true"
                          />
                          {kobiPose ? (
                            <Kobi pose={kobiPose} size={30} decorative className="notification-kobi" />
                          ) : null}
                          <div className="notification-row-body">
                            <div className="notification-row-top">
                              <span className="mono-label">
                                {meta?.label ?? item.type} · {channelLabel(item.channel)}
                              </span>
                              {priority ? (
                                <span className={`priority-chip ${priority.tone}`}>
                                  {priority.label}
                                  {meta?.essential ? <Lock /> : null}
                                </span>
                              ) : null}
                            </div>
                            <strong>{copy.title}</strong>
                            {copy.body ? <p>{copy.body}</p> : null}
                            <div className="notification-row-meta">
                              <span>{relativeTime(item.created_at, now.getTime())}</span>
                              <span className={`delivery-status ${status.tone}`}>{status.label}</span>
                              <span className="notification-channel">
                                <i aria-hidden="true">{channelMeta[item.channel as NotificationChannel]?.glyph ?? "◉"}</i>
                                {channelLabel(item.channel)}
                              </span>
                              {item.status === "suppressed" ? (
                                <span className="notification-held">
                                  Held by quiet hours or the daily cap
                                </span>
                              ) : null}
                              {item.status === "failed" ? (
                                <span className="notification-failed">
                                  Failed at the provider — support can see and retry it
                                </span>
                              ) : null}
                              {item.template ? <code>{item.template}</code> : null}
                            </div>
                          </div>
                          {unreadItem ? (
                            <button
                              type="button"
                              className="ui-button ui-button--ghost notification-read"
                              onClick={() => void markRead(item)}
                            >
                              Mark read
                            </button>
                          ) : (
                            <span className="notification-read-done">
                              <Check /> Read
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="notification-side">
          <section className="notification-card">
            <div className="panel-heading">
              <div>
                <span className="mono-label">CHANNELS</span>
                <h2>Where we reach you</h2>
              </div>
            </div>
            <p className="panel-muted">
              In-app is always on. Turning a channel off stops non-essential messages there;
              critical warnings and receipts still use email.
            </p>

            <div className="channel-list">
              {channelOrder.map(channel => {
                const meta = channelMeta[channel];
                const locked = channel === "in_app";
                return (
                  <label className={`channel-row ${locked ? "is-locked" : ""}`} key={channel}>
                    <span className="channel-glyph" aria-hidden="true">
                      {meta.glyph}
                    </span>
                    <span>
                      <strong>
                        {meta.label}
                        {locked ? <Lock /> : null}
                      </strong>
                      <small>{meta.detail}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={channelEnabled(preferences, channel)}
                      disabled={locked}
                      onChange={event => toggleChannel(channel, event.target.checked)}
                      aria-label={`${meta.label} notifications`}
                    />
                  </label>
                );
              })}
            </div>

            <div className="quiet-form">
              <span className="mono-label">QUIET HOURS</span>
              <div>
                <label>
                  From
                  <input
                    type="time"
                    value={preferences.quiet_start.slice(0, 5)}
                    onChange={event =>
                      setPreferences(current => ({
                        ...current,
                        quiet_start: `${event.target.value}:00`,
                      }))
                    }
                  />
                </label>
                <label>
                  To
                  <input
                    type="time"
                    value={preferences.quiet_end.slice(0, 5)}
                    onChange={event =>
                      setPreferences(current => ({
                        ...current,
                        quiet_end: `${event.target.value}:00`,
                      }))
                    }
                  />
                </label>
              </div>
              <small>Local time. Exam-day messages are exempt.</small>
            </div>

            <button
              type="button"
              className="ui-button ui-button--primary"
              onClick={() => void savePreferences()}
              disabled={savingPrefs || !prefsDirty}
            >
              {savingPrefs ? "Saving…" : prefsDirty ? "Save preferences" : "Saved"} <ArrowRight />
            </button>
            {prefsDirty ? (
              <button
                type="button"
                className="text-button"
                onClick={() => setPreferences(savedPreferences)}
              >
                <RotateCcw /> Undo changes
              </button>
            ) : null}
          </section>

          <section className="notification-card">
            <div className="panel-heading">
              <div>
                <span className="mono-label">RATE LIMIT</span>
                <h2>Two a day, maximum</h2>
              </div>
            </div>
            <div className="rate-meter">
              <div className="rate-track">
                <span
                  style={{ width: `${Math.min(100, (sentNonEssential / dailyCap) * 100)}%` }}
                />
              </div>
              <strong>
                {sentNonEssential} / {dailyCap}
              </strong>
            </div>
            <p className="panel-muted">
              Non-essential messages are capped across every channel per day. Critical access
              warnings, receipts and exam-day messages are never counted and never dropped.
            </p>
          </section>

          <section className="notification-card notification-card--note">
            <Lock />
            <p>
              Delivery status is stored for every message — sent, delivered, failed, held — so
              support can prove whether a learner was actually warned before anything lapsed.
            </p>
          </section>
        </aside>
      </div>

      <section className="notification-types">
        <div className="panel-heading">
          <div>
            <span className="mono-label">TYPE CATALOGUE</span>
            <h2>What we send, and why</h2>
          </div>
          <span className="mono-label">{notificationTypes.length} TYPES · 6 ESSENTIAL</span>
        </div>

        <div className="type-table">
          <div className="type-row type-row--head">
            <span>Type</span>
            <span>Family</span>
            <span>Priority</span>
            <span>Default channels</span>
            <span>Can you turn it off?</span>
          </div>
          {notificationTypes.map(type => {
            const priority = priorityMeta[type.priority];
            return (
              <div className="type-row" key={type.key}>
                <div>
                  <strong>{type.label}</strong>
                  <small>{type.detail}</small>
                  <code>{type.key}</code>
                </div>
                <span>{type.family}</span>
                <span className={`priority-chip ${priority.tone}`}>{priority.label}</span>
                <span className="type-channels">
                  {type.defaults.map(channel => (
                    <i key={channel} title={channelMeta[channel].label}>
                      {channelMeta[channel].glyph}
                    </i>
                  ))}
                </span>
                <span className={type.essential ? "type-locked" : "type-optional"}>
                  {type.essential ? (
                    <>
                      <Lock /> No — essential
                    </>
                  ) : (
                    "Yes — non-essential"
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <p className="billing-note">
          Channel preferences save today. Per-type opt-outs for non-essential messages are applied by
          the delivery service; until it is switched on, the catalogue is the contract it will read.
          Feature code never talks to a provider directly — it calls notify(learner, type, data).
        </p>
      </section>
    </main>
  );
}

