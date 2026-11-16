"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, examApi } from "../lib/api";
import {
  SNAPSHOT_INTERVAL_MS,
  eventCopy,
  flagStatus,
  snapshotCountdown,
  type CameraState,
  type ProctorEventType,
} from "../lib/proctoring";
import { AlertTriangle, ArrowRight, Check, Clock, Lock, ShieldCheck } from "./Icons";

type Props = {
  attemptId: string;
  live: boolean;
  active: boolean;
  onFlagsChange?: (count: number) => void;
};

const CAPTURE_WIDTH = 320;
const CAPTURE_HEIGHT = 240;

export default function ProctoringStrip({ attemptId, live, active, onFlagsChange }: Props) {
  const [flags, setFlags] = useState(0);
  const [pendingSync, setPendingSync] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [camera, setCamera] = useState<CameraState>(live ? "idle" : "unsupported");
  const [cameraError, setCameraError] = useState("");
  const [snapshotAt, setSnapshotAt] = useState<number | null>(null);
  const [lastEvent, setLastEvent] = useState<ProctorEventType | null>(null);
  const [fullscreenExited, setFullscreenExited] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const throttles = useRef<Record<string, number>>({});
  const queue = useRef<ProctorEventType[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fsRef = useRef<boolean | null>(null);

  /* Every flag is counted locally first so the learner sees the same number the
     reviewer will. Live posts are best-effort: an offline flag is queued and
     retried instead of disappearing. */
  const deliver = useCallback(
    async (type: ProctorEventType) => {
      if (!live) return;
      try {
        await examApi.proctorEvent(attemptId, type);
      } catch {
        if (queue.current.length < 20) queue.current.push(type);
      }
      setPendingSync(queue.current.length);
    },
    [attemptId, live],
  );

  const record = useCallback(
    (type: ProctorEventType) => {
      const stamp = Date.now();
      if (stamp - (throttles.current[type] ?? 0) < 4_000) return;
      throttles.current[type] = stamp;
      setFlags(value => value + 1);
      setLastEvent(type);
      void deliver(type);
    },
    [deliver],
  );

  useEffect(() => {
    onFlagsChange?.(flags);
  }, [flags, onFlagsChange]);

  /* ------------------------------------------------------- browser watch */
  useEffect(() => {
    if (!active) return;

    function onVisibility() {
      if (document.visibilityState === "hidden") record("tab_switch");
    }
    function onCopy() {
      record("copy_paste");
    }
    function onContext(event: MouseEvent) {
      event.preventDefault();
      record("right_click");
    }

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onCopy);
    document.addEventListener("contextmenu", onContext);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onCopy);
      document.removeEventListener("contextmenu", onContext);
    };
  }, [active, record]);

  useEffect(() => {
    if (!active) return;
    fsRef.current = Boolean(document.fullscreenElement);
    setFullscreen(Boolean(document.fullscreenElement));

    function onFullscreen() {
      const on = Boolean(document.fullscreenElement);
      setFullscreen(on);
      if (fsRef.current === true && !on) {
        setFullscreenExited(true);
        record("fullscreen_exit");
      }
      fsRef.current = on;
    }

    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, [active, record]);

  async function enterFullscreen() {
    try {
      await document.documentElement.requestFullscreen?.();
      setFullscreenExited(false);
    } catch {
      setCameraError("This browser refused full screen. Keep this window in front and do not switch tabs.");
    }
  }

  /* -------------------------------------------------------- snapshots */
  const capture = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    canvas.width = CAPTURE_WIDTH;
    canvas.height = CAPTURE_HEIGHT;
    context.drawImage(video, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);
    const blob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, "image/jpeg", 0.6),
    );
    if (!blob) return;
    const form = new FormData();
    form.append("image", blob, "snapshot.jpg");
    try {
      await examApi.proctorEvent(attemptId, "snapshot", form);
      setSnapshotAt(Date.now());
      setLastEvent("snapshot");
      setCameraError("");
    } catch (error) {
      const detail = error instanceof ApiError ? error : null;
      if (detail?.code === "SNAPSHOT_TOO_FREQUENT") {
        setSnapshotAt(Date.now());
        return;
      }
      setCameraError(
        detail?.message || "A snapshot could not be sent. Keep the camera on and stay on this page.",
      );
    }
  }, [attemptId]);

  useEffect(() => {
    if (!active || !live) return;
    let cancelled = false;
    let interval = 0;
    const video = videoRef.current;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera("unsupported");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: CAPTURE_WIDTH, height: CAPTURE_HEIGHT },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        setCamera("granted");
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        window.setTimeout(() => {
          if (!cancelled) void capture();
        }, 2_500);
        interval = window.setInterval(() => {
          void capture();
        }, SNAPSHOT_INTERVAL_MS);
      } catch (error) {
        if (cancelled) return;
        setCamera("denied");
        const name = error instanceof DOMException ? error.name : "";
        setCameraError(
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow it in the address bar and reload — without snapshots a reviewer has less to go on."
            : "The camera is not available. Check that no other app is using it, then reload.",
        );
      }
    }

    void start();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (video) {
        const stream = video.srcObject as MediaStream | null;
        stream?.getTracks().forEach(track => track.stop());
        video.srcObject = null;
      }
    };
  }, [active, capture, live]);

  useEffect(() => {
    if (camera !== "granted" || !active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [active, camera]);

  /* Retry queued flags once the network comes back. */
  useEffect(() => {
    if (!live || !active) return;
    const timer = window.setInterval(() => {
      const type = queue.current.shift();
      if (!type) return;
      setPendingSync(queue.current.length);
      void examApi.proctorEvent(attemptId, type).catch(() => {
        if (queue.current.length < 20) queue.current.push(type);
        setPendingSync(queue.current.length);
      });
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [active, attemptId, live]);

  const status = flagStatus(flags);
  const countdown = snapshotCountdown(snapshotAt, now);
  const cameraLabel =
    camera === "granted"
      ? snapshotAt === null
        ? "Snapshot starting"
        : `Snapshot in ${countdown}s`
      : camera === "denied"
        ? "Camera blocked"
        : camera === "unsupported"
          ? "No camera"
          : "Camera checking";

  return (
    <>
      <section className={`proctor-strip ${status.tone}`} aria-label="Integrity monitor">
        <div className="proctor-strip-id">
          <ShieldCheck />
          <span className="mono-label">INTEGRITY // {live ? "LIVE" : "PREVIEW"}</span>
        </div>

        <div className="proctor-flag-meter">
          <div className="proctor-flag-head">
            <strong>{status.label}</strong>
            <span className="mono-label">REVIEW AT {status.threshold + 1}</span>
          </div>
          <div
            className="proctor-flag-track"
            role="img"
            aria-label={`${flags} integrity flags, admin review at ${status.threshold + 1}`}
          >
            <span style={{ width: `${status.percent}%` }} />
          </div>
          <small>{status.detail}</small>
        </div>

        <div className="proctor-conditions">
          <span className={fullscreen ? "is-ok" : "is-warn"}>
            {fullscreen ? <Check /> : <Lock />} {fullscreen ? "Full screen" : "Windowed"}
          </span>
          <span className={camera === "granted" ? "is-ok" : camera === "denied" ? "is-warn" : ""}>
            <Clock /> {cameraLabel}
          </span>
          {!fullscreen && active ? (
            <button type="button" className="text-button" onClick={() => void enterFullscreen()}>
              Enter full screen
            </button>
          ) : null}
        </div>

        {lastEvent ? (
          <span className="proctor-last" title={eventCopy(lastEvent).detail}>
            Last: {eventCopy(lastEvent).label}
          </span>
        ) : null}
        {pendingSync > 0 ? (
          <span className="proctor-unsynced">{pendingSync} flag not synced yet</span>
        ) : null}
        {status.review ? <span className="proctor-review">ADMIN REVIEW</span> : null}
      </section>

      {cameraError ? (
        <p className="proctor-camera-error" role="status">
          <AlertTriangle /> {cameraError}
        </p>
      ) : null}

      <video ref={videoRef} className="sr-only" muted playsInline aria-hidden="true" />
      <canvas ref={canvasRef} className="sr-only" aria-hidden="true" />

      {fullscreenExited && active ? (
        <div
          className="proctor-veil"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="proctor-veil-title"
        >
          <div className="proctor-veil-card">
            <span className="mono-label">
              <AlertTriangle /> INTEGRITY FLAG
            </span>
            <h2 id="proctor-veil-title">
              Back to
              <br />
              <span>full screen.</span>
            </h2>
            <p>
              Leaving full screen was logged. {status.review
                ? "This attempt is already with an admin; they will see every flag."
                : "One more flag and the attempt goes to an admin before your result is released."}
            </p>
            <div className="proctor-veil-actions">
              <button
                type="button"
                className="ui-button ui-button--primary"
                onClick={() => void enterFullscreen()}
              >
                Return to full screen <ArrowRight />
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => setFullscreenExited(false)}
              >
                Continue windowed — already recorded
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
