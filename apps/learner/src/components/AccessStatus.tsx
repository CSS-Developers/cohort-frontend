"use client";

import { useState } from "react";
import { ArrowRight } from "./Icons";
import { KobiCallout } from "./KobiProvider";

type AccessState = "active" | "at-risk" | "paused" | "lapsed";

const stateCopy: Record<AccessState, { label: string; title: string; body: string; action: string }> = {
  active: { label: "ACCESS // ACTIVE", title: "You are clear to keep building.", body: "Your learning access is active. Keep your weekly momentum and your progress will stay unlocked.", action: "View learning path" },
  "at-risk": { label: "ACCESS // AT RISK", title: "Your access needs attention.", body: "You have been inactive for four days. Complete one focused session before the access window closes.", action: "Continue learning" },
  paused: { label: "ACCESS // PAUSED", title: "Your learning is on pause.", body: "Your progress is safe and submissions are read-only until you resume your access.", action: "Resume learning" },
  lapsed: { label: "ACCESS // LAPSED", title: "Your comeback route is ready.", body: "Complete a short comeback challenge or choose a plan to restore full learning access.", action: "Start comeback" },
};

export default function AccessStatus() {
  const [state, setState] = useState<AccessState>("at-risk");
  const copy = stateCopy[state];
  return (
    <>
      <section className={`access-status access-${state}`}><div className="access-status-top"><span className="mono-label">{copy.label}</span><div className="access-switcher">{(["active", "at-risk", "paused", "lapsed"] as AccessState[]).map(option => <button className={state === option ? "is-selected" : ""} key={option} onClick={() => setState(option)}>{option}</button>)}</div></div><h2>{copy.title}</h2><p>{copy.body}</p><div className="access-status-bottom"><span className="access-days">{state === "active" ? "12" : state === "at-risk" ? "4" : "—"} <small>{state === "lapsed" ? "days since activity" : "days active window"}</small></span><a className="ui-button ui-button--primary" href={state === "paused" ? "/access?resume=1" : state === "lapsed" ? "/access?comeback=1" : "/learn/software-engineering"}>{copy.action} <ArrowRight /></a></div></section>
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
