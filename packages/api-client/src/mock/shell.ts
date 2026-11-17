/*
 * Mock lab backend. The real lab is a gVisor container reached through the
 * Django Channels WebSocket proxy (§14.3). In mock mode the "container" is this
 * tiny command emulator so the lab screen, timer and "Check my work" can be
 * exercised end to end without infrastructure.
 */
export interface MockLabState {
  telnetRunning: boolean;
  files: Record<string, string>;
  blockedIps: string[];
  kind: "terminal" | "sql" | "notebook" | "cloud";
}

const sessions = new Map<string, MockLabState>();

export function getMockLabState(sessionId: string, kind: MockLabState["kind"] = "terminal"): MockLabState {
  let s = sessions.get(sessionId);
  if (!s) {
    s = { telnetRunning: true, files: { "/home/learner/notes.txt": "Remember: only scan what you own.\n" }, blockedIps: [], kind };
    sessions.set(sessionId, s);
  }
  return s;
}

export function resetMockLab(sessionId: string) {
  sessions.delete(sessionId);
}

export function execMockCommand(sessionId: string, line: string): string {
  const s = getMockLabState(sessionId);
  const cmd = line.trim();
  if (!cmd) return "";

  if (s.kind === "sql") {
    if (/^select .*from auth_events/i.test(cmd)) {
      return " src_ip    | failures\n-----------+---------\n 10.0.0.5  |      41\n 10.0.0.9  |       7\n(2 rows)";
    }
    const ins = cmd.match(/^insert into blocked_ips.*values\s*\(\s*'([\d.]+)'/i);
    if (ins) {
      s.blockedIps.push(ins[1]!);
      return "INSERT 0 1";
    }
    if (/^select .*from blocked_ips/i.test(cmd)) return s.blockedIps.map((ip) => ` ${ip}`).join("\n") || "(0 rows)";
    if (/^\\d/.test(cmd)) return " auth_events (id, src_ip, user_name, outcome, at)\n blocked_ips (ip)";
    return "ERROR: mock lab understands SELECT ... FROM auth_events, INSERT INTO blocked_ips VALUES ('ip'), and \\d";
  }

  const [bin, ...args] = cmd.split(/\s+/);
  switch (bin) {
    case "help":
      return "Mock lab commands: ss -tuln, sudo systemctl stop telnet, ls, cat <file>, echo <text> > <file>, whoami, clear";
    case "whoami":
      return "learner";
    case "ss":
      return [
        "Netid State  Local Address:Port",
        "tcp   LISTEN 0.0.0.0:22",
        ...(s.telnetRunning ? ["tcp   LISTEN 0.0.0.0:23"] : []),
        "tcp   LISTEN 127.0.0.1:5432",
      ].join("\n");
    case "sudo":
    case "systemctl": {
      const rest = bin === "sudo" ? args : [bin, ...args];
      if (rest[0] === "systemctl" && rest[1] === "stop" && rest[2] === "telnet") {
        s.telnetRunning = false;
        return "";
      }
      if (rest[0] === "systemctl" && rest[1] === "status") return s.telnetRunning ? "telnet: active (running)" : "telnet: inactive (dead)";
      return `mock: '${rest.join(" ")}' is not available in this lab`;
    }
    case "ls":
      return Object.keys(s.files)
        .map((f) => f.split("/").pop())
        .join("  ");
    case "cat": {
      const path = resolve(args[0] ?? "");
      return s.files[path] ?? `cat: ${args[0]}: No such file or directory`;
    }
    case "echo": {
      const m = cmd.match(/^echo\s+(.*?)\s*(>>?)\s*(\S+)$/);
      if (m) {
        const path = resolve(m[3]!);
        const text = m[1]!.replace(/^["']|["']$/g, "") + "\n";
        s.files[path] = m[2] === ">>" ? (s.files[path] ?? "") + text : text;
        return "";
      }
      return args.join(" ");
    }
    default:
      return `${bin}: command not found (type 'help')`;
  }
}

function resolve(p: string) {
  if (p.startsWith("/")) return p;
  return `/home/learner/${p.replace(/^\.\//, "")}`;
}
