/*
 * Mock question bank and exam blueprints (§4). Sample content only.
 * Every question here is original (§4.6: no real or leaked vendor items). Domains and weights
 * follow the published SY0-701 objectives. Answer keys live only in the mock "server";
 * the client receives QuestionView objects without them.
 */
import type { ExamDomain, ExamKind, QuestionView, SampleTest } from "../types";

export const DOMAINS: ExamDomain[] = [
  { code: "1", name: "General Security Concepts", weight: 12 },
  { code: "2", name: "Threats, Vulnerabilities and Mitigations", weight: 22 },
  { code: "3", name: "Security Architecture", weight: 18 },
  { code: "4", name: "Security Operations", weight: 28 },
  { code: "5", name: "Security Program Management and Oversight", weight: 20 },
];

export type AnswerKey =
  | { type: "single"; answer: string }
  | { type: "multi"; answer: string[] }
  | { type: "order"; answer: string[] }
  | { type: "match"; answer: Record<string, string> }
  | { type: "fill"; accept: string[]; regex?: string }
  | { type: "code"; tests: SampleTest[] }
  | { type: "pbq"; accept: string[] }
  | { type: "scenario"; answer: Record<string, string> };

export interface SeedQuestion {
  id: string;
  domain: string;
  objective: string;
  /** Pilot items are mixed in unscored to gather statistics (§4.1). */
  pilot?: boolean;
  view: QuestionView;
  key: AnswerKey;
  explanation: string;
}

const opts = (...texts: string[]) => texts.map((text, i) => ({ id: String.fromCharCode(97 + i), text }));

export const QUESTIONS: SeedQuestion[] = [
  /* ---------- Domain 1: General Security Concepts ---------- */
  {
    id: "q-101", domain: "1", objective: "SY0-701 1.2",
    view: { type: "single", stem: "Someone changed patient records in a clinic database without anyone noticing. Which security goal failed?", options: opts("Confidentiality", "Integrity", "Availability", "Non-repudiation") },
    key: { type: "single", answer: "b" },
    explanation: "Integrity means data is only changed by people allowed to change it, and changes can be detected.",
  },
  {
    id: "q-102", domain: "1", objective: "SY0-701 1.2",
    view: { type: "multi", stem: "Which TWO are real multifactor authentication?", options: opts("A password and a PIN", "A password and a code from an authenticator app", "A fingerprint and a smart card", "Two different passwords"), choose: 2 },
    key: { type: "multi", answer: ["b", "c"] },
    explanation: "Multifactor means different kinds of factor: something you know, have or are. A password and a PIN are both things you know.",
  },
  {
    id: "q-103", domain: "1", objective: "SY0-701 1.2",
    view: { type: "fill", stem: "What is the principle of giving each user only the permissions they need to do their job?", placeholder: "Two words" },
    key: { type: "fill", accept: ["least privilege"], regex: "^(the )?(principle of )?least[ -]privilege$" },
    explanation: "Least privilege limits the damage a mistake or a stolen account can do.",
  },
  {
    id: "q-104", domain: "1", objective: "SY0-701 1.1",
    view: {
      type: "match",
      stem: "Match each control to its category.",
      items: [{ id: "i1", text: "A firewall rule that blocks port 23" }, { id: "i2", text: "A written password policy" }, { id: "i3", text: "A badge reader on the server room door" }],
      categories: [{ id: "tech", text: "Technical" }, { id: "man", text: "Managerial" }, { id: "phys", text: "Physical" }],
    },
    key: { type: "match", answer: { i1: "tech", i2: "man", i3: "phys" } },
    explanation: "Technical controls are enforced by systems, managerial controls are policies and plans, physical controls protect places and hardware.",
  },
  /* ---------- Domain 2: Threats, Vulnerabilities and Mitigations ---------- */
  {
    id: "q-201", domain: "2", objective: "SY0-701 2.2",
    view: { type: "single", stem: "Staff get an email asking them to \"confirm payroll details\" on a site with a look-alike domain. What is this?", options: opts("Phishing", "A DDoS attack", "SQL injection", "A brute-force attack") },
    key: { type: "single", answer: "a" },
    explanation: "Phishing tricks people into giving away details, often with look-alike domains and urgent requests.",
  },
  {
    id: "q-202", domain: "2", objective: "SY0-701 2.4",
    view: { type: "single", stem: "A log shows 40 failed logins for one account from one IP in a minute, then a successful login. What most likely happened?", options: opts("A password spraying test by IT", "A brute-force attack that succeeded", "A normal user who forgot their password", "A network outage") },
    key: { type: "single", answer: "b" },
    explanation: "Many rapid failures from one source followed by a success is the classic sign of a brute-force attack that worked.",
  },
  {
    id: "q-203", domain: "2", objective: "SY0-701 2.5",
    view: { type: "multi", stem: "Which TWO reduce the risk of SQL injection?", options: opts("Parameterised queries", "Validating input on the server", "Longer user passwords", "Closing port 443"), choose: 2 },
    key: { type: "multi", answer: ["a", "b"] },
    explanation: "Parameterised queries keep data separate from SQL code, and server-side validation rejects unexpected input.",
  },
  {
    id: "q-204", domain: "2", objective: "SY0-701 2.3",
    view: { type: "fill", stem: "Which port does Telnet use by default?", placeholder: "Port number" },
    key: { type: "fill", accept: ["23"] },
    explanation: "Telnet listens on port 23 and sends everything, including passwords, unencrypted.",
  },
  {
    id: "q-205", domain: "2", objective: "SY0-701 2.4",
    view: {
      type: "pbq",
      stem: "Performance-based: read the log, then answer.",
      artifact: {
        title: "/var/log/auth.log (excerpt)",
        content:
          "Nov 16 09:12:01 srv sshd[812]: Failed password for root from 10.0.0.5 port 50122 ssh2\nNov 16 09:12:02 srv sshd[812]: Failed password for root from 10.0.0.5 port 50124 ssh2\nNov 16 09:12:04 srv sshd[815]: Accepted publickey for akua from 10.0.0.9 port 51002 ssh2\nNov 16 09:12:05 srv sshd[812]: Failed password for admin from 10.0.0.5 port 50130 ssh2\nNov 16 09:12:09 srv sshd[820]: Failed password for kofi from 10.0.0.7 port 49210 ssh2",
      },
      prompt: "Type the IP address you would block first.",
    },
    key: { type: "pbq", accept: ["10.0.0.5"] },
    explanation: "10.0.0.5 has repeated failures against several accounts. 10.0.0.9 logged in normally with a key.",
  },
  {
    id: "q-206", domain: "2", objective: "SY0-701 2.4",
    view: { type: "code", stem: "Read log lines from standard input and print how many contain \"Failed password\".", language: "python", starter: "import sys\n\nlines = sys.stdin.read().splitlines()\n# print the count\n" },
    key: {
      type: "code",
      tests: [
        { id: "t1", name: "Three failures", stdin: "Failed password a\nAccepted b\nFailed password c\nFailed password d\n", expected: "3" },
        { id: "t2", name: "None", stdin: "Accepted a\n", expected: "0" },
      ],
    },
    explanation: "Count the lines that contain the text: sum(1 for l in lines if 'Failed password' in l).",
  },
  {
    id: "q-207", domain: "2", objective: "SY0-701 2.5", pilot: true,
    view: { type: "fill", stem: "What does MFA stand for?", placeholder: "Three words" },
    key: { type: "fill", accept: ["multifactor authentication", "multi-factor authentication"] },
    explanation: "MFA is multifactor authentication.",
  },
  /* ---------- Domain 3: Security Architecture ---------- */
  {
    id: "q-301", domain: "3", objective: "SY0-701 3.2",
    view: { type: "single", stem: "Where should a public web server sit on a small company network?", options: opts("On the same subnet as staff laptops", "In a screened subnet (DMZ)", "On the database server", "Outside any firewall") },
    key: { type: "single", answer: "b" },
    explanation: "A screened subnet lets the public reach the web server while keeping it apart from internal systems.",
  },
  {
    id: "q-302", domain: "3", objective: "SY0-701 3.2",
    view: {
      type: "match",
      stem: "Match each old protocol to its secure replacement.",
      items: [{ id: "i1", text: "Telnet" }, { id: "i2", text: "HTTP" }, { id: "i3", text: "FTP" }],
      categories: [{ id: "ssh", text: "SSH" }, { id: "https", text: "HTTPS" }, { id: "sftp", text: "SFTP" }],
    },
    key: { type: "match", answer: { i1: "ssh", i2: "https", i3: "sftp" } },
    explanation: "Each replacement adds encryption: SSH for remote shells, HTTPS for the web, SFTP for file transfer.",
  },
  {
    id: "q-303", domain: "3", objective: "SY0-701 3.3",
    view: { type: "single", stem: "Full-disk encryption on a laptop mainly protects data in which state?", options: opts("Data in transit", "Data in use", "Data at rest", "Data in the cloud") },
    key: { type: "single", answer: "c" },
    explanation: "Full-disk encryption protects stored data, for example if the laptop is stolen while switched off.",
  },
  {
    id: "q-304", domain: "3", objective: "SY0-701 3.2",
    view: { type: "multi", stem: "Which TWO make a web login harder to attack?", options: opts("Rate limiting failed attempts", "Multifactor authentication", "Saying whether the username or the password was wrong", "Storing passwords in plain text"), choose: 2 },
    key: { type: "multi", answer: ["a", "b"] },
    explanation: "Rate limiting slows guessing and MFA stops a stolen password from being enough. Detailed error messages help attackers.",
  },
  /* ---------- Domain 4: Security Operations ---------- */
  {
    id: "q-401", domain: "4", objective: "SY0-701 4.8",
    view: { type: "order", stem: "Put these incident response steps in order.", items: [{ id: "detect", text: "Detection and analysis" }, { id: "contain", text: "Containment" }, { id: "eradicate", text: "Eradication" }, { id: "recover", text: "Recovery" }, { id: "lessons", text: "Lessons learned" }] },
    key: { type: "order", answer: ["detect", "contain", "eradicate", "recover", "lessons"] },
    explanation: "You find and understand the incident, stop it spreading, remove the cause, restore systems, then improve.",
  },
  {
    id: "q-402", domain: "4", objective: "SY0-701 4.1",
    view: { type: "single", stem: "Which Linux command lists the ports a machine is listening on?", options: opts("ls -la", "ss -tuln", "chmod 600", "ping") },
    key: { type: "single", answer: "b" },
    explanation: "ss -tuln shows TCP and UDP listening sockets with numeric ports.",
  },
  {
    id: "q-403", domain: "4", objective: "SY0-701 4.9",
    view: { type: "fill", stem: "On Debian and Ubuntu, which log file records SSH login attempts? Give the full path.", placeholder: "/var/log/…" },
    key: { type: "fill", accept: ["/var/log/auth.log"], regex: "^(/var/log/)?auth\\.log$" },
    explanation: "SSH writes authentication events to /var/log/auth.log on Debian-based systems.",
  },
  {
    id: "q-404", domain: "4", objective: "SY0-701 4.8",
    view: {
      type: "scenario",
      stem: "A small clinic calls: one PC shows a ransom note and shared folders are filling with files ending in .locked.",
      parts: [
        { id: "p1", stem: "What should happen first?", options: opts("Pay the ransom quickly", "Disconnect the PC from the network", "Restart the PC", "Email all staff the note") },
        { id: "p2", stem: "What should you check next to plan recovery?", options: opts("Whether recent backups are complete and offline", "The PC's screen resolution", "The office Wi-Fi password", "Printer drivers") },
        { id: "p3", stem: "Who should be told straight away?", options: opts("Nobody until it is fixed", "The incident response lead or manager", "Only the PC's user", "The clinic's patients") },
      ],
    },
    key: { type: "scenario", answer: { p1: "b", p2: "a", p3: "b" } },
    explanation: "Contain first so it can't spread, confirm you can restore from backups, and follow the incident plan by informing the lead.",
  },
  {
    id: "q-405", domain: "4", objective: "SY0-701 4.4",
    view: { type: "single", stem: "Which tool collects and correlates logs from many systems to raise alerts?", options: opts("A SIEM", "A load balancer", "A VPN concentrator", "A proxy cache") },
    key: { type: "single", answer: "a" },
    explanation: "A SIEM gathers logs centrally and correlates events to spot attacks.",
  },
  /* ---------- Domain 5: Security Program Management and Oversight ---------- */
  {
    id: "q-501", domain: "5", objective: "SY0-701 5.1",
    view: { type: "single", stem: "A document saying all staff must lock their screen when they leave their desk is a…", options: opts("Policy", "Firewall", "Vulnerability", "Exploit") },
    key: { type: "single", answer: "a" },
    explanation: "Policies state the rules everyone must follow.",
  },
  {
    id: "q-502", domain: "5", objective: "SY0-701 5.2",
    view: { type: "single", stem: "In a simple risk calculation, risk equals likelihood multiplied by…", options: opts("Impact", "Cost of the firewall", "Number of users", "Patch level") },
    key: { type: "single", answer: "a" },
    explanation: "Risk weighs how likely something is against how much damage it would do.",
  },
  {
    id: "q-503", domain: "5", objective: "SY0-701 5.1",
    view: {
      type: "match",
      stem: "Match each data role to what it does.",
      items: [{ id: "i1", text: "Data owner" }, { id: "i2", text: "Data custodian" }, { id: "i3", text: "Data subject" }],
      categories: [{ id: "decide", text: "Decides who may access the data" }, { id: "store", text: "Stores, backs up and protects the data" }, { id: "person", text: "The person the data is about" }],
    },
    key: { type: "match", answer: { i1: "decide", i2: "store", i3: "person" } },
    explanation: "Owners are accountable, custodians handle the data day to day, and subjects are the people described by it.",
  },

  /* ---------- Module 2 quiz (logs and Linux) ---------- */
  {
    id: "qz-1", domain: "4", objective: "SY0-701 4.9",
    view: { type: "single", stem: "Which command shows new lines of a log file as they are written?", options: opts("cat auth.log", "tail -f auth.log", "head auth.log", "rm auth.log") },
    key: { type: "single", answer: "b" },
    explanation: "tail -f follows the file and prints new lines as they arrive.",
  },
  {
    id: "qz-2", domain: "4", objective: "SY0-701 4.9",
    view: {
      type: "multi",
      stem: "Which TWO log lines show a failed login?",
      options: opts("sshd[812]: Failed password for root from 10.0.0.5", "sshd[815]: Accepted publickey for akua from 10.0.0.9", "sshd[820]: Failed password for kofi from 10.0.0.7", "systemd[1]: Started Daily apt upgrade"),
      choose: 2,
    },
    key: { type: "multi", answer: ["a", "c"] },
    explanation: "\"Failed password\" marks a failed SSH login. \"Accepted publickey\" is a success.",
  },
  {
    id: "qz-3", domain: "4", objective: "SY0-701 4.9",
    view: { type: "order", stem: "Order the steps to find who is guessing passwords.", items: [{ id: "open", text: "Open /var/log/auth.log" }, { id: "filter", text: "Keep only \"Failed password\" lines" }, { id: "count", text: "Count failures per IP address" }, { id: "block", text: "Block the worst IP" }] },
    key: { type: "order", answer: ["open", "filter", "count", "block"] },
    explanation: "Read the log, filter to failures, count by source, then act on the worst offender.",
  },
  {
    id: "qz-4", domain: "4", objective: "SY0-701 4.4",
    view: {
      type: "match",
      stem: "Match each command to what it does.",
      items: [{ id: "grep", text: "grep" }, { id: "wc", text: "wc -l" }, { id: "sort", text: "sort" }],
      categories: [{ id: "search", text: "Find lines that match a pattern" }, { id: "count", text: "Count lines" }, { id: "order", text: "Put lines in order" }],
    },
    key: { type: "match", answer: { grep: "search", wc: "count", sort: "order" } },
    explanation: "These three are the everyday toolkit for reading logs on the command line.",
  },
  {
    id: "qz-5", domain: "4", objective: "SY0-701 4.4",
    view: { type: "fill", stem: "Which command searches text for a pattern?", placeholder: "One word" },
    key: { type: "fill", accept: ["grep"] },
    explanation: "grep prints the lines that match a pattern.",
  },
  {
    id: "qz-6", domain: "4", objective: "SY0-701 4.9",
    view: {
      type: "scenario",
      stem: "You see 300 \"Failed password\" lines for the user root in ten minutes, all from 10.0.0.5.",
      parts: [
        { id: "p1", stem: "What is the most likely cause?", options: opts("A brute-force attempt", "A disk failure", "A slow network", "A software update") },
        { id: "p2", stem: "What is a sensible first response?", options: opts("Block 10.0.0.5 at the firewall", "Delete the log file", "Turn off logging", "Ignore it") },
        { id: "p3", stem: "Which longer-term fix helps most?", options: opts("Disable password login for root and use keys", "Rename the server", "Use a bigger disk", "Change the time zone") },
      ],
    },
    key: { type: "scenario", answer: { p1: "a", p2: "a", p3: "a" } },
    explanation: "Many failures from one IP is a brute-force attempt. Block the source now, and remove password login for root so guessing can't work.",
  },
];

export interface SeedBlueprint {
  id: string;
  kind: ExamKind;
  title: string;
  exam_code: string;
  question_count: number;
  time_limit_minutes: number | null;
  pass_mark: number;
  attempts_allowed: number | null;
  cooldown_hours: number;
  allow_flag: boolean;
  show_answers: boolean;
  proctored: boolean;
  /** Fixed question list (quizzes). Mocks and certification exams draw per domain weight. */
  question_ids?: string[];
  pilot_count: number;
  unit_id?: string;
}

export const BLUEPRINTS: SeedBlueprint[] = [
  {
    id: "bp-quiz-206", kind: "quiz", title: "Quiz: logs, ports and Linux", exam_code: "SY0-701", question_count: 6,
    time_limit_minutes: null, pass_mark: 70, attempts_allowed: null, cooldown_hours: 0, allow_flag: true, show_answers: true, proctored: false,
    question_ids: ["qz-1", "qz-2", "qz-3", "qz-4", "qz-5", "qz-6"], pilot_count: 0, unit_id: "u-206",
  },
  {
    // Demo length: the real mock mirrors the full exam length (§4.3).
    id: "bp-mock-sec", kind: "mock", title: "Security+ practice mock", exam_code: "SY0-701", question_count: 12,
    time_limit_minutes: 20, pass_mark: 85, attempts_allowed: null, cooldown_hours: 0, allow_flag: true, show_answers: true, proctored: false,
    pilot_count: 1, unit_id: "u-401",
  },
  {
    id: "bp-cert-sec", kind: "certification", title: "Cohort Certified · Security Fundamentals", exam_code: "SY0-701", question_count: 12,
    time_limit_minutes: 25, pass_mark: 75, attempts_allowed: 2, cooldown_hours: 72, allow_flag: true, show_answers: false, proctored: true,
    pilot_count: 1,
  },
];
