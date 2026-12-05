"use client";
/*
 * Where Paystack sends a learner after the card page (PAYSTACK_CALLBACK_URL on the backend points
 * here). The address carries only `?reference=` (and the same value as `trxref`). Coming back
 * grants nothing by itself (§8.1): the page asks the server to re-check the payment with the
 * provider and then reads the result the server recorded. Everything comes from the address and
 * the server, so reloading this page is always safe.
 */
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { buttonClasses, Card, PageHero, SkeletonCard, useT } from "@cohort/ui";
import { ApiRequestError } from "@cohort/api-client";
import { api, errorCode, errorMessage, qk } from "@/lib/api";
import { formatGhs } from "@/lib/format";
import { forgetPayment } from "@/lib/pending-payment";

/** Read the result every few seconds, and ask for a fresh provider check now and then. */
const POLL_MS = 3000;
const RECHECK_MS = 20000;
/** After this the page stops waiting and says so; the webhook still settles the payment later. */
const GIVE_UP_MS = 120000;

const isNotFound = (e: unknown) => (e instanceof ApiRequestError && e.status === 404) || errorCode(e) === "INTENT_NOT_FOUND";

function ReturnStatus({ reference }: { reference: string }) {
  const t = useT();
  const qc = useQueryClient();
  const [since, setSince] = React.useState(() => Date.now());
  const [now, setNow] = React.useState(() => Date.now());
  const slow = now - since > GIVE_UP_MS;

  const check = useMutation({ mutationFn: () => api.checkPayment(reference) });
  const status = useQuery({
    queryKey: ["payment-return", reference],
    queryFn: () => api.getPayment(reference),
    retry: (n, e) => !isNotFound(e) && n < 2,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "pending") || slow ? false : POLL_MS,
  });
  const state = status.data?.status;

  // Ask once on arrival, then every so often while the result is still open.
  const checkRef = React.useRef(check.mutate);
  checkRef.current = check.mutate;
  React.useEffect(() => {
    checkRef.current();
  }, [since]);
  React.useEffect(() => {
    if (state !== "pending" || slow) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const recheck = setInterval(() => checkRef.current(), RECHECK_MS);
    return () => {
      clearInterval(tick);
      clearInterval(recheck);
    };
  }, [state, slow]);

  React.useEffect(() => {
    if (state === "succeeded") {
      void qc.invalidateQueries({ queryKey: qk.access });
      void qc.invalidateQueries({ queryKey: qk.payments });
    }
    if (state === "succeeded" || state === "failed") forgetPayment(reference);
  }, [state, qc, reference]);

  const again = () => {
    setSince(Date.now());
    setNow(Date.now());
    void status.refetch();
  };

  if (status.isError) {
    return (
      <Card role="alert" className="flex flex-col items-start gap-3 p-5">
        <h2 className="flex items-center gap-2 text-h2">
          <XCircle className="h-5 w-5 text-status-danger" aria-hidden /> {t(isNotFound(status.error) ? "billing.return.notFoundTitle" : "billing.return.failedTitle")}
        </h2>
        <p className="text-body">{isNotFound(status.error) ? t("billing.return.notFound") : errorMessage(status.error)}</p>
        <p className="text-small text-fg-muted">{t("billing.reference", { ref: reference })}</p>
        <div className="flex flex-wrap gap-2">
          {!isNotFound(status.error) && (
            <button type="button" className={buttonClasses("secondary")} onClick={again}>
              {t("billing.return.checkAgain")}
            </button>
          )}
          <Link href="/billing" className={buttonClasses("ghost")}>
            {t("billing.return.backToBilling")}
          </Link>
        </div>
      </Card>
    );
  }
  if (!status.data) return <SkeletonCard lines={2} />;
  const p = status.data;

  if (p.status === "succeeded")
    return (
      <Card role="status" className="flex flex-col items-start gap-3 p-5">
        <h2 className="flex items-center gap-2 text-h2">
          <CheckCircle2 className="h-5 w-5 text-status-success" aria-hidden /> {t("billing.paid")}
        </h2>
        <p className="text-body">{t("billing.paidBody", { amount: formatGhs(p.amount_pesewas) })}</p>
        <p className="text-small text-fg-muted">{t("billing.reference", { ref: p.reference })}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/" className={buttonClasses("primary")}>
            {t("billing.return.continueLearning")}
          </Link>
          <Link href="/billing" className={buttonClasses("ghost")}>
            {t("billing.return.backToBilling")}
          </Link>
        </div>
      </Card>
    );

  if (p.status === "failed")
    return (
      <Card role="alert" className="flex flex-col items-start gap-3 p-5">
        <h2 className="flex items-center gap-2 text-h2">
          <XCircle className="h-5 w-5 text-status-danger" aria-hidden /> {t("billing.return.failedTitle")}
        </h2>
        <p className="text-body">{p.message}</p>
        <p className="text-small text-fg-muted">{t("billing.reference", { ref: p.reference })}</p>
        <Link href="/billing" className={buttonClasses("primary")}>
          {t("billing.tryAgain")}
        </Link>
      </Card>
    );

  return (
    <Card role="status" aria-live="polite" className="flex flex-col items-start gap-3 p-5">
      <h2 className="flex items-center gap-2 text-h2">
        {slow ? <Clock className="h-5 w-5 text-brand-primary" aria-hidden /> : <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
        {t(slow ? "billing.return.slow" : "billing.return.checking")}
      </h2>
      <p className="text-body">{t(slow ? "billing.return.slowBody" : "billing.return.checkingBody")}</p>
      <p className="text-small text-fg-muted">{t("billing.reference", { ref: p.reference })}</p>
      {slow && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClasses("secondary")} onClick={again}>
            {t("billing.return.checkAgain")}
          </button>
          <Link href="/billing" className={buttonClasses("ghost")}>
            {t("billing.return.backToBilling")}
          </Link>
        </div>
      )}
    </Card>
  );
}

function ReturnPage() {
  const t = useT();
  const params = useSearchParams();
  const reference = (params.get("reference") ?? params.get("trxref") ?? "").trim();
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {/* No Kobi on payment screens (§20.3). */}
      <PageHero size="md" eyebrow={t("pages.billing.label")} lead={t("pages.billing.lead")} accent={t("pages.billing.accent")} lede={t("pages.billing.lede")} />
      {reference ? (
        <ReturnStatus reference={reference} />
      ) : (
        <Card className="flex flex-col items-start gap-3 p-5">
          <p className="text-body">{t("billing.return.noReference")}</p>
          <Link href="/billing" className={buttonClasses("primary")}>
            {t("billing.return.backToBilling")}
          </Link>
        </Card>
      )}
    </div>
  );
}

export default function BillingReturnPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <React.Suspense fallback={<SkeletonCard lines={2} />}>
      <ReturnPage />
    </React.Suspense>
  );
}
