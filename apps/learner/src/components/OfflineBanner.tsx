"use client";

import { useEffect, useState } from "react";
import { useOfflineSync } from "../lib/offline";
import { Check, RotateCcw } from "./Icons";

export default function OfflineBanner() {
  const { online, queued, syncing, syncNow } = useOfflineSync();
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
        <span>Back online. Your saved work has been synced.</span>
      </div>
    );
  }

  return (
    <div className={`offline-toast ${online ? "is-syncing" : "is-offline"}`} role="status" aria-live="polite">
      <span className="offline-dot" aria-hidden="true" />
      <span className="offline-toast-text">
        {online
          ? syncing
            ? `Back online — sending ${queued} saved ${queued === 1 ? "action" : "actions"}…`
            : `${queued} saved ${queued === 1 ? "action is" : "actions are"} waiting to sync.`
          : "You're offline. Your work is saved and will sync when the connection returns."}
      </span>
      {online && queued > 0 ? (
        <button type="button" className="offline-retry" onClick={() => void syncNow()} disabled={syncing}>
          <RotateCcw /> {syncing ? "Syncing…" : "Sync now"}
        </button>
      ) : null}
      {!online ? (
        <a className="offline-link" href="/offline">
          Offline help
        </a>
      ) : null}
    </div>
  );
}
