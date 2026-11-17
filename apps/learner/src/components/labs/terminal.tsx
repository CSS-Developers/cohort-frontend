"use client";
import * as React from "react";
import "@xterm/xterm/css/xterm.css";
import { Skeleton, useT } from "@cohort/ui";
import { USE_MOCK } from "@/lib/api";

/**
 * Browser terminal (xterm.js). In production it connects to the Django Channels
 * WebSocket proxy with the session's one-time token (§14.3). In mock mode it
 * drives the small command emulator from the mock API.
 */
export function LabTerminal({ sessionId, url, token, prompt = "learner@lab:~$ " }: { sessionId: string; url: string; token?: string; prompt?: string }) {
  const t = useT();
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const [{ Terminal }, { FitAddon }] = await Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit")]);
      if (disposed || !hostRef.current) return;
      const term = new Terminal({
        cursorBlink: true,
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: 14,
        convertEol: true,
        screenReaderMode: true,
        // Terminal is always dark, matching the workspace default (§17.1).
        theme: { background: "#0B0F18", foreground: "#E8ECF2", cursor: "#60A5FA", selectionBackground: "#2A3243" },
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(hostRef.current);
      fit.fit();
      setLoaded(true);
      const onResize = () => fit.fit();
      window.addEventListener("resize", onResize);

      if (USE_MOCK || url.startsWith("mock://")) {
        const { execMockCommand } = await import("@cohort/api-client/mock");
        let line = "";
        term.writeln("Connected to your lab (demo environment). Type 'help' to see commands.");
        term.write(prompt);
        const sub = term.onData((d) => {
          for (const ch of d) {
            if (ch === "\r") {
              term.write("\r\n");
              if (line.trim() === "clear") term.clear();
              else {
                const out = execMockCommand(sessionId, line);
                if (out) term.writeln(out);
              }
              line = "";
              term.write(prompt);
            } else if (ch === "\u007f") {
              if (line.length) {
                line = line.slice(0, -1);
                term.write("\b \b");
              }
            } else if (ch === "\u0003") {
              line = "";
              term.write("^C\r\n" + prompt);
            } else if (ch >= " ") {
              line += ch;
              term.write(ch);
            }
          }
        });
        cleanup = () => {
          sub.dispose();
          window.removeEventListener("resize", onResize);
          term.dispose();
        };
      } else {
        const ws = new WebSocket(`${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token ?? "")}`);
        ws.binaryType = "arraybuffer";
        ws.onmessage = (e) => term.write(typeof e.data === "string" ? e.data : new Uint8Array(e.data as ArrayBuffer));
        ws.onclose = () => term.writeln("\r\n[connection closed]");
        const sub = term.onData((d) => ws.readyState === WebSocket.OPEN && ws.send(d));
        const sendSize = () => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
        ws.onopen = sendSize;
        const rs = term.onResize(sendSize);
        cleanup = () => {
          sub.dispose();
          rs.dispose();
          ws.close();
          window.removeEventListener("resize", onResize);
          term.dispose();
        };
      }
      term.focus();
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, [sessionId, url, token, prompt]);

  return (
    <div className="relative h-full min-h-[280px] w-full bg-[#0B0F18] p-2" aria-label={t("lab.terminalLabel")} role="region">
      {!loaded && <Skeleton className="absolute inset-2" />}
      <div ref={hostRef} className="h-full w-full" />
    </div>
  );
}
