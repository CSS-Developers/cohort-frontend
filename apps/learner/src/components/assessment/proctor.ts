"use client";
/*
 * Lightweight proctoring for platform certification exams (§4.5).
 * - Webcam snapshots every 60 seconds and on tab switch.
 * - Leaving full screen, switching tabs, copy, paste and right-click are blocked or flagged.
 * The server counts flags; more than 3 sends the session to admin review.
 * Start and end are plain functions, so a third-party proctoring service can replace this later.
 */
import * as React from "react";
import type { ProctorEventType } from "@cohort/api-client";
import { api } from "@/lib/api";

let stream: MediaStream | null = null;
let video: HTMLVideoElement | null = null;
/** The camera stream from the exam lobby's webcam check, kept playing so snapshots have a frame. */
export function setProctorStream(s: MediaStream | null) {
  stream = s;
  if (!s) return;
  video = document.createElement("video");
  video.srcObject = s;
  video.muted = true;
  video.playsInline = true;
  void video.play().catch(() => {});
}
export function stopProctorStream() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video = null;
}
export const hasProctorStream = () => !!stream;

function snapshot(): string | null {
  if (!video || video.readyState < 2) return null;
  const canvas = document.createElement("canvas");
  canvas.width = 320; // small JPEG, about 15 KB, so it works on slow connections
  canvas.height = 240;
  try {
    canvas.getContext("2d")?.drawImage(video, 0, 0, 320, 240);
    return canvas.toDataURL("image/jpeg", 0.6);
  } catch {
    return null;
  }
}

export function useProctoring(attemptId: string | null, enabled: boolean) {
  const [flags, setFlags] = React.useState(0);
  const [fullscreen, setFullscreen] = React.useState(true);

  React.useEffect(() => {
    if (!enabled || !attemptId) return;
    const send = (type: ProctorEventType, image?: string | null) =>
      void api
        .proctorEvent(attemptId, { type, image: image ?? undefined })
        .then((r) => setFlags(r.flags))
        .catch(() => {});

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        send("tab_switch");
        send("snapshot", snapshot());
      }
    };
    const onFullscreen = () => {
      const on = !!document.fullscreenElement;
      setFullscreen(on);
      if (!on) send("fullscreen_exit");
    };
    const block = (type: ProctorEventType) => (e: Event) => {
      e.preventDefault();
      send(type);
    };
    const onCopy = block("copy");
    const onPaste = block("paste");
    const onMenu = block("right_click");

    setFullscreen(!!document.fullscreenElement || !document.fullscreenEnabled);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    document.addEventListener("contextmenu", onMenu);
    send("snapshot", snapshot());
    const timer = setInterval(() => send("snapshot", snapshot()), 60_000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("contextmenu", onMenu);
    };
  }, [attemptId, enabled]);

  const enterFullscreen = React.useCallback(() => {
    void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  return { flags, fullscreen, enterFullscreen };
}
