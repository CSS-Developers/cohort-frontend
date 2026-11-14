"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, notificationApi, type NotificationPreferences } from "../lib/api";
import { Switch } from "../../../../packages/ui/src/interactive";
import { useToast } from "../../../../packages/ui/src/interactive";

const timezones = [
  "Africa/Accra",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "Asia/Dubai",
  "UTC",
];

export function ProfileForm() {
  const { user, status, updateProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("Africa/Accra");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? "");
    setTimezone(user.timezone || "Africa/Accra");
  }, [user]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), timezone });
      toast.push("Profile saved.", "success");
    } catch (requestError) {
      const message =
        requestError instanceof ApiError ? requestError.message : "Unable to save your profile.";
      setError(message);
      toast.push(message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={save}>
      <label>
        Full name
        <input
          name="name"
          value={name}
          onChange={event => setName(event.target.value)}
          autoComplete="name"
          minLength={2}
          maxLength={120}
          disabled={status === "loading"}
          required
        />
      </label>
      <label>
        Email address
        <input name="email" type="email" value={user?.email ?? ""} readOnly aria-readonly="true" />
      </label>
      <label>
        Phone number
        <input
          name="phone"
          type="tel"
          value={user?.phone ?? "Not added"}
          readOnly
          aria-readonly="true"
        />
      </label>
      <label>
        Timezone
        <select name="timezone" value={timezone} onChange={event => setTimezone(event.target.value)}>
          {timezones.includes(timezone) ? null : <option value={timezone}>{timezone}</option>}
          {timezones.map(zone => (
            <option key={zone} value={zone}>
              {zone.replace("_", " ")}
            </option>
          ))}
        </select>
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="ui-button ui-button--primary" type="submit" disabled={saving || status === "loading"}>
        {saving ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

const defaultPreferences: NotificationPreferences = {
  email: true,
  whatsapp: false,
  sms: false,
  push: true,
  quiet_start: "21:00",
  quiet_end: "07:00",
};

const channels: Array<{ key: keyof Pick<NotificationPreferences, "email" | "whatsapp" | "sms" | "push">; title: string; body: string }> = [
  { key: "email", title: "Email", body: "Session reminders, review outcomes and certificates." },
  { key: "whatsapp", title: "WhatsApp", body: "Time-sensitive nudges when a streak or access window is at risk." },
  { key: "sms", title: "SMS", body: "Fallback alerts when other channels are unavailable." },
  { key: "push", title: "Web push", body: "Browser notifications on this device." },
];

export function NotificationPreferencesPanel() {
  const { mode } = useAuth();
  const toast = useToast();
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  const [loading, setLoading] = useState(mode === "live");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode !== "live") {
      setLoading(false);
      return;
    }
    let active = true;
    notificationApi
      .getPreferences()
      .then(next => {
        if (active) setPreferences(next);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  async function persist(next: NotificationPreferences) {
    setPreferences(next);
    if (mode !== "live") return;
    setSaving(true);
    try {
      const saved = await notificationApi.savePreferences(next);
      setPreferences(saved);
    } catch {
      toast.push("Could not save notification preferences.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div aria-busy={loading || saving}>
      {channels.map(channel => (
        <div className="settings-choice" key={channel.key}>
          <div>
            <strong>{channel.title}</strong>
            <small>{channel.body}</small>
          </div>
          <Switch
            label={`${channel.title} notifications`}
            checked={preferences[channel.key]}
            disabled={loading}
            onChange={value => void persist({ ...preferences, [channel.key]: value })}
          />
        </div>
      ))}
      <div className="settings-choice">
        <div>
          <strong>Quiet hours</strong>
          <small>Non-essential messages wait until quiet hours end.</small>
        </div>
        <div className="quiet-hours">
          <label>
            From
            <input
              type="time"
              value={preferences.quiet_start.slice(0, 5)}
              disabled={loading}
              onChange={event => void persist({ ...preferences, quiet_start: `${event.target.value}:00` })}
            />
          </label>
          <label>
            To
            <input
              type="time"
              value={preferences.quiet_end.slice(0, 5)}
              disabled={loading}
              onChange={event => void persist({ ...preferences, quiet_end: `${event.target.value}:00` })}
            />
          </label>
        </div>
      </div>
      {mode !== "live" ? (
        <p className="panel-muted">Preview mode — preferences are saved locally until you sign in.</p>
      ) : null}
    </div>
  );
}
