"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Download } from "./Icons";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export default function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIos());

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice.catch(() => ({ outcome: "dismissed" }));
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  if (installed) {
    return (
      <p className="install-note is-done">
        <Check /> Installed. Cohort Learn opens from your home screen, without a browser bar.
      </p>
    );
  }

  if (promptEvent) {
    return (
      <div className="install-card">
        <div>
          <strong>Keep Cohort on your home screen</strong>
          <small>
            Opens full screen, loads faster on repeat visits, and still works when the signal drops.
          </small>
        </div>
        <button type="button" className="ui-button ui-button--primary" onClick={() => void install()}>
          <Download /> Install app <ArrowRight />
        </button>
      </div>
    );
  }

  return (
    <p className="install-note">
      <Download />
      {ios
        ? "On iPhone or iPad: tap Share, then Add to Home Screen."
        : "Your browser decides when to offer an install prompt. In Chrome or Edge, use the install icon in the address bar — or the menu, then Install Cohort Learn."}
    </p>
  );
}
