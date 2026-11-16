"use client";

import { useEffect, useState } from "react";
import { useOfflineSync } from "../lib/offline";
import { useLocale } from "./LocaleProvider";
import { Check, RotateCcw } from "./Icons";

export default function OfflineBanner() {
  const { online, queued, syncing, syncNow } = useOfflineSync();
  const { t } = useLocale();
  const [recentlySynced, setRecentlySynced] = useState(false);

  useEffect(() => {
    if (!online || queued > 0) {
      setRecentlySynced(false);
      return;
    }
    if (syncing) return;
    const flag = window.sessionStorage.getItem("cohort_offline_synced");
    if (flag === "1") {
      window.sessionStorage.removeItem("cohort_offline_synced");
      setRecentlySynced(true);
      const timer = window.setTimeout(() => setRecentlySynced(false), 6000);
      return () => window.clearTimeout(timer);
    }
  }, [online, queued, syncing]);

  useEffect(() => {
    if (queued > 0) window.sessionStorage.setItem("cohort_offline_synced", "1");
  }, [queued]);

  if (online && queued === 0 && !recentlySynced) return null;

  if (online && recentlySynced) {
    return (
      <div className="offline-toast is-done" role="status">
        <Check />
        <span>{t("offline.synced")}</span>
      </div>
    );
  }

  return (
    <div className={`offline-toast ${online ? "is-syncing" : "is-offline"}`} role="status" aria-live="polite">
      <span className="offline-dot" aria-hidden="true" />
      <span className="offline-toast-text">
        {online
          ? syncing
            ? t("offline.sending", { count: queued })
            : t("offline.queued", { count: queued })
          : t("offline.offline")}
      </span>
      {online && queued > 0 ? (
        <button type="button" className="offline-retry" onClick={() => void syncNow()} disabled={syncing}>
          <RotateCcw /> {syncing ? t("offline.syncing") : t("offline.syncNow")}
        </button>
      ) : null}
      {!online ? (
        <a className="offline-link" href="/offline">
          {t("offline.help")}
        </a>
      ) : null}
    </div>
  );
}
