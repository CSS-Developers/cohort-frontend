"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../../../../packages/ui/src/interactive";
import { ApiError, paymentApi, type Plan } from "../lib/api";
import { channelLabel, formatPesewas, planInterval } from "../lib/access";
import { ArrowRight, Check, Lock } from "./Icons";

export type PaymentResult = {
  reference: string;
  status: string;
  authorizationUrl: string | null;
  preview: boolean;
};

export default function PaymentDialog({
  open,
  onClose,
  plans,
  enrollmentId,
  preview,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  plans: Plan[];
  enrollmentId: string;
  preview: boolean;
  onCreated?: (result: PaymentResult) => void;
}) {
  const [planCode, setPlanCode] = useState(plans[0]?.code ?? "");
  const [channel, setChannel] = useState<"mobile_money" | "card">("mobile_money");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<PaymentResult | null>(null);

  useEffect(() => {
    if (!open) {
      setResult(null);
      setError("");
      setNotice("");
      setBusy(false);
      return;
    }
    setPlanCode(plans[0]?.code ?? "");
  }, [open, plans]);

  const plan = plans.find(item => item.code === planCode) ?? plans[0];

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!plan) {
      setError("Choose a plan first.");
      return;
    }
    if (channel === "mobile_money" && phone.trim().length < 9) {
      setError("Enter the mobile money number that will receive the prompt.");
      return;
    }

    setBusy(true);
    try {
      if (preview) {
        const created: PaymentResult = {
          reference: `PREVIEW-${Date.now().toString(36).toUpperCase()}`,
          status: "pending",
          authorizationUrl: null,
          preview: true,
        };
        setResult(created);
        setNotice(
          channel === "mobile_money"
            ? "Preview only — no prompt was sent and no money moved. In live mode the MoMo prompt arrives on your phone."
            : "Preview only — no card page was opened and no money moved.",
        );
        onCreated?.(created);
        return;
      }

      const intent = await paymentApi.createIntent({
        enrollmentId,
        planCode: plan.code,
        channel,
        phone: channel === "mobile_money" ? phone.trim() : undefined,
      });
      const created: PaymentResult = {
        reference: intent.reference,
        status: intent.status,
        authorizationUrl: intent.authorization_url,
        preview: false,
      };
      setResult(created);
      onCreated?.(created);
      if (intent.authorization_url) {
        window.open(intent.authorization_url, "_blank", "noopener,noreferrer");
      }
      setNotice(
        channel === "mobile_money"
          ? "Prompt sent. Approve it on your phone; access changes only after the provider webhook is verified."
          : "Card page opened. Access changes only after the provider confirms the payment server to server.",
      );
    } catch (requestError) {
      if (requestError instanceof ApiError) {
        const unavailable = [0, 404, 405, 501].includes(requestError.status);
        setError(
          unavailable
            ? "The payment service is not switched on for this server yet. Nothing was charged."
            : requestError.message,
        );
      } else {
        setError("The payment could not be started. Nothing was charged.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} title="Pay for access" onClose={onClose}>
      <form className="payment-form" onSubmit={submit}>
        <p className="payment-lede">
          Mobile money first, cards second. Access is granted only after the provider confirms the
          payment server to server — never from the browser redirect.
        </p>

        <fieldset className="payment-plans">
          <legend>Plan</legend>
          {plans.map(item => (
            <label className={item.code === planCode ? "is-selected" : ""} key={item.code}>
              <input
                type="radio"
                name="plan"
                value={item.code}
                checked={item.code === planCode}
                onChange={() => setPlanCode(item.code)}
              />
              <span>
                <strong>{item.name}</strong>
                <small>{planInterval(item.interval_days)}</small>
              </span>
              <em>{formatPesewas(item.amount_pesewas, item.currency)}</em>
            </label>
          ))}
        </fieldset>

        <fieldset className="payment-channel">
          <legend>Pay with</legend>
          <div>
            {(["mobile_money", "card"] as const).map(option => (
              <button
                type="button"
                key={option}
                aria-pressed={channel === option}
                className={channel === option ? "is-selected" : ""}
                onClick={() => setChannel(option)}
              >
                {channelLabel(option)}
              </button>
            ))}
          </div>
        </fieldset>

        {channel === "mobile_money" ? (
          <label>
            Mobile money number
            <input
              value={phone}
              onChange={event => setPhone(event.target.value)}
              inputMode="tel"
              placeholder="024 000 0000"
              autoComplete="tel"
            />
          </label>
        ) : null}

        {plan ? (
          <div className="payment-total">
            <span className="mono-label">TOTAL</span>
            <strong>{formatPesewas(plan.amount_pesewas, plan.currency)}</strong>
            <small>{plan.name}</small>
          </div>
        ) : null}

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="payment-notice" role="status">
            <Check /> {notice}
          </p>
        ) : null}

        {result ? (
          <div className="payment-reference">
            <Lock />
            <div>
              <span className="mono-label">REFERENCE</span>
              <code>{result.reference}</code>
              <small>
                Status {result.status}. Keep this reference for support. The same reference cannot be
                charged twice.
              </small>
            </div>
          </div>
        ) : (
          <button type="submit" className="ui-button ui-button--primary" disabled={busy}>
            {busy
              ? "Starting…"
              : channel === "mobile_money"
                ? "Send the MoMo prompt"
                : "Open the card page"}{" "}
            <ArrowRight />
          </button>
        )}

        <p className="payment-fineprint">
          One reference per attempt, so a retry cannot double-charge. A failed or cancelled payment
          never changes your access state.
        </p>
      </form>
    </Dialog>
  );
}
