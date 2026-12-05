"use client";
/*
 * Billing and access (§6, §8.1, §19.1). No Kobi here: money moments stay serious (§20.3).
 * Paid access is shown only after the server has verified the payment (§8.1); the page
 * polls the payment reference and never trusts a redirect. Card payments come back to
 * /billing/return. A payment in progress survives a reload (see lib/pending-payment).
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleDot, CreditCard, Loader2, PauseCircle, Smartphone, XCircle } from "lucide-react";
import type { AccessState, MomoNetwork, PaymentIntent } from "@cohort/api-client";
import { Button, Callout, Card, Chip, ErrorState, Field, Input, PageHero, ProgressBar, RailCard, Select, cn, useT, type Tone, SkeletonCard, SkeletonRows } from "@cohort/ui";
import { PageRail } from "@/components/shell/app-shell";
import { api, errorMessage, fieldError, newIdempotencyKey, qk, USE_MOCK } from "@/lib/api";
import { useMe } from "@/lib/session";
import { formatDate, formatGhs } from "@/lib/format";
import { forgetPayment, pendingPayment, rememberPayment } from "@/lib/pending-payment";


const fmt = (iso: string | null) => formatDate(iso);

const STATE_TONE: Record<AccessState, Tone> = {
  active_free: "success",
  active_paid: "success",
  at_risk: "warning",
  comeback: "warning",
  paused: "neutral",
  lapsed: "danger",
};

/** Network from the number's prefix, so most learners don't have to pick it. */
function networkFor(phone: string): MomoNetwork | "" {
  const p = phone.replace(/\s+/g, "").replace(/^\+233/, "0").slice(0, 3);
  if (["024", "054", "055", "059", "025", "053"].includes(p)) return "mtn";
  if (["020", "050"].includes(p)) return "telecel";
  if (["026", "056", "027", "057"].includes(p)) return "airteltigo";
  return "";
}

function AccessCard() {
  const t = useT();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.access, queryFn: api.access });
  const [days, setDays] = React.useState("7");
  const done = () => void qc.invalidateQueries({ queryKey: qk.access });
  const pause = useMutation({ mutationFn: () => api.pause(Number(days)), onSuccess: done });
  const resume = useMutation({ mutationFn: api.resume, onSuccess: done });
  const comeback = useMutation({ mutationFn: api.startComeback, onSuccess: done });

  if (q.isError) return <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data) return <SkeletonCard lines={3} action media />;
  const a = q.data;
  const error = pause.error ?? resume.error ?? comeback.error;
  const Icon = STATE_TONE[a.state] === "success" ? CheckCircle2 : STATE_TONE[a.state] === "danger" ? XCircle : CircleDot;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-h2">{t("billing.accessTitle")}</h2>
        <Chip tone={STATE_TONE[a.state]} icon={<Icon className="h-3 w-3" aria-hidden />}>
          {t(`access.state.${a.state}`)}
        </Chip>
      </div>
      <p className="text-small">{t(`billing.explain.${a.state}`, { date: fmt(a.paused_until ?? a.paid_until ?? a.comeback.ends_at) })}</p>

      {(a.state === "active_free" || a.state === "at_risk") && (
        <div className="flex flex-col gap-1">
          <p className="text-small font-semibold">{t("billing.idle", { n: a.idle_days, max: a.lapse_after_days })}</p>
          <ProgressBar value={(a.idle_days / a.lapse_after_days) * 100} label={t("billing.idle", { n: a.idle_days, max: a.lapse_after_days })} className="max-w-md" />
          <p className="text-caption text-fg-muted">{t("billing.idleHint", { risk: a.at_risk_after_days })}</p>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-card bg-surface-base p-3">
        <p className="flex items-center gap-2 text-small font-semibold">
          <PauseCircle className="h-4 w-4 text-brand-primary" aria-hidden />
          {t("billing.tokens", { n: a.pause_tokens_left })}
        </p>
        <p className="text-caption text-fg-muted">{t("billing.tokensHint", { max: a.pause_max_days })}</p>
        {(a.state === "active_free" || a.state === "at_risk") && a.pause_tokens_left > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <Field id="pause-days" label={t("billing.pauseFor")}>
              {(p) => (
                <Select {...p} value={days} onChange={(e) => setDays(e.target.value)} className="!w-40">
                  {Array.from({ length: a.pause_max_days }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {t("billing.days", { n: d })}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Button variant="secondary" loading={pause.isPending} onClick={() => pause.mutate()}>
              {t("billing.pause")}
            </Button>
          </div>
        )}
        {a.state === "paused" && (
          <Button variant="secondary" className="self-start" loading={resume.isPending} onClick={() => resume.mutate()}>
            {t("access.resumeNow")}
          </Button>
        )}
      </div>

      {a.state === "lapsed" && a.comeback.available && (
        <div className="flex flex-col gap-2 rounded-card bg-brand-secondary/20 p-3">
          <p className="text-small font-semibold">{t("billing.comebackTitle")}</p>
          <p className="text-small">{t("billing.comebackBody", { n: a.comeback.required_units })}</p>
          <Button variant="secondary" className="self-start" loading={comeback.isPending} onClick={() => comeback.mutate()}>
            {t("access.startComeback")}
          </Button>
        </div>
      )}
      {error && <p role="alert" className="text-small text-status-danger">{errorMessage(error)}</p>}
    </Card>
  );
}

function PayCard() {
  const t = useT();
  const qc = useQueryClient();
  const me = useMe();
  const plans = useQuery({ queryKey: qk.plans, queryFn: api.plans });
  const [planId, setPlanId] = React.useState("monthly");
  const [channel, setChannel] = React.useState<"momo" | "card">("momo");
  const [phone, setPhone] = React.useState("");
  const [network, setNetwork] = React.useState<MomoNetwork | "">("");
  const [intent, setIntent] = React.useState<PaymentIntent | null>(null);
  const keyRef = React.useRef(newIdempotencyKey());

  React.useEffect(() => {
    if (me.data?.phone && !phone) {
      setPhone(me.data.phone);
      setNetwork(networkFor(me.data.phone));
    }
  }, [me.data?.phone, phone]);

  // Plan codes come from the server, so start on its first plan when the default isn't one.
  React.useEffect(() => {
    if (plans.data?.length && !plans.data.some((p) => p.id === planId)) setPlanId(plans.data[0]!.id);
  }, [plans.data, planId]);

  const pay = useMutation({
    mutationFn: () => api.createPaymentIntent({ plan_id: planId, channel, network: network || undefined, phone: channel === "momo" ? phone : undefined }, keyRef.current),
    onSuccess: (next) => {
      if (next.status === "pending") rememberPayment(next.reference);
      setIntent(next);
    },
    // A corrected form is a new attempt, so it gets a new key instead of an idempotency conflict.
    onError: () => {
      keyRef.current = newIdempotencyKey();
    },
  });
  // A reload mid-payment picks the payment up again from the server, by its reference.
  React.useEffect(() => {
    const reference = pendingPayment();
    if (!reference) return;
    let live = true;
    api.getPayment(reference).then(
      (found) => {
        if (!live) return;
        if (found.status === "pending") setIntent((cur) => cur ?? found);
        else forgetPayment(reference);
      },
      () => forgetPayment(reference),
    );
    return () => {
      live = false;
    };
  }, []);
  const [code, setCode] = React.useState("");
  const sendCode = useMutation({
    mutationFn: () => api.submitPaymentCode(intent!.reference, code.trim()),
    onSuccess: (next) => {
      setCode("");
      setIntent(next);
    },
  });
  const status = useQuery({
    queryKey: ["payment", intent?.reference, intent?.needs_code],
    queryFn: () => api.getPayment(intent!.reference),
    enabled: !!intent && intent.status === "pending",
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "pending" ? false : 2000),
  });
  // Polling reads the payment's state; whether the network asked for a code comes from the charge.
  const askingForCode = status.data?.status === "pending" && intent?.needs_code;
  const live = status.data ? { ...status.data, needs_code: askingForCode || undefined, message: askingForCode ? intent?.message : status.data.message } : intent;
  const liveStatus = live?.status;
  const liveReference = live?.reference;
  React.useEffect(() => {
    if (liveStatus === "succeeded") {
      void qc.invalidateQueries({ queryKey: qk.access });
      void qc.invalidateQueries({ queryKey: qk.payments });
    }
    if (liveReference && liveStatus !== "pending") forgetPayment(liveReference);
  }, [liveStatus, liveReference, qc]);

  const plan = plans.data?.find((p) => p.id === planId);
  const err = pay.error ? fieldError(pay.error) : null;
  const startOver = () => {
    keyRef.current = newIdempotencyKey(); // a new attempt gets a new key
    if (intent) forgetPayment(intent.reference);
    setIntent(null);
    pay.reset();
  };

  if (live && live.status === "pending")
    return (
      <Card role="status" className="flex flex-col items-start gap-3 p-5">
        <h2 className="flex items-center gap-2 text-h2">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> {t(live.channel === "card" ? "billing.waitingCard" : "billing.waiting")}
        </h2>
        <p className="text-body">{live.message}</p>
        {live.channel === "card" && live.authorization_url?.startsWith("https://") && (
          <a href={live.authorization_url} className="inline-flex min-h-touch items-center gap-2 rounded-input bg-brand-primary px-4 text-small font-semibold text-brand-on">
            <CreditCard className="h-4 w-4" aria-hidden /> {t("billing.goToCard")}
          </a>
        )}
        {live.needs_code && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendCode.mutate();
            }}
            noValidate
          >
            <Field id="momo-code" label={t("billing.codeLabel")} error={sendCode.error ? errorMessage(sendCode.error) : undefined}>
              {(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="!w-40" />}
            </Field>
            <Button type="submit" loading={sendCode.isPending} disabled={code.trim().length < 4}>
              {t("billing.sendCode")}
            </Button>
          </form>
        )}
        <p className="text-small text-fg-muted">{t("billing.reference", { ref: live.reference })}</p>
      </Card>
    );
  if (live && live.status === "succeeded")
    return (
      <Card role="status" className="flex flex-col items-start gap-3 p-5">
        <h2 className="flex items-center gap-2 text-h2">
          <CheckCircle2 className="h-5 w-5 text-status-success" aria-hidden /> {t("billing.paid")}
        </h2>
        <p className="text-body">{t("billing.paidBody", { amount: formatGhs(live.amount_pesewas) })}</p>
        <p className="text-small text-fg-muted">{t("billing.reference", { ref: live.reference })}</p>
      </Card>
    );

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-h2">{t("billing.plansTitle")}</h2>
      {live?.status === "failed" && (
        <p role="alert" className="flex items-start gap-2 rounded-card bg-status-danger/10 p-3 text-small">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden /> {live.message}
        </p>
      )}
      {plans.isError ? (
        <ErrorState mascot="concerned" message={errorMessage(plans.error)} onRetry={() => plans.refetch()} />
      ) : !plans.data ? (
        <SkeletonRows rows={2} />
      ) : plans.data.length === 0 ? (
        <p className="text-small text-fg-muted">{t("billing.noPlans")}</p>
      ) : (
        <div role="radiogroup" aria-label={t("billing.plansTitle")} className="grid gap-2 sm:grid-cols-2">
          {plans.data.map((p) => (
            <label key={p.id} className={cn("flex cursor-pointer flex-col gap-0.5 rounded-card px-3 py-2", planId === p.id ? "bg-brand-primary/10" : "bg-surface-sunken hover:bg-surface-sunken")}>
              {/* Name above price so both stay on one line each in the narrower two-column layout. */}
              <span className="flex items-center gap-2 text-body font-semibold">
                <input type="radio" name="plan" className="h-4 w-4 shrink-0 accent-[rgb(var(--brand-primary))]" checked={planId === p.id} onChange={() => setPlanId(p.id)} />
                {p.name}
              </span>
              <span className="whitespace-nowrap text-h3">{formatGhs(p.amount_pesewas)}</span>
              <span className="text-caption text-fg-muted">{p.description}</span>
            </label>
          ))}
        </div>
      )}
      {USE_MOCK && <p className="text-caption text-fg-muted">{t("billing.placeholderPrices")}</p>}

      <div role="radiogroup" aria-label={t("billing.method")} className="grid grid-cols-2 gap-2">
        {(
          [
            ["momo", Smartphone],
            ["card", CreditCard],
          ] as const
        ).map(([c, Icon]) => (
          <label key={c} className={cn("flex min-h-touch cursor-pointer items-center justify-center gap-2 rounded-input text-small font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-primary", channel === c ? "bg-brand-primary text-brand-on" : "bg-surface-sunken hover:bg-surface-sunken")}>
            <input type="radio" name="method" className="sr-only" checked={channel === c} onChange={() => setChannel(c)} />
            <Icon className="h-4 w-4" aria-hidden />
            {t(`billing.${c}`)}
          </label>
        ))}
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          pay.mutate();
        }}
        noValidate
      >
        {channel === "momo" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="momo-phone" label={t("billing.momoNumber")} error={err?.field === "phone" ? err.message : undefined}>
              {(p) => (
                <Input
                  {...p}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={t("placeholders.momo")}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    const n = networkFor(e.target.value);
                    if (n) setNetwork(n);
                  }}
                />
              )}
            </Field>
            <Field id="momo-network" label={t("billing.network")} error={err?.field === "network" ? err.message : undefined}>
              {(p) => (
                <Select {...p} value={network} onChange={(e) => setNetwork(e.target.value as MomoNetwork)}>
                  <option value="">{t("billing.chooseNetwork")}</option>
                  <option value="mtn">MTN MoMo</option>
                  <option value="telecel">Telecel Cash</option>
                  <option value="airteltigo">AirtelTigo Money</option>
                </Select>
              )}
            </Field>
          </div>
        ) : (
          <p className="text-small text-fg-muted">{t("billing.cardNote")}</p>
        )}
        {USE_MOCK && channel === "momo" && <p className="text-caption text-fg-muted">{t("billing.mockDecline")}</p>}
        {err && !err.field && <p role="alert" className="text-small text-status-danger">{err.message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" loading={pay.isPending} disabled={!plan}>
            {plan ? t("billing.payAmount", { amount: formatGhs(plan.amount_pesewas) }) : t("billing.pay")}
          </Button>
          {live?.status === "failed" && (
            <Button type="button" variant="ghost" onClick={startOver}>
              {t("billing.tryAgain")}
            </Button>
          )}
        </div>
        <p className="text-caption text-fg-muted">{t("billing.pinNote")}</p>
      </form>
    </Card>
  );
}

function History() {
  const t = useT();
  const q = useQuery({ queryKey: qk.payments, queryFn: api.myPayments });
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-h2">{t("billing.historyTitle")}</h2>
      {q.isError ? (
        <ErrorState mascot="concerned" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <SkeletonRows rows={1} />
      ) : q.data.length === 0 ? (
        <p className="text-small text-fg-muted">{t("billing.noPayments")}</p>
      ) : (
        <ul className="flex flex-col">
          {q.data.map((p) => (
            <li key={p.reference} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-small">
              <span className="min-w-[7rem] font-semibold">{fmt(p.created_at)}</span>
              <span className="flex-1">
                {p.plan_name} · {p.method}
              </span>
              <span className="font-semibold">{formatGhs(p.amount_pesewas)}</span>
              <Chip tone={p.status === "succeeded" ? "success" : p.status === "failed" ? "danger" : "neutral"}>{t(`billing.status.${p.status}`)}</Chip>
              <span className="w-full text-caption text-fg-muted">{t("billing.receiptEmailed", { ref: p.reference })}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function BillingPage() {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <PageRail>
        <RailCard label={t("pages.billing.railLabel")} status={t("pages.billing.railStatus")}>
          {t("pages.billing.railBody")}
        </RailCard>
      </PageRail>
      {/* No Kobi on payment screens (§20.3). */}
      <PageHero size="md" eyebrow={t("pages.billing.label")} lead={t("pages.billing.lead")} accent={t("pages.billing.accent")} lede={t("pages.billing.lede")} />
      {api.capabilities.billing ? (
        <>
          {/* Side by side on wide screens so the page fits without scrolling. */}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <AccessCard />
              <History />
            </div>
            <PayCard />
          </div>
        </>
      ) : (
        <>
          <AccessCard />
          <Callout kind="key" title={t("billing.notConnectedTitle")}>
            {t("billing.notConnectedBody")}
          </Callout>
        </>
      )}
    </div>
  );
}
