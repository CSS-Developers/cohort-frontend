"use client";

import { useState } from "react";
import { ArrowRight } from "./Icons";
import { KobiCallout } from "./KobiProvider";
import { useLocale } from "./LocaleProvider";
import type { MessageKey } from "../lib/i18n";

type AccessState = "active" | "at-risk" | "paused" | "lapsed";

const stateCopy: Record<AccessState, { label: MessageKey; title: MessageKey; body: MessageKey; action: MessageKey }> = {
  active: { label: "access.active.label", title: "access.active.title", body: "access.active.body", action: "access.active.action" },
  "at-risk": { label: "access.atRisk.label", title: "access.atRisk.title", body: "access.atRisk.body", action: "access.atRisk.action" },
  paused: { label: "access.paused.label", title: "access.paused.title", body: "access.paused.body", action: "access.paused.action" },
  lapsed: { label: "access.lapsed.label", title: "access.lapsed.title", body: "access.lapsed.body", action: "access.lapsed.action" },
};

export default function AccessStatus() {
  const [state, setState] = useState<AccessState>("at-risk");
  const { t } = useLocale();
  const copy = stateCopy[state];
  return (
    <>
      <section className={`access-status access-${state}`}><div className="access-status-top"><span className="mono-label">{t(copy.label)}</span><div className="access-switcher">{(["active", "at-risk", "paused", "lapsed"] as AccessState[]).map(option => <button className={state === option ? "is-selected" : ""} key={option} onClick={() => setState(option)}>{option}</button>)}</div></div><h2>{t(copy.title)}</h2><p>{t(copy.body)}</p><div className="access-status-bottom"><span className="access-days">{state === "active" ? "12" : state === "at-risk" ? "4" : "—"} <small>{state === "lapsed" ? t("access.daysSince") : t("access.daysWindow")}</small></span><a className="ui-button ui-button--primary" href={state === "paused" ? "/access?resume=1" : state === "lapsed" ? "/access?comeback=1" : "/learn/software-engineering"}>{t(copy.action)} <ArrowRight /></a></div></section>
      {state === "paused" ? (
        <KobiCallout
          event="offline"
          message="Access is on pause. Your progress is safe until you resume."
        />
      ) : state !== "active" ? (
        <KobiCallout
          event="at-risk"
          message={
            state === "lapsed"
              ? "Your comeback route is open. One short challenge restores full access."
              : "A short session today keeps your access window open."
          }
        />
      ) : null}
    </>
  );
}
