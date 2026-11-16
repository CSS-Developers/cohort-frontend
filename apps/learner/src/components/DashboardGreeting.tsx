"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import Kobi from "./Kobi";
import { KobiCallout } from "./KobiProvider";

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardGreeting() {
  const { status, firstName, mode } = useAuth();
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    setGreeting(greetingFor(new Date().getHours()));
  }, []);

  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });

  if (status === "loading") {
    return (
      <div aria-busy="true">
        <span className="ui-skeleton" style={{ width: 220, height: 12 }} />
        <span className="ui-skeleton" style={{ width: 340, height: 58, marginTop: 18, display: "block" }} />
        <span className="ui-skeleton" style={{ width: 280, height: 12, marginTop: 22, display: "block" }} />
      </div>
    );
  }

  return (
    <div className="dashboard-greeting">
      <div>
        <span className="mono-label">LEARNER HOME // {today.toUpperCase()}</span>
        <h1>
          {greeting},
          <br />
          <span>{firstName}.</span>
        </h1>
        <p>
          One focused session today keeps your technical momentum moving.
          {mode === "offline" ? " You are offline — progress will sync when the connection returns." : ""}
        </p>
      </div>
      <Kobi pose="hello" size={104} decorative className="dashboard-kobi" />
      <KobiCallout event="welcome" />
    </div>
  );
}
