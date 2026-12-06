"use client";
import * as React from "react";
import "@xterm/xterm/css/xterm.css";
import { Skeleton, useT } from "@cohort/ui";
import { api, errorMessage, USE_MOCK } from "@/lib/api";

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
        // Always dark, in the Cohort console palette (Build Mode): teal and gold prompts, soft red and green.
        lineHeight: 1.35,
        cursorStyle: "block",
        theme: {
          background: "#0C141C",
          foreground: "#E2E8EE",
          cursor: "#FFC81E",
          cursorAccent: "#0C141C",
          selectionBackground: "#26404A",
          black: "#0C141C",
          red: "#FC8181",
          green: "#4ADE80",
          yellow: "#FFC81E",
          blue: "#60A5FA",
          magenta: "#F0876B",
          cyan: "#22C3D1",
          white: "#E2E8EE",
          brightBlack: "#8FA0B0",
          brightRed: "#FCA5A5",
          brightGreen: "#86EFAC",
          brightYellow: "#FDE68A",
          brightBlue: "#93C5FD",
          brightMagenta: "#F8B4A0",
          brightCyan: "#67E8F9",
          brightWhite: "#FFFFFF",
        },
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
        term.writeln("\x1b[36m●\x1b[0m Connected to your lab \x1b[90m(demo environment)\x1b[0m");
        term.writeln("\x1b[90mType \x1b[33mhelp\x1b[90m to see commands.\x1b[0m\r\n");
        const colored = () => term.write(`\x1b[36m${prompt.trimEnd()}\x1b[0m `);
        colored();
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
              colored();
            } else if (ch === "\u007f") {
              if (line.length) {
                line = line.slice(0, -1);
                term.write("\b \b");
              }
            } else if (ch === "\u0003") {
              line = "";
              term.write("^C\r\n");
              colored();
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
        // Each connection needs a fresh one-time token, so ask for one right before connecting.
        let conn: { url: string; token: string };
        try {
          conn = token && url ? { url, token } : await api.openLabTerminal(sessionId);
        } catch (e) {
          term.writeln(`\r\n${errorMessage(e)}`);
          cleanup = () => {
            window.removeEventListener("resize", onResize);
            term.dispose();
          };
          return;
        }
        if (disposed) {
          window.removeEventListener("resize", onResize);
          term.dispose();
          return;
        }
        const ws = new WebSocket(`${conn.url}${conn.url.includes("?") ? "&" : "?"}token=${encodeURIComponent(conn.token)}`);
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
    <div className="flex h-full min-h-[280px] w-full flex-col bg-console" aria-label={t("lab.terminalLabel")} role="region">
      <div className="flex items-center gap-2 bg-white/[0.04] px-3 py-2 font-mono text-caption text-console-muted">
        <span aria-hidden className={loaded ? "h-2 w-2 rounded-pill bg-console-pass" : "h-2 w-2 animate-pulse rounded-pill bg-console-accent"} />
        <span className="truncate">{prompt.replace(/[$>]\s*$/, "").replace(/:$/, "")}</span>
        <span className="ml-auto">{loaded ? t("lab.connected") : t("lab.connecting")}</span>
      </div>
      <div className="relative min-h-0 flex-1 px-3 py-2">
        {!loaded && <Skeleton className="absolute inset-3 bg-white/5" />}
        <div ref={hostRef} className="h-full w-full" />
      </div>
    </div>
  );
}
