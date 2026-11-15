"use client";

import { useEffect, useState } from "react";
import { ApiError, isApiBaseConfigured, paymentApi, type Plan } from "../lib/api";
import { demoPlans, formatPesewas, planInterval } from "../lib/access";
import { ArrowRight, Check, Lock } from "./Icons";

const planDetail: Record<string, { blurb: string; includes: string[]; badge?: string }> = {
  "focused-monthly": {
    blurb:
      "The default way to learn. Billed monthly, cancel any time, full path access from day one.",
    includes: [
      "Every unit in your level, unlocked",
      "Browser labs with a real terminal and SQL",
      "Mentor-reviewed portfolio projects",
      "Mock exams and readiness tracking",
      "Certificates and public verification",
    ],
    badge: "MOST CHOSEN",
  },
  "level-upfront": {
    blurb: "Pay once for a whole level and stop thinking about billing until it is done.",
    includes: [
      "Everything in monthly access",
      "Three months of access in one payment",
      "Two pause tokens for the level",
      "Level certificate when the gate is met",
    ],
  },
  "exam-voucher": {
    blurb:
      "An official vendor exam voucher, bought through Cohort Learn, for when readiness says you are ready.",
    includes: [
      "One official exam voucher",
      "Booking window of twelve months",
      "Readiness report to take to the exam",
      "Result upload and verification",
    ],
    badge: "LATER",
  },
};

const faqs = [
  {
    q: "How do I pay?",
    a: "Mobile money first — MTN MoMo, Telecel Cash and AirtelTigo Money — then cards. You get a prompt on your phone or a hosted card page; nothing is typed into Cohort Learn.",
  },
  {
    q: "When does access start?",
    a: "Only after the provider confirms the payment server to server. A browser redirect on its own never grants access.",
  },
  {
    q: "Can I be charged twice if I retry?",
    a: "No. Each attempt carries one reference, and that reference is processed once even if the provider sends its webhook several times.",
  },
  {
    q: "Where are my receipts?",
    a: "Every successful payment is emailed automatically and listed under Access & billing with its reference, amount and channel.",
  },
  {
    q: "What if I cannot pay?",
    a: "Free access stays free, and a lapsed learner can take the seven-day comeback challenge once per level instead of paying. Sponsored seats and vouchers are granted by an admin without a payment.",
  },
];

function priceLabel(plan: Plan): string {
  return formatPesewas(plan.amount_pesewas, plan.currency || "GHS");
}

export default function PricingPlans() {
  const [plans, setPlans] = useState<Plan[]>(demoPlans);
  const [preview, setPreview] = useState(!isApiBaseConfigured());
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!isApiBaseConfigured()) return;
    let active = true;

    paymentApi
      .plans()
      .then(result => {
        if (!active) return;
        const list = Array.isArray(result) ? result : result.results;
        if (list.length > 0) {
          setPlans(list);
          setPreview(false);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        const status = error instanceof ApiError ? error.status : 0;
        if (status === 0 || status === 404 || status === 405 || status === 501) setPreview(true);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="pricing-page shell">
      <header className="pricing-hero">
        <span className="mono-label">ACCESS // PRICING</span>
        <h1>
          Invest in
          <br />
          <span>real skills.</span>
        </h1>
        <p>
          Free access is genuinely free and never expires. Paying removes the idle clock and adds a
          paid period; it does not unlock a different course.
        </p>
      </header>

      {preview ? (
        <div className="demo-banner">
          <span className="mono-label">PREVIEW PRICING</span>
          <span>
            The payments service is not connected on this server, so these prices are a sample.
            Nothing here can charge you.
          </span>
        </div>
      ) : null}

      <div className="pricing-grid">
        {plans.map(plan => {
          const detail = planDetail[plan.code];
          return (
            <article
              className={`pricing-card ${detail?.badge === "MOST CHOSEN" ? "is-featured" : ""}`}
              key={plan.code}
            >
              {detail?.badge ? <span className="pricing-badge">{detail.badge}</span> : null}
              <span className="mono-label">{plan.code.toUpperCase()}</span>
              <h2>{plan.name}</h2>
              <div className="pricing-amount">
                <strong>{priceLabel(plan)}</strong>
                <small>{planInterval(plan.interval_days)}</small>
              </div>
              <p>{detail?.blurb ?? "Full path access for the paid period."}</p>
              <ul>
                {(detail?.includes ?? ["Full path access", "Labs and projects"]).map(item => (
                  <li key={item}>
                    <Check /> {item}
                  </li>
                ))}
              </ul>
              <a
                className={`ui-button ${detail?.badge === "MOST CHOSEN" ? "ui-button--primary" : "ui-button--secondary"}`}
                href="/access"
              >
                Choose this plan <ArrowRight />
              </a>
            </article>
          );
        })}
      </div>

      <section className="pricing-payment">
        <div>
          <span className="mono-label">HOW PAYMENT WORKS</span>
          <h2>Pay with what you already have.</h2>
          <ol className="pricing-steps">
            <li>
              <span>01</span>
              <div>
                <strong>Pick a plan</strong>
                <small>The server creates a payment intent with one unique reference.</small>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Confirm on your phone or card page</strong>
                <small>Mobile money prompt, or a hosted card page — never card details here.</small>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>The provider calls us back</strong>
                <small>We verify the signature and re-check the transaction server side.</small>
              </div>
            </li>
            <li>
              <span>04</span>
              <div>
                <strong>Access updates</strong>
                <small>Only then does your access state change, and the receipt is emailed.</small>
              </div>
            </li>
          </ol>
        </div>

        <aside className="pricing-side">
          <div className="pricing-side-card">
            <Lock />
            <div>
              <strong>Currency and storage</strong>
              <p>
                Prices are in GHS and stored as whole pesewas, never as floats. What you see is what
                the provider charges.
              </p>
            </div>
          </div>
          <div className="pricing-side-card">
            <Check />
            <div>
              <strong>Refunds and disputes</strong>
              <p>
                An admin can refund from the admin panel through the provider, always with a reason.
                The refund shows in your billing history.
              </p>
            </div>
          </div>
          <div className="pricing-side-card">
            <Check />
            <div>
              <strong>Sponsored seats</strong>
              <p>
                A sponsor or admin can grant paid access to a named learner without a payment. It is
                recorded as a zero-amount transaction against the sponsor.
              </p>
            </div>
          </div>
        </aside>
      </section>

      <section className="pricing-faq">
        <div className="panel-heading">
          <div>
            <span className="mono-label">QUESTIONS</span>
            <h2>Before you pay</h2>
          </div>
          <span className="mono-label">GHS · MOBILE MONEY FIRST</span>
        </div>
        <div className="faq-list">
          {faqs.map((item, index) => (
            <div className={`faq-item ${openFaq === index ? "is-open" : ""}`} key={item.q}>
              <button
                type="button"
                aria-expanded={openFaq === index}
                onClick={() => setOpenFaq(current => (current === index ? null : index))}
              >
                {item.q}
                <span aria-hidden="true">{openFaq === index ? "−" : "+"}</span>
              </button>
              {openFaq === index ? <p>{item.a}</p> : null}
            </div>
          ))}
        </div>
      </section>

      <div className="pricing-cta">
        <div>
          <span className="mono-label">NO PAYMENT YET?</span>
          <h2>Start free and pay only when the clock matters.</h2>
          <p>
            Free access includes the full path, labs, projects and mock exams. The idle clock is the
            only thing a paid plan removes.
          </p>
        </div>
        <div className="pricing-cta-actions">
          <a className="ui-button ui-button--primary" href="/signup">
            Start free <ArrowRight />
          </a>
          <a className="ui-button ui-button--secondary" href="/access">
            See my access
          </a>
        </div>
      </div>
    </main>
  );
}
