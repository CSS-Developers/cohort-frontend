"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useLocale } from "./LocaleProvider";
import Kobi from "./Kobi";
import { KobiCallout } from "./KobiProvider";
import type { MessageKey } from "../lib/i18n";

function greetingFor(hour: number): MessageKey {
  if (hour < 12) return "greeting.morning";
  if (hour < 18) return "greeting.afternoon";
  return "greeting.evening";
}

export default function DashboardGreeting() {
  const { status, firstName, mode } = useAuth();
  const { t, formatDate } = useLocale();
  const [greeting, setGreeting] = useState<MessageKey>("greeting.default");

  useEffect(() => {
    setGreeting(greetingFor(new Date().getHours()));
  }, []);

  const today = formatDate(new Date()).toUpperCase();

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
        <span className="mono-label">{t("greeting.label", { date: today })}</span>
        <h1>
          {t(greeting)},
          <br />
          <span>{firstName}.</span>
        </h1>
        <p>
          {t("greeting.lede")}
          {mode === "offline" ? ` ${t("greeting.offlineNote")}` : ""}
        </p>
      </div>
      <Kobi pose="hello" size={104} decorative className="dashboard-kobi" />
      <KobiCallout event="welcome" />
    </div>
  );
}
