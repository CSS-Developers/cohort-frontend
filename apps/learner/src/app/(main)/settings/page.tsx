"use client";
/*
 * Settings (§19.1): profile, notification preferences, theme, language, data download and
 * account deletion, plus privacy choices, optional two-factor login and sign-out.
 */
import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bell, Database, Download, FlaskConical, Lock, LogOut, Palette, Shield, Trash2, User, Wallet } from "lucide-react";
import type { AccessState, NotificationChannel, NotificationPreference, TwoFactorStart } from "@cohort/api-client";
import { Button, Card, Dialog, ErrorState, Field, Input, linkAction, PageHero, RailCard, Select, Switch, buttonClasses, cn, useT, SkeletonCard, SkeletonRows } from "@cohort/ui";
import { PageRail } from "@/components/shell/app-shell";
import { api, errorMessage, fieldError, qk, USE_MOCK } from "@/lib/api";
import { usePrefs, type Theme } from "@/lib/prefs";
import { useMe, useSignOut } from "@/lib/session";
import { DemoCode, OtpField, PasswordField } from "@/components/auth/fields";

const CHANNELS: NotificationChannel[] = ["in_app", "email", "whatsapp", "sms", "push"];
const ZONES = ["Africa/Accra", "Africa/Lagos", "Africa/Abidjan", "Africa/Nairobi", "Europe/London"];

function Section({ title, children, id }: { title: string; children: React.ReactNode; id: string }) {
  return (
    <Card className="flex flex-col gap-3 p-5" role="region" aria-labelledby={id}>
      <h2 id={id} className="text-h2">
        {title}
      </h2>
      {children}
    </Card>
  );
}

function Profile() {
  const t = useT();
  const qc = useQueryClient();
  const me = useMe();
  const [name, setName] = React.useState("");
  const [occupation, setOccupation] = React.useState("");
  const [timezone, setTimezone] = React.useState("Africa/Accra");
  React.useEffect(() => {
    if (me.data) {
      setName(me.data.name);
      setOccupation(me.data.occupation ?? "");
      setTimezone(me.data.timezone);
    }
  }, [me.data]);
  const save = useMutation({
    mutationFn: () => api.updateMe(api.capabilities.profileExtras ? { name, occupation, timezone } : { name, timezone }),
    onSuccess: (m) => qc.setQueryData(qk.me, m),
  });
  const err = save.error ? fieldError(save.error) : null;
  if (!me.data) return <SkeletonCard lines={4} action />;
  return (
    <Section title={t("settings.profile")} id="s-profile">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }} noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="s-name" label={t("auth.name")} error={err?.field === "name" ? err.message : undefined}>
            {(p) => <Input {...p} autoComplete="name" placeholder={t("placeholders.name")} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          {api.capabilities.profileExtras && <Field id="s-occ" label={t("auth.occupation")}>
            {(p) => <Input {...p} placeholder={t("placeholders.occupation")} value={occupation} onChange={(e) => setOccupation(e.target.value)} />}
          </Field>}
          <Field id="s-tz" label={t("settings.timezone")} hint={t("settings.timezoneHint")}>
            {(p) => (
              <Select {...p} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z.replace("_", " ")}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="s-contact" label={t("settings.contact")}>
            {(p) => <Input {...p} value={me.data!.email || me.data!.phone || ""} readOnly />}
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" loading={save.isPending}>
            {t("common.save")}
          </Button>
          {save.isSuccess && <span role="status" className="text-small">{t("settings.saved")}</span>}
        </div>
      </form>
    </Section>
  );
}

function Notifications() {
  const t = useT();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.notificationPrefs, queryFn: api.notificationPrefs });
  const save = useMutation({ mutationFn: (p: NotificationPreference[]) => api.saveNotificationPrefs(p), onSuccess: (p) => qc.setQueryData(qk.notificationPrefs, p) });
  if (q.isError) return <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <SkeletonRows rows={4} />;
  const toggle = (type: string, ch: NotificationChannel, v: boolean) =>
    save.mutate(q.data!.map((p) => (p.type === type ? { ...p, channels: { ...p.channels, [ch]: v } } : p)));
  return (
    <Section title={t("settings.notifications")} id="s-notif">
      <p className="text-small text-fg-muted">{t("settings.notificationsHint")}</p>
      <div className="overflow-x-auto rounded-card bg-surface-sunken">
        <table className="w-full text-left text-small">
          <caption className="sr-only">{t("settings.notifications")}</caption>
          <thead className="bg-surface-sunken text-caption font-semibold uppercase tracking-[0.08em]">
            <tr>
              <th scope="col" className="px-3 py-2">{t("settings.type")}</th>
              {CHANNELS.map((c) => (
                <th key={c} scope="col" className="px-2 py-2 text-center">
                  {t(`settings.channel.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {q.data.map((p) => (
              <tr key={p.type} className="">
                <th scope="row" className="px-3 py-2 font-normal">
                  <span className="flex items-center gap-1">
                    {p.essential && <Lock className="h-3.5 w-3.5 text-fg-muted" aria-hidden />}
                    {p.label}
                  </span>
                  {p.essential && <span className="text-caption text-fg-muted">{t("settings.essential")}</span>}
                </th>
                {CHANNELS.map((c) => (
                  <td key={c} className="px-2 py-2 text-center">
                    {c in p.channels ? (
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        aria-label={`${p.label}: ${t(`settings.channel.${c}`)}`}
                        checked={!!p.channels[c]}
                        disabled={p.essential || save.isPending}
                        onChange={(e) => toggle(p.type, c, e.target.checked)}
                      />
                    ) : (
                      <span aria-hidden className="text-fg-muted">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-caption text-fg-muted">{t("settings.quietHours")}</p>
      {save.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(save.error)}</p>}
    </Section>
  );
}

function Appearance() {
  const t = useT();
  const qc = useQueryClient();
  const { prefs, set } = usePrefs();
  const me = useMe();
  const quiet = useMutation({ mutationFn: (v: boolean) => api.updateMe({ kobi_quiet: v }), onSuccess: (m) => qc.setQueryData(qk.me, m) });
  return (
    <Section title={t("settings.appearance")} id="s-look">
      <label htmlFor="theme" className="flex min-h-touch items-center justify-between gap-3 text-small">
        {t("prefs.theme")}
        <Select id="theme" value={prefs.theme} onChange={(e) => set({ theme: e.target.value as Theme })} className="!w-auto">
          <option value="system">{t("prefs.themeSystem")}</option>
          <option value="light">{t("prefs.themeLight")}</option>
          <option value="dark">{t("prefs.themeDark")}</option>
        </Select>
      </label>
      <label htmlFor="lang" className="flex min-h-touch items-center justify-between gap-3 text-small">
        <span>
          {t("settings.language")}
          <span className="block text-caption text-fg-muted">{t("settings.languageHint")}</span>
        </span>
        <Select id="lang" value="en" disabled className="!w-auto">
          <option value="en">English</option>
        </Select>
      </label>
      <Switch id="ws-dark" label={t("prefs.workspaceDark")} checked={prefs.workspaceTheme === "dark"} onChange={(v) => set({ workspaceTheme: v ? "dark" : "light" })} />
      <Switch id="saver" label={t("prefs.dataSaver")} checked={prefs.dataSaver} onChange={(v) => set({ dataSaver: v })} />
      <Switch id="kobi" label={t("prefs.kobiQuiet")} checked={me.data?.kobi_quiet ?? false} onChange={(v) => quiet.mutate(v)} />
    </Section>
  );
}

function Privacy() {
  const t = useT();
  const qc = useQueryClient();
  const me = useMe();
  const set = useMutation({ mutationFn: (b: { leaderboard_opt_in?: boolean; portfolio_opt_in?: boolean }) => api.updateMe(b), onSuccess: (m) => qc.setQueryData(qk.me, m) });
  if (!me.data) return null;
  return (
    <Section title={t("settings.privacy")} id="s-privacy">
      <Switch id="lb" label={t("leaderboard.optIn")} checked={me.data.leaderboard_opt_in} onChange={(v) => set.mutate({ leaderboard_opt_in: v })} />
      {api.capabilities.portfolioToggle && (
        <Switch id="pf" label={t("settings.portfolio")} checked={me.data.portfolio_opt_in} onChange={(v) => set.mutate({ portfolio_opt_in: v })} />
      )}
      {set.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(set.error)}</p>}
      {me.data.portfolio_opt_in && (
        <Link href={`/u/${me.data.portfolio_handle}`} className="self-start text-small font-semibold underline">
          {t("settings.viewPortfolio", { handle: me.data.portfolio_handle })}
        </Link>
      )}
      <p className="text-caption text-fg-muted">{t("settings.sponsorNote")}</p>
    </Section>
  );
}

function Security() {
  const t = useT();
  const qc = useQueryClient();
  const me = useMe();
  const app = api.capabilities.twoFactor === "totp";
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [setup, setSetup] = React.useState<TwoFactorStart | null>(null);
  const [backup, setBackup] = React.useState<string[]>([]);
  const [turningOff, setTurningOff] = React.useState(false);
  const [turningOn, setTurningOn] = React.useState(false);
  const start = useMutation({
    mutationFn: () => api.startTwoFactor(me.data!.phone || me.data!.email, app ? password : undefined),
    onSuccess: (s) => {
      setSetup(s);
      setTurningOn(false);
      setPassword("");
    },
  });
  const enable = useMutation({
    mutationFn: () => api.enableTwoFactor(code),
    onSuccess: (r) => {
      qc.setQueryData(qk.me, r.user);
      setSetup(null);
      setCode("");
      setBackup(r.backup_codes);
    },
  });
  const disable = useMutation({
    mutationFn: () => api.disableTwoFactor({ password, code }),
    onSuccess: (m) => {
      qc.setQueryData(qk.me, m);
      setTurningOff(false);
      setPassword("");
      setCode("");
    },
  });
  if (!me.data) return null;
  const err = start.error ?? enable.error ?? disable.error;
  return (
    <Section title={t("settings.security")} id="s-sec">
      <p className="text-small">{me.data.two_factor_enabled ? t("settings.twoFactorOn") : app ? t("settings.twoFactorOffApp") : t("settings.twoFactorOff")}</p>
      {backup.length > 0 && (
        <div className="flex flex-col gap-2 rounded-card bg-brand-secondary/15 p-3" role="status">
          <p className="text-small font-semibold">{t("settings.backupCodesTitle")}</p>
          <p className="text-caption">{t("settings.backupCodesBody")}</p>
          <ul className="grid grid-cols-2 gap-1 font-mono text-small sm:grid-cols-5">
            {backup.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {me.data.two_factor_enabled ? (
        turningOff && app ? (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); disable.mutate(); }}>
            <PasswordField id="tf-pass" label={t("auth.password")} autoComplete="current-password" placeholder={t("placeholders.password")} value={password} onChange={setPassword} />
            <OtpField id="tf-off-code" value={code} onChange={setCode} app />
            <Button type="submit" variant="secondary" className="self-start" loading={disable.isPending} disabled={!password || code.length !== 6}>
              {t("settings.twoFactorDisable")}
            </Button>
          </form>
        ) : (
          <Button variant="secondary" className="self-start" loading={disable.isPending} onClick={() => (app ? setTurningOff(true) : disable.mutate())}>
            {t("settings.twoFactorDisable")}
          </Button>
        )
      ) : !setup ? (
        turningOn && app ? (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); start.mutate(); }}>
            <p className="text-small">{t("settings.twoFactorEnablePassword")}</p>
            <PasswordField id="tf-on-pass" label={t("auth.password")} autoComplete="current-password" placeholder={t("placeholders.password")} value={password} onChange={setPassword} />
            <Button type="submit" variant="secondary" className="self-start" loading={start.isPending} disabled={!password}>
              {t("settings.twoFactorContinue")}
            </Button>
          </form>
        ) : (
          <Button variant="secondary" className="self-start" loading={start.isPending} onClick={() => (app ? setTurningOn(true) : start.mutate())} disabled={!app && !me.data.phone}>
            {t("settings.twoFactorEnable")}
          </Button>
        )
      ) : (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); enable.mutate(); }}>
          {setup.method === "totp" ? (
            <>
              <p className="text-small">{t("settings.twoFactorScan")}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL QR code from the API */}
              <img src={setup.qr} alt={t("settings.twoFactorQrAlt")} width={180} height={180} className="rounded-input bg-white p-2" />
              <details className="text-caption">
                <summary className="cursor-pointer font-semibold">{t("settings.twoFactorCantScan")}</summary>
                <code className="break-all">{setup.uri}</code>
              </details>
            </>
          ) : (
            <DemoCode code={setup.demo_code} />
          )}
          <OtpField id="tf-code" value={code} onChange={setCode} app={setup.method === "totp"} />
          <Button type="submit" variant="secondary" className="self-start" loading={enable.isPending} disabled={code.length !== 6}>
            {t("settings.twoFactorConfirm")}
          </Button>
        </form>
      )}
      {!app && !me.data.phone && <p className="text-caption text-fg-muted">{t("settings.twoFactorNeedsPhone")}</p>}
      <Link href="/reset-password" className="self-start text-small font-semibold underline">
        {t("settings.changePassword")}
      </Link>
      {err && <p role="alert" className="text-small text-status-danger">{errorMessage(err)}</p>}
    </Section>
  );
}

function YourData() {
  const t = useT();
  const signOut = useSignOut();
  const [open, setOpen] = React.useState(false);
  const [confirm, setConfirm] = React.useState("");
  const [password, setPassword] = React.useState("");
  const exportData = useMutation({
    mutationFn: api.exportMyData,
    onSuccess: (data) => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "cohort-learn-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
    },
  });
  const del = useMutation({ mutationFn: () => api.deleteAccount(confirm, password), onSuccess: () => void signOut() });
  const delErr = del.error ? fieldError(del.error) : null;
  const close = () => {
    setOpen(false);
    setPassword("");
    del.reset();
  };
  return (
    <Section title={t("settings.data")} id="s-data">
      <p className="text-small">{t("settings.dataHint")}</p>
      <div className="flex flex-wrap gap-2">
        {api.capabilities.dataExport && (
          <Button variant="secondary" icon={<Download className="h-4 w-4" aria-hidden />} loading={exportData.isPending} onClick={() => exportData.mutate()}>
            {t("settings.download")}
          </Button>
        )}
        {api.capabilities.accountDeletion && (
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => setOpen(true)}>
            {t("settings.delete")}
          </Button>
        )}
      </div>
      {!(api.capabilities.dataExport && api.capabilities.accountDeletion) && <p className="text-caption text-fg-muted">{t("settings.dataByRequest")}</p>}
      {exportData.isError && <p role="alert" className="text-small text-status-danger">{errorMessage(exportData.error)}</p>}
      <Dialog
        open={open}
        onClose={close}
        title={t("settings.deleteTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" disabled={confirm !== "DELETE" || !password} loading={del.isPending} onClick={() => del.mutate()}>
              {t("settings.deleteConfirm")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-small">
          <p>{t("settings.deleteBody")}</p>
          <Field id="del-confirm" label={t("settings.deleteType")}>
            {(p) => <Input {...p} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" placeholder="DELETE" />}
          </Field>
          <PasswordField id="del-pass" label={t("settings.deletePassword")} autoComplete="current-password" placeholder={t("placeholders.password")} value={password} onChange={setPassword} error={delErr?.field === "password" ? delErr.message : undefined} />
          {delErr && delErr.field !== "password" && <p role="alert" className="text-status-danger">{delErr.message}</p>}
        </div>
      </Dialog>
    </Section>
  );
}

function MockTools() {
  const t = useT();
  const qc = useQueryClient();
  const [flags, setFlags] = React.useState({ unlockAll: false, runnerDown: false, labQueue: false, shortExams: false });
  const [mod, setMod] = React.useState<typeof import("@cohort/api-client/mock") | null>(null);
  const [access, setAccess] = React.useState<AccessState | "">("");
  React.useEffect(() => {
    void import("@cohort/api-client/mock").then((m) => {
      setMod(m);
      setFlags({ unlockAll: m.mockFlag("unlockAll"), runnerDown: m.mockFlag("runnerDown"), labQueue: m.mockFlag("labQueue"), shortExams: m.mockFlag("shortExams") });
    });
  }, []);
  if (!mod) return null;
  const toggle = (k: keyof typeof flags) => (v: boolean) => {
    mod.setMockFlag(k, v);
    setFlags((f) => ({ ...f, [k]: v }));
    void qc.invalidateQueries();
  };
  return (
    <Card className="flex flex-col gap-1 p-5">
      <h2 className="mb-2 text-h3">{t("prefs.mockTools")}</h2>
      <Switch id="m-unlock" label={t("prefs.unlockAll")} checked={flags.unlockAll} onChange={toggle("unlockAll")} />
      <Switch id="m-runner" label={t("prefs.runnerDown")} checked={flags.runnerDown} onChange={toggle("runnerDown")} />
      <Switch id="m-queue" label={t("prefs.labQueue")} checked={flags.labQueue} onChange={toggle("labQueue")} />
      <Switch id="m-short" label={t("prefs.shortExams")} checked={flags.shortExams} onChange={toggle("shortExams")} />
      <label htmlFor="m-access" className="flex min-h-touch items-center justify-between gap-3 text-small">
        {t("prefs.accessState")}
        <Select
          id="m-access"
          value={access}
          className="!w-auto"
          onChange={(e) => {
            const v = e.target.value as AccessState;
            setAccess(v);
            if (v) mod.setMockAccessState(v);
            void qc.invalidateQueries();
          }}
        >
          <option value="">—</option>
          {(["active_free", "at_risk", "paused", "lapsed", "comeback", "active_paid"] as const).map((s) => (
            <option key={s} value={s}>
              {t(`access.state.${s}`)}
            </option>
          ))}
        </Select>
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            mod.issueSampleCertificate();
            void qc.invalidateQueries();
          }}
        >
          {t("prefs.sampleCert")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            mod.replayMockOnboarding();
            void qc.invalidateQueries();
            window.location.assign("/onboarding");
          }}
        >
          {t("prefs.replayOnboarding")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            mod.resetMockData();
            void qc.invalidateQueries();
          }}
        >
          {t("prefs.resetData")}
        </Button>
      </div>
    </Card>
  );
}

function BillingLink() {
  const t = useT();
  return (
    <Section title={t("settings.billing")} id="s-billing">
      <p className="text-small">{t("settings.billingHint")}</p>
      <Link href="/billing" className={buttonClasses("secondary", "md", "self-start")}>
        {t("shell.nav.billing")}
      </Link>
    </Section>
  );
}

/*
 * One section at a time, picked from a section menu (left on desktop, a scrolling row on phones),
 * so Settings fits on one screen instead of three. The choice is kept in the URL hash (#security),
 * so links and the back button work.
 */
const SECTIONS = [
  { id: "profile", label: "settings.profile", icon: User, Body: Profile },
  { id: "notifications", label: "settings.notifications", icon: Bell, Body: Notifications },
  { id: "appearance", label: "settings.appearance", icon: Palette, Body: Appearance },
  { id: "privacy", label: "settings.privacy", icon: Shield, Body: Privacy },
  { id: "security", label: "settings.security", icon: Lock, Body: Security },
  { id: "billing", label: "settings.billing", icon: Wallet, Body: BillingLink },
  { id: "data", label: "settings.data", icon: Database, Body: YourData },
  ...(USE_MOCK ? [{ id: "demo", label: "prefs.mockTools", icon: FlaskConical, Body: MockTools }] : []),
] as const;

/** Side rail: whether two-factor is on, with a link to the security section. */
function SettingsRail() {
  const t = useT();
  const me = useMe();
  if (!me.data) return null;
  const on = me.data.two_factor_enabled;
  return (
    <PageRail>
      <RailCard
        label={t("pages.settings.railLabel")}
        status={on ? t("pages.settings.twoFactorOn") : t("pages.settings.twoFactorOff")}
        action={
          <a href="#security" className={linkAction}>
            {t("pages.settings.railLink")} <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        }
      >
        {on ? t("pages.settings.twoFactorOnBody") : t("pages.settings.twoFactorOffBody")}
      </RailCard>
    </PageRail>
  );
}

export default function SettingsPage() {
  const t = useT();
  const signOut = useSignOut();
  const [active, setActive] = React.useState<string>("profile");
  React.useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      if (SECTIONS.some((x) => x.id === h)) setActive(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const current = SECTIONS.find((x) => x.id === active) ?? SECTIONS[0];
  const Body = current.Body;

  return (
    <div className="flex flex-col gap-4">
      <SettingsRail />
      <PageHero size="md" eyebrow={t("pages.settings.label")} lead={t("pages.settings.lead")} accent={t("pages.settings.accent")} lede={t("pages.settings.lede")} />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <nav aria-label={t("settings.sections")} className="-mx-4 overflow-x-auto px-4 md:sticky md:top-20 md:mx-0 md:w-56 md:shrink-0 md:overflow-visible md:px-0">
          <ul className="flex gap-2 md:flex-col md:gap-1">
            {SECTIONS.map((x) => {
              const on = x.id === current.id;
              return (
                <li key={x.id} className="shrink-0">
                  <a
                    href={`#${x.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => setActive(x.id)}
                    className={cn(
                      "flex min-h-touch items-center gap-2 whitespace-nowrap rounded-input px-3 text-small font-semibold md:whitespace-normal",
                      on ? "bg-brand-primary/10 text-fg" : "text-fg-muted hover:bg-surface-sunken hover:text-fg",
                    )}
                  >
                    <x.icon className={cn("h-4 w-4 shrink-0", on && "text-brand-primary")} aria-hidden />
                    {t(x.label)}
                  </a>
                </li>
              );
            })}
            <li className="shrink-0 md:mt-2 md:pt-2">
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex min-h-touch w-full items-center gap-2 whitespace-nowrap rounded-input border-transparent px-3 text-small font-semibold text-fg-muted hover:bg-surface-raised hover:text-fg"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                {t("settings.signOut")}
              </button>
            </li>
          </ul>
        </nav>
        <div className="min-w-0 flex-1">
          <Body />
        </div>
      </div>
    </div>
  );
}
