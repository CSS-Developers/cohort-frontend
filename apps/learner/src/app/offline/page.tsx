"use client";

import { useEffect, useMemo, useState } from "react";
import LearnerShell from "../../components/LearnerShell";
import { ArrowRight, Check, Clock, RotateCcw, Terminal } from "../../components/Icons";
import { queuedActions, flushQueue, type QueuedAction } from "../../lib/offline";
import type { PathTrack } from "../../lib/catalogue";
import Kobi from "../../components/Kobi";
import { KobiCallout } from "../../components/KobiProvider";

const CACHE_PREFIX = "cohort_path_v1_";

type CachedUnit = { href: string; title: string; track: string };

function readCachedUnits(): CachedUnit[] {
  const units: CachedUnit[] = [];
  try {
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (!key?.startsWith(CACHE_PREFIX)) continue;
      const raw = window.sessionStorage.getItem(key);
      if (!raw) continue;
      const track = JSON.parse(raw) as PathTrack;
      for (const module of track.modules ?? []) {
        for (const unit of module.units ?? []) {
          units.push({
            href: `/learn/${track.slug}/${module.slug}/${unit.slug}`,
            title: unit.title,
            track: track.slug,
          });
        }
      }
    }
  } catch {
    return units;
  }
  return units.slice(0, 12);
}

export default function OfflinePage() {
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<QueuedAction[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState("");
  const [units, setUnits] = useState<CachedUnit[]>([]);

  useEffect(() => {
    const sync = () => setOnline(window.navigator.onLine);
    const syncQueue = () => setQueue(queuedActions());
    sync();
    syncQueue();
    setUnits(readCachedUnits());
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("storage", syncQueue);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("storage", syncQueue);
    };
  }, []);

  const headline = useMemo(
    () => (online ? "You're back online." : "You're offline."),
    [online],
  );

  async function syncNow() {
    setSyncing(true);
    setNotice("");
    try {
      const result = await flushQueue();
      setQueue(queuedActions());
      setNotice(
        result.sent > 0
          ? `Sent ${result.sent} saved ${result.sent === 1 ? "action" : "actions"}.`
          : result.failed > 0
            ? "Still offline. Nothing was lost — try again when the signal returns."
            : "Nothing was waiting to sync.",
      );
    } finally {
      setSyncing(false);
    }
  }

  return (
    <LearnerShell
      rail={
        <div className="rail-card">
          <span className="mono-label">CONNECTION</span>
          <strong className="rail-status">{online ? "ONLINE" : "OFFLINE"}</strong>
          <p>
            {online
              ? "Everything is reachable again. Saved work syncs in the background."
              : "Lessons you have opened stay readable. Work is queued, not lost."}
          </p>
          <a href="/dashboard">
            Back to dashboard <ArrowRight />
          </a>
        </div>
      }
    >
      <div className="offline-page">
        <span className="mono-label">LOW BANDWIDTH // SUPPORT</span>
        <h1>
          {headline.split(" ").slice(0, -1).join(" ")}
          <br />
          <span>{headline.split(" ").slice(-1)[0]}</span>
        </h1>
        <p className="offline-lede">
          Many learners study on a mid-range phone, on mobile data, sometimes during a power cut.
          Nothing you have already done is thrown away when the signal drops.
        </p>

        <Kobi pose="resting" size={96} decorative className="offline-kobi" />
        <KobiCallout
          event="offline"
          message={
            online
              ? "Connection is back. Saved work is syncing on its own."
              : "No network. Your saved work is safe on this device."
          }
        />

        <div className={`offline-state ${online ? "is-online" : "is-offline"}`} role="status">
          <span className="offline-dot" aria-hidden="true" />
          <div>
            <strong>{online ? "Connected" : "No connection detected"}</strong>
            <small>
              {online
                ? "You can keep working. Any queued actions are being sent."
                : "Reading uses almost nothing. New videos and labs wait until you are back."}
            </small>
          </div>
          <button type="button" className="ui-button ui-button--secondary" onClick={() => window.location.reload()}>
            <RotateCcw /> Retry
          </button>
        </div>

        <section className="offline-section">
          <div className="offline-section-head">
            <div>
              <span className="mono-label">SAVED WORK</span>
              <h2>Waiting to sync</h2>
            </div>
            <span className="offline-count">{queue.length}</span>
          </div>
          {queue.length === 0 ? (
            <p className="offline-empty">
              <Check /> Nothing is waiting. Everything you finished has reached the server.
            </p>
          ) : (
            <>
              <ul className="offline-queue">
                {queue.map(item => (
                  <li key={item.id}>
                    <Clock />
                    <div>
                      <strong>{item.label}</strong>
                      <small>
                        {item.method} {item.path} · {new Date(item.createdAt).toLocaleString()}
                        {item.attempts > 0 ? ` · ${item.attempts} failed attempts` : ""}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="ui-button ui-button--primary"
                onClick={() => void syncNow()}
                disabled={syncing || !online}
              >
                {syncing ? "Syncing…" : "Sync now"} <ArrowRight />
              </button>
            </>
          )}
          {notice ? (
            <p className="offline-notice" role="status">
              {notice}
            </p>
          ) : null}
        </section>

        <section className="offline-section">
          <div className="offline-section-head">
            <div>
              <span className="mono-label">CACHED THIS SESSION</span>
              <h2>Lessons you can still read</h2>
            </div>
          </div>
          {units.length === 0 ? (
            <p className="offline-empty">
              Open a lesson while you have signal and it will be listed here next time.
            </p>
          ) : (
            <ul className="offline-lessons">
              {units.map(unit => (
                <li key={unit.href}>
                  <a href={unit.href}>
                    <span>{unit.track}</span>
                    <strong>{unit.title}</strong>
                    <ArrowRight />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="offline-section">
          <div className="offline-section-head">
            <div>
              <span className="mono-label">WHAT WORKS OFFLINE</span>
              <h2>Honest limits</h2>
            </div>
          </div>
          <ul className="offline-limits">
            <li>
              <Check /> Reading lessons you already opened, and their transcripts
            </li>
            <li>
              <Check /> Answering checks and marking a lesson complete — it queues and syncs
            </li>
            <li>
              <Terminal /> Labs need a connection. Their containers run on the server.
            </li>
            <li>
              <Clock /> Exams and proctored sessions always need a live connection.
            </li>
            <li>
              <Clock /> Videos are not downloaded automatically: they cost data you did not agree to.
            </li>
          </ul>
        </section>

        <p className="offline-fineprint">
          Data saver, text size and reduced motion live in{" "}
          <a href="/settings">Account settings</a>.
        </p>
      </div>
    </LearnerShell>
  );
}
