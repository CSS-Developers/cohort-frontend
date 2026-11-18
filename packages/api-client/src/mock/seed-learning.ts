/* Seed content for the mock API. Sample content only (plan: "Fallback this week: sample content"). */
import type { Block, CheckQuestion, LabSpec, Language, PracticeTask, ProjectBrief, SampleTest, UnitType } from "../types";

export interface SeedUnit {
  id: string;
  module_id: string;
  order: number;
  type: UnitType;
  title: string;
  minutes: number;
  objective_tags: string[];
  blocks: Block[];
  check_questions?: Array<CheckQuestion & { answer: string }>;
  practice?: PracticeTask;
  hints?: string[];
  /** Mock-only. The real API never sends these to the browser. */
  hidden_tests?: SampleTest[];
  lab?: LabSpec;
  lab_checks?: Array<{ name: string; message: string }>;
  project?: ProjectBrief;
  /** Quiz and mock-exam units: the exam-engine blueprint they start (§4.3). */
  blueprint_id?: string;
}
export interface SeedModule {
  id: string;
  level_id: string;
  order: number;
  week_number: number;
  title: string;
  objectives: string[];
}
export interface SeedLevel {
  id: string;
  order: number;
  name: string;
  duration_weeks: number;
}

export const TRACK = {
  id: "trk-sec",
  slug: "cybersecurity",
  name: "Cybersecurity",
  flagship_exam_code: "SY0-701",
  summary: "From zero to Security+ ready: networks, Linux, threats, defence and incident response.",
  status: "open" as const,
};

/**
 * The other five tracks. Demo only: they open with later cohorts (§23 phases), so the mock
 * has no content for them. Flagship exam codes come from the curriculum plan; left blank here.
 */
export const OTHER_TRACKS = [
  { id: "trk-cloud", slug: "cloud-devops", name: "Cloud & DevOps", flagship_exam_code: "", summary: "Linux, networking, containers and cloud platforms, up to running real deployments.", status: "coming_soon" as const },
  { id: "trk-data", slug: "data-science", name: "Data Science", flagship_exam_code: "", summary: "Python, SQL, statistics and dashboards that answer real questions.", status: "coming_soon" as const },
  { id: "trk-ai", slug: "ai-ml", name: "AI & Machine Learning", flagship_exam_code: "", summary: "From Python and maths basics to training and evaluating models.", status: "coming_soon" as const },
  { id: "trk-se", slug: "software-engineering", name: "Software Engineering", flagship_exam_code: "", summary: "Programming, web apps, testing and teamwork with Git.", status: "coming_soon" as const },
  { id: "trk-robotics", slug: "robotics", name: "Robotics", flagship_exam_code: "", summary: "Electronics, Arduino C++ and simulation, with video project reviews.", status: "coming_soon" as const },
];

export const LEVELS: SeedLevel[] = [
  { id: "lvl-1", order: 1, name: "Fundamentals", duration_weeks: 8 },
  { id: "lvl-2", order: 2, name: "Core skills", duration_weeks: 10 },
  { id: "lvl-3", order: 3, name: "Applied", duration_weeks: 10 },
  { id: "lvl-4", order: 4, name: "Capstone", duration_weeks: 6 },
];

export const MODULES: SeedModule[] = [
  { id: "mod-1", level_id: "lvl-1", order: 1, week_number: 1, title: "Networking basics", objectives: ["SY0-701 3.2", "SY0-701 4.1"] },
  { id: "mod-2", level_id: "lvl-1", order: 2, week_number: 2, title: "Linux command line", objectives: ["SY0-701 4.4", "SY0-701 4.9"] },
  { id: "mod-3", level_id: "lvl-1", order: 3, week_number: 3, title: "How the web works", objectives: ["SY0-701 2.3", "SY0-701 4.5"] },
  { id: "mod-4", level_id: "lvl-1", order: 4, week_number: 4, title: "Threats and attacks", objectives: ["SY0-701 2.2", "SY0-701 2.4"] },
];

const md = (text: string): Block => ({ type: "text", text });

const PORT_DIAGRAM = `<svg viewBox="0 0 320 90" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif" font-size="11"><rect x="4" y="25" width="90" height="40" rx="6" fill="none" stroke="currentColor"/><text x="49" y="49" text-anchor="middle" fill="currentColor">Your laptop</text><rect x="226" y="25" width="90" height="40" rx="6" fill="none" stroke="currentColor"/><text x="271" y="43" text-anchor="middle" fill="currentColor">Server</text><text x="271" y="57" text-anchor="middle" fill="currentColor">port 443</text><line x1="94" y1="45" x2="226" y2="45" stroke="currentColor" marker-end="url(#a)"/><defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs><text x="160" y="38" text-anchor="middle" fill="currentColor">packets</text></svg>`;

export const UNITS: SeedUnit[] = [
  /* ---------------- Module 1 ---------------- */
  {
    id: "u-101",
    module_id: "mod-1",
    order: 1,
    type: "lesson",
    title: "How data moves: packets and ports",
    minutes: 8,
    objective_tags: ["SY0-701 4.1"],
    blocks: [
      md("Every message you send online is cut into small pieces called **packets**. Each packet carries an address, so routers along the way know where to send it."),
      { type: "diagram", svg: PORT_DIAGRAM, alt: "A laptop sends packets to a server listening on port 443." },
      { type: "heading", level: 2, text: "Ports are doors" },
      md("An IP address finds the right machine. A **port** finds the right program on that machine. Web servers listen on port 443 for HTTPS and 80 for HTTP."),
      { type: "code", language: "bash", code: "ss -tuln   # list ports this machine is listening on" },
      { type: "callout", kind: "key", text: "Attackers scan ports to find programs they can talk to. Closing ports you don't need shrinks your attack surface." },
    ],
    check_questions: [
      {
        id: "q1",
        prompt: "Which port does HTTPS use by default?",
        options: [
          { id: "a", text: "22" },
          { id: "b", text: "80" },
          { id: "c", text: "443" },
          { id: "d", text: "3389" },
        ],
        answer: "c",
      },
    ],
  },
  {
    id: "u-102",
    module_id: "mod-1",
    order: 2,
    type: "practice",
    title: "Spot the risky ports",
    minutes: 15,
    objective_tags: ["SY0-701 4.1"],
    blocks: [],
    practice: {
      instructions: [
        md("A scan returned a list of open ports, one per line. Print each port that is on the **risky** list `21, 23, 3389`, in the order it appears. If none are risky, print `none`."),
        { type: "callout", kind: "tip", text: "Read all of standard input with `sys.stdin.read().split()`." },
      ],
      languages: ["python"],
      starter: { python: "import sys\n\nports = sys.stdin.read().split()\n# your code here\n" },
      sample_tests: [
        { id: "s1", name: "Two risky ports", stdin: "22\n23\n443\n3389\n", expected: "23\n3389" },
        { id: "s2", name: "Nothing risky", stdin: "22\n443\n", expected: "none" },
      ],
      hint_count: 3,
      limits: { cpu_seconds: 2, memory_mb: 256 },
    },
    hints: [
      "Start with a set: risky = {'21', '23', '3389'}.",
      "Loop over ports and keep the ones that are in risky.",
      "If your result list is empty, print 'none'; otherwise print each item on its own line.",
    ],
    hidden_tests: [
      { id: "h1", name: "Hidden 1", stdin: "21\n", expected: "21" },
      { id: "h2", name: "Hidden 2", stdin: "", expected: "none" },
      { id: "h3", name: "Hidden 3", stdin: "3389\n80\n21\n", expected: "3389\n21" },
    ],
  },
  {
    id: "u-103",
    module_id: "mod-1",
    order: 3,
    type: "lab",
    title: "Lab: explore a Linux network",
    minutes: 30,
    objective_tags: ["SY0-701 4.1"],
    blocks: [],
    lab: {
      kind: "terminal",
      time_limit_minutes: 60,
      estimated_data_mb: 3,
      instructions: [
        md("You have a fresh Linux container with no internet access."),
        { type: "heading", level: 3, text: "Tasks" },
        md("1. Find which ports are listening with `ss -tuln`.\n2. Stop the service on port 23 (`sudo systemctl stop telnet`).\n3. Create `/home/learner/report.txt` listing the ports that remain open."),
        { type: "callout", kind: "tip", text: "Press **Check my work** at any time. It only reads the end state." },
      ],
    },
    lab_checks: [
      { name: "Telnet stopped", message: "Nothing listens on port 23." },
      { name: "Report written", message: "/home/learner/report.txt exists and lists port 22." },
    ],
  },
  /* ---------------- Module 2 ---------------- */
  {
    id: "u-201",
    module_id: "mod-2",
    order: 1,
    type: "lesson",
    title: "Reading log files",
    minutes: 7,
    objective_tags: ["SY0-701 4.9"],
    blocks: [
      md("Linux writes security events to log files. On many systems, failed SSH logins go to `/var/log/auth.log`."),
      { type: "code", language: "text", code: "Nov 16 09:12:01 srv sshd[812]: Failed password for root from 10.0.0.5 port 50122 ssh2" },
      md("Each line has a timestamp, the host, the program, and a message. Security analysts count patterns like **Failed password** to spot brute-force attacks."),
      { type: "callout", kind: "warning", text: "Logs can contain personal data. Treat them as sensitive." },
      {
        type: "video",
        src: "",
        minutes: 3,
        size_mb: 6,
        transcript: "In this video we open auth.log, filter it with grep, and count failed logins per IP address.",
      },
    ],
    check_questions: [
      {
        id: "q1",
        prompt: "Which text points to a failed SSH login?",
        options: [
          { id: "a", text: "Accepted publickey" },
          { id: "b", text: "Failed password" },
          { id: "c", text: "session opened" },
        ],
        answer: "b",
      },
      {
        id: "q2",
        prompt: "Why do analysts count failed logins per IP?",
        options: [
          { id: "a", text: "To find brute-force attempts" },
          { id: "b", text: "To speed up the server" },
          { id: "c", text: "To free disk space" },
        ],
        answer: "a",
      },
    ],
  },
  {
    id: "u-202",
    module_id: "mod-2",
    order: 2,
    type: "practice",
    title: "Count failed logins",
    minutes: 20,
    objective_tags: ["SY0-701 4.9"],
    blocks: [],
    practice: {
      instructions: [
        md("Read auth log lines from standard input. Count lines containing `Failed password` per source IP (the word after `from`)."),
        md("Print `IP COUNT` for each IP, highest count first. Break ties by IP in ascending order."),
      ],
      languages: ["python", "javascript"],
      starter: {
        python: "import sys\n\ncounts = {}\nfor line in sys.stdin:\n    pass  # your code here\n",
        javascript: "// `input` holds all of standard input as a string\nconst lines = input.trim().split('\\n');\n// your code here\n",
      },
      sample_tests: [
        {
          id: "s1",
          name: "Two attackers",
          stdin:
            "Failed password for root from 10.0.0.5 port 1\nFailed password for admin from 10.0.0.9 port 2\nFailed password for root from 10.0.0.5 port 3\nAccepted password for ama from 10.0.0.2 port 4\n",
          expected: "10.0.0.5 2\n10.0.0.9 1",
        },
      ],
      hint_count: 3,
      limits: { cpu_seconds: 2, memory_mb: 256 },
    },
    hints: [
      "Split each line into words and find the index of 'from'.",
      "Use a dictionary: counts[ip] = counts.get(ip, 0) + 1.",
      "sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])) gives the right order.",
    ],
    hidden_tests: [
      { id: "h1", name: "Hidden 1", stdin: "Accepted password for a from 1.1.1.1 port 1\n", expected: "" },
      {
        id: "h2",
        name: "Hidden 2",
        stdin: "Failed password for x from 2.2.2.2 port 1\nFailed password for x from 1.1.1.1 port 1\n",
        expected: "1.1.1.1 1\n2.2.2.2 1",
      },
    ],
  },
  {
    id: "u-203",
    module_id: "mod-2",
    order: 3,
    type: "practice",
    title: "SQL: find locked accounts",
    minutes: 15,
    objective_tags: ["SY0-701 4.4"],
    blocks: [],
    practice: {
      instructions: [
        md("The `users` table has columns `username`, `failed_logins` and `locked`."),
        md("Write a query that returns the `username` of every account with **5 or more** failed logins that is **not** locked yet, sorted by username."),
      ],
      languages: ["sql"],
      starter: { sql: "SELECT username\nFROM users\n-- your filter here\n;" },
      sql_setup:
        "CREATE TABLE users (username TEXT, failed_logins INTEGER, locked INTEGER);\nINSERT INTO users VALUES ('ama',0,0),('kofi',7,0),('esi',5,1),('yaw',5,0),('akua',12,0);",
      sample_tests: [{ id: "s1", name: "Seed data", stdin: "", expected: "akua\nkofi\nyaw" }],
      hint_count: 2,
      limits: { cpu_seconds: 2, memory_mb: 256 },
    },
    hints: ["Use WHERE with two conditions joined by AND.", "locked = 0 means not locked. Finish with ORDER BY username."],
    hidden_tests: [{ id: "h1", name: "Hidden 1", stdin: "", expected: "akua\nkofi\nyaw" }],
  },
  {
    id: "u-204",
    module_id: "mod-2",
    order: 4,
    type: "lab",
    title: "Lab: query an auth database",
    minutes: 25,
    objective_tags: ["SY0-701 4.9"],
    blocks: [],
    lab: {
      kind: "sql",
      time_limit_minutes: 60,
      estimated_data_mb: 1,
      instructions: [
        md("Your session has its own PostgreSQL database with an `auth_events` table."),
        md("Find the IP with the most failed logins in the last hour and insert it into `blocked_ips`."),
      ],
    },
    lab_checks: [{ name: "IP blocked", message: "blocked_ips contains the top offending IP." }],
  },
  {
    id: "u-205",
    module_id: "mod-2",
    order: 5,
    type: "project",
    title: "Project: home network inventory",
    minutes: 120,
    objective_tags: ["SY0-701 4.1", "SY0-701 4.4"],
    blocks: [],
    project: {
      brief: [
        md("Document the devices on a network you are allowed to scan (your home or a lab). Include a diagram, a table of devices and open ports, and three recommendations to reduce risk."),
        { type: "callout", kind: "warning", text: "Only scan networks you own or have written permission to test." },
      ],
      rubric: [
        { id: "c1", name: "Inventory", description: "All devices listed with IP, type and open ports." },
        { id: "c2", name: "Diagram", description: "A clear diagram of how devices connect." },
        { id: "c3", name: "Risk analysis", description: "Risky ports and services identified and explained." },
        { id: "c4", name: "Recommendations", description: "Three specific, practical fixes." },
        { id: "c5", name: "Write-up", description: "Clear README a non-expert can follow." },
      ],
      pass_rule: "No criterion below 2 and a total of at least 15.",
      allows_video: false,
    },
  },
  /* ---------------- Module 3 ---------------- */
  {
    id: "u-301",
    module_id: "mod-3",
    order: 1,
    type: "practice",
    title: "Build a safe login form",
    minutes: 20,
    objective_tags: ["SY0-701 2.3"],
    blocks: [],
    practice: {
      instructions: [
        md("Build a login form with an email field, a password field and a submit button. Use `type=\"password\"` and `autocomplete` attributes."),
        md("The preview updates as you type."),
      ],
      languages: ["html"],
      starter: {
        html: "<!doctype html>\n<html>\n<head>\n<style>\n  body { font-family: sans-serif; padding: 16px; }\n</style>\n</head>\n<body>\n  <h1>Sign in</h1>\n  <!-- your form here -->\n</body>\n</html>\n",
      },
      sample_tests: [
        { id: "s1", name: "Has a password field", stdin: "selector:input[type=password]", expected: "found" },
        { id: "s2", name: "Has a submit button", stdin: "selector:button[type=submit],input[type=submit]", expected: "found" },
      ],
      hint_count: 1,
      limits: { cpu_seconds: 2, memory_mb: 256 },
    },
    hints: ['A form needs <form>, two <input> elements and a <button type="submit">.'],
    hidden_tests: [{ id: "h1", name: "Hidden 1", stdin: "selector:input[autocomplete=current-password]", expected: "found" }],
  },
  {
    id: "u-302",
    module_id: "mod-3",
    order: 2,
    type: "practice",
    title: "Find big log files (Bash)",
    minutes: 15,
    objective_tags: ["SY0-701 4.4"],
    blocks: [],
    practice: {
      instructions: [md("Write a Bash command that prints the names of `.log` files in the current folder larger than 1 MB, one per line, sorted by name.")],
      languages: ["bash"],
      starter: { bash: "#!/bin/bash\n# your command here\n" },
      sample_tests: [{ id: "s1", name: "Sample folder", stdin: "", expected: "app.log\nauth.log" }],
      hint_count: 1,
      limits: { cpu_seconds: 2, memory_mb: 256 },
    },
    hints: ["find . -maxdepth 1 -name '*.log' -size +1M"],
    hidden_tests: [],
  },
  /* ---------------- Quiz and mock exam (§3.1, §4) ---------------- */
  {
    id: "u-206",
    module_id: "mod-2",
    order: 6,
    type: "quiz",
    title: "Quiz: logs, ports and Linux",
    minutes: 10,
    objective_tags: ["SY0-701 4.4", "SY0-701 4.9"],
    blocks: [],
    blueprint_id: "bp-quiz-206",
  },
  {
    id: "u-401",
    module_id: "mod-4",
    order: 1,
    type: "mock_exam",
    title: "Mock exam: Security+ practice",
    minutes: 20,
    objective_tags: ["SY0-701 2.2", "SY0-701 2.4"],
    blocks: [],
    blueprint_id: "bp-mock-sec",
  },
];

export const CHECK_ANSWERS: Record<string, Record<string, string>> = Object.fromEntries(
  UNITS.filter((u) => u.check_questions).map((u) => [u.id, Object.fromEntries(u.check_questions!.map((q) => [q.id, q.answer]))]),
);

/** Mock-only solutions, used by the CMS "run solution against tests" mock. */
export const SOLUTIONS: Partial<Record<string, { language: Language; code: string }>> = {
  "u-102": {
    language: "python",
    code: "import sys\nrisky={'21','23','3389'}\nout=[p for p in sys.stdin.read().split() if p in risky]\nprint('\\n'.join(out) if out else 'none')\n",
  },
};
