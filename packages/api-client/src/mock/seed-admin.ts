/* Seed data for mentor, admin and CMS screens. Fake people only (plan M15: "fake data only"). */
import type { AdminAction, AdminArea, AdminRow, AuditEntry, ContentItem, CoverageRow, ProjectSubmission } from "../types";

const d = (daysAgo: number, h = 10) => {
  const t = new Date("2026-11-16T00:00:00Z");
  t.setUTCDate(t.getUTCDate() - daysAgo);
  t.setUTCHours(h);
  return t.toISOString();
};

const names = [
  "Ama Mensah", "Kofi Boateng", "Esi Owusu", "Yaw Asante", "Akua Darko", "Kwame Addo", "Abena Ofori",
  "Kojo Antwi", "Efua Quaye", "Kwabena Nkansah", "Adwoa Sarpong", "Fiifi Ankrah",
];

export const PROJECT_SUBMISSIONS: ProjectSubmission[] = [
  {
    id: "ps-1",
    unit_id: "u-205",
    unit_title: "Project: home network inventory",
    track_slug: "cybersecurity",
    learner_name: "Kofi Boateng",
    repo_url: "https://github.com/example/home-net-inventory",
    live_url: "",
    writeup: "I scanned my home network with nmap and found 7 devices. The router had telnet open, which I turned off. My README has the table and a diagram.",
    attempt: 1,
    status: "in_review",
    submitted_at: d(6),
    history: [
      { status: "submitted", at: d(6) },
      { status: "in_review", at: d(5) },
    ],
    reviews: [],
  },
  {
    id: "ps-2",
    unit_id: "u-205",
    unit_title: "Project: home network inventory",
    track_slug: "cybersecurity",
    learner_name: "Esi Owusu",
    repo_url: "https://github.com/example/esi-network",
    writeup: "Inventory of the lab network at school, with permission from the lab supervisor.",
    attempt: 2,
    status: "in_review",
    submitted_at: d(2),
    history: [
      { status: "submitted", at: d(9) },
      { status: "in_review", at: d(8) },
      { status: "changes_requested", at: d(7), note: "Diagram missing." },
      { status: "submitted", at: d(2) },
      { status: "in_review", at: d(2) },
    ],
    reviews: [],
  },
  {
    id: "ps-3",
    unit_id: "u-205",
    unit_title: "Project: home network inventory",
    track_slug: "cybersecurity",
    learner_name: "Yaw Asante",
    repo_url: "https://github.com/example/yaw-inventory",
    writeup: "Network inventory with a Mermaid diagram.",
    attempt: 1,
    status: "in_review",
    submitted_at: d(1),
    history: [{ status: "submitted", at: d(1) }, { status: "in_review", at: d(1) }],
    reviews: [],
  },
];

export const SECOND_REVIEW_IDS = new Set(["ps-3"]);

/* ---------- admin areas ---------- */

const reason = true;
export const ADMIN_ACTIONS: Record<AdminArea, { actions: AdminAction[]; create?: AdminAction }> = {
  users: {
    actions: [
      { id: "change_role", label: "Change role", requires_reason: reason, fields: [{ name: "role", label: "Role", type: "select", options: ["learner", "mentor", "author", "admin", "sponsor"] }] },
      { id: "reset_password", label: "Send password reset", requires_reason: false },
      { id: "deactivate", label: "Deactivate", requires_reason: reason, danger: true },
      { id: "merge", label: "Merge duplicate", requires_reason: reason, fields: [{ name: "into", label: "Merge into user email", type: "text" }] },
    ],
  },
  access: {
    actions: [
      { id: "transition", label: "Move state", requires_reason: reason, fields: [{ name: "to", label: "New state", type: "select", options: ["active_free", "at_risk", "paused", "lapsed", "comeback", "active_paid"] }] },
      { id: "grant_pause", label: "Grant pause token", requires_reason: reason },
      { id: "unlock_unit", label: "Unlock a unit", requires_reason: reason, fields: [{ name: "unit_id", label: "Unit ID", type: "text" }] },
    ],
    create: {
      id: "freeze",
      label: "Schedule freeze period",
      requires_reason: reason,
      fields: [
        { name: "starts_on", label: "Starts on", type: "date" },
        { name: "ends_on", label: "Ends on", type: "date" },
      ],
    },
  },
  cohorts: {
    actions: [
      { id: "move_learner", label: "Move learner here", requires_reason: reason, fields: [{ name: "email", label: "Learner email", type: "text" }] },
      { id: "edit_schedule", label: "Edit schedule", requires_reason: false, fields: [{ name: "end_date", label: "End date", type: "date" }] },
    ],
    create: {
      id: "create",
      label: "New cohort",
      requires_reason: false,
      fields: [
        { name: "name", label: "Name", type: "text" },
        { name: "track", label: "Track", type: "select", options: ["Cybersecurity", "Cloud & DevOps", "Data Science", "AI/ML", "Software", "Robotics"] },
        { name: "start_date", label: "Start date", type: "date" },
      ],
    },
  },
  exams: {
    actions: [
      { id: "release", label: "Release result", requires_reason: reason },
      { id: "withhold", label: "Withhold result", requires_reason: reason, danger: true },
      { id: "extra_time", label: "Grant extra time", requires_reason: reason, fields: [{ name: "percent", label: "Extra time", type: "select", options: ["25", "50"] }] },
    ],
    create: {
      id: "window",
      label: "Schedule exam window",
      requires_reason: false,
      fields: [
        { name: "exam", label: "Exam", type: "select", options: ["Cohort Certified · Security Fundamentals"] },
        { name: "date", label: "Date", type: "date" },
      ],
    },
  },
  certificates: {
    actions: [
      { id: "reissue", label: "Reissue", requires_reason: reason },
      { id: "revoke", label: "Revoke", requires_reason: reason, danger: true },
    ],
  },
  payments: {
    actions: [{ id: "refund", label: "Refund", requires_reason: reason, danger: true }],
    create: {
      id: "sponsor_grant",
      label: "Grant sponsored access",
      requires_reason: reason,
      fields: [
        { name: "email", label: "Learner email", type: "text" },
        { name: "sponsor", label: "Sponsor", type: "text" },
      ],
    },
  },
  mentors: {
    actions: [
      { id: "approve", label: "Approve mentor", requires_reason: false },
      { id: "capacity", label: "Set weekly capacity", requires_reason: false, fields: [{ name: "capacity", label: "Reviews per week", type: "number" }] },
      { id: "reassign", label: "Reassign open reviews", requires_reason: reason, fields: [{ name: "to", label: "To mentor email", type: "text" }] },
    ],
  },
  projects: {
    actions: [
      {
        id: "assign",
        label: "Assign mentor",
        requires_reason: reason,
        fields: [
          {
            name: "mentor_id",
            label: "Mentor",
            type: "select",
            options: [
              { value: "mtr-1", label: "Ama Mensah (2/5 open)" },
              { value: "mtr-2", label: "Dr. Kweku Amoah (1/8 open)" },
            ],
          },
        ],
      },
    ],
  },
  gamification: {
    actions: [{ id: "edit_xp", label: "Edit XP value", requires_reason: false, fields: [{ name: "xp", label: "XP", type: "number" }] }],
    create: {
      id: "badge",
      label: "New badge rule",
      requires_reason: false,
      fields: [
        { name: "name", label: "Badge name", type: "text" },
        { name: "event", label: "Trigger event", type: "select", options: ["unit.completed", "project.approved", "exam.submitted", "lab.completed"] },
        { name: "count", label: "Count needed", type: "number" },
      ],
    },
  },
  support: { actions: [{ id: "resend", label: "Resend notification", requires_reason: false }] },
  identity: {
    actions: [
      { id: "approve", label: "Approve", requires_reason: false },
      { id: "reject", label: "Reject", requires_reason: reason, danger: true },
    ],
  },
  results: {
    actions: [
      { id: "verify", label: "Verify", requires_reason: false },
      { id: "reject", label: "Reject", requires_reason: reason, danger: true },
    ],
  },
  reports: { actions: [] },
  audit: { actions: [] },
};

const states = ["active_free", "at_risk", "paused", "lapsed", "comeback", "active_paid"];

export const ADMIN_ROWS: Record<AdminArea, AdminRow[]> = {
  users: names.map((n, i) => ({
    id: `usr-${i + 1}`,
    name: n,
    email: `${n.split(" ")[0]!.toLowerCase()}@example.com`,
    roles: i === 0 ? "learner, mentor" : i === 11 ? "author" : "learner",
    track: "Cybersecurity",
    progress: `${(i * 7) % 100}%`,
    status: i === 7 ? "deactivated" : "active",
    two_factor: i === 0 || i === 11,
  })),
  access: names.map((n, i) => ({
    id: `enr-${i + 1}`,
    learner: n,
    cohort: "Foundation · Jan 2027",
    state: states[i % states.length]!,
    idle_days: (i * 3) % 15,
    pause_tokens_left: 2 - (i % 3 === 0 ? 1 : 0),
    last_activity: d((i * 3) % 15).slice(0, 10),
  })),
  cohorts: [
    { id: "coh-1", name: "Foundation · Jan 2027", track: "Cybersecurity", start_date: "2027-01-11", end_date: "2027-03-08", learners: 46, weekly_active: "71%" },
    { id: "coh-2", name: "Foundation · Jan 2027 B", track: "Cloud & DevOps", start_date: "2027-01-11", end_date: "2027-03-08", learners: 38, weekly_active: "64%" },
    { id: "coh-3", name: "Pilot · Dec 2026", track: "Cybersecurity", start_date: "2026-12-01", end_date: "2027-01-26", learners: 200, weekly_active: "—" },
  ],
  exams: [
    { id: "att-1", learner: "Akua Darko", exam: "Cohort Certified · Security Fundamentals", score: "82%", flags: 4, status: "under_review", window: "2026-11-14 09:00" },
    { id: "att-2", learner: "Kwame Addo", exam: "Cohort Certified · Security Fundamentals", score: "77%", flags: 0, status: "released", window: "2026-11-14 09:00" },
    { id: "att-3", learner: "Abena Ofori", exam: "Cohort Certified · Security Fundamentals", score: "64%", flags: 1, status: "released", window: "2026-11-14 09:00" },
  ],
  certificates: [
    { id: "cert-1", public_id: "CHT-SEC-2027-04821", learner: "Kwame Addo", kind: "Level · Fundamentals", issued: "2026-11-14", status: "valid" },
    { id: "cert-2", public_id: "CHT-SEC-2027-04822", learner: "Ama Mensah", kind: "Level · Fundamentals", issued: "2026-11-10", status: "valid" },
    { id: "cert-3", public_id: "CHT-SEC-2027-03110", learner: "Kojo Antwi", kind: "Platform exam", issued: "2026-10-02", status: "revoked" },
  ],
  payments: [
    { id: "pay-1", reference: "CL-7F3A2B", learner: "Yaw Asante", method: "MTN MoMo", amount_ghs: "50.00", plan: "Monthly", status: "succeeded", at: d(3).slice(0, 16) },
    { id: "pay-2", reference: "CL-9C1D44", learner: "Efua Quaye", method: "Card", amount_ghs: "50.00", plan: "Monthly", status: "refunded", at: d(8).slice(0, 16) },
    { id: "pay-3", reference: "CL-SP-0012", learner: "Kwabena Nkansah", method: "Sponsored", amount_ghs: "0.00", plan: "Level", status: "succeeded", at: d(1).slice(0, 16) },
  ],
  mentors: [
    { id: "mtr-1", name: "Ama Mensah", track: "Cybersecurity", approved: true, capacity: 5, open: 2, avg_review_hours: 31, agreement: "92%" },
    { id: "mtr-2", name: "Dr. Kweku Amoah", track: "Cybersecurity", approved: true, capacity: 8, open: 1, avg_review_hours: 46, agreement: "88%" },
    { id: "mtr-3", name: "Naa Lamptey", track: "Cloud & DevOps", approved: false, capacity: 4, open: 0, avg_review_hours: 0, agreement: "—" },
  ],
  projects: PROJECT_SUBMISSIONS.map((p) => ({
    id: p.id,
    learner: p.learner_name ?? "",
    repository: p.repo_url,
    attempt: p.attempt,
    status: p.status,
    submitted: p.submitted_at.slice(0, 16).replace("T", " "),
  })),
  gamification: [
    { id: "xp-lesson", action: "Complete a lesson", xp: 10, note: "Once per lesson" },
    { id: "xp-task", action: "Pass a practice task", xp: 20, note: "Minus 5 per hint, minimum 5" },
    { id: "xp-quiz", action: "Pass a quiz", xp: 30, note: "Plus 10 for a perfect score" },
    { id: "xp-lab", action: "Complete a lab", xp: 40, note: "" },
    { id: "xp-project", action: "Project approved", xp: 150, note: "" },
    { id: "xp-mock", action: "Mock exam completed", xp: 50, note: "Plus 50 for 85%+" },
    { id: "xp-badge", action: "Earn a domain badge", xp: 25, note: "" },
    { id: "xp-help", action: "Answer marked helpful", xp: 15, note: "Max 3 per day" },
  ],
  support: [
    { id: "ntf-1", learner: "Yaw Asante", type: "access.warning.day9", channel: "whatsapp", status: "failed", error: "Template not approved", sent_at: d(2).slice(0, 16) },
    { id: "ntf-2", learner: "Yaw Asante", type: "access.warning.day9", channel: "sms", status: "delivered", error: "", sent_at: d(2).slice(0, 16) },
    { id: "ntf-3", learner: "Efua Quaye", type: "payment.receipt", channel: "email", status: "delivered", error: "", sent_at: d(8).slice(0, 16) },
  ],
  identity: [
    { id: "idc-1", learner: "akua@example.com", status: "pending", submitted: d(0).slice(0, 16), reviewed: "", reason: "" },
    { id: "idc-2", learner: "kwame@example.com", status: "approved", submitted: d(3).slice(0, 16), reviewed: d(3).slice(0, 16), reason: "" },
  ],
  results: [
    { id: "off-1", learner: "kwame@example.com", exam: "SY0-701", passed: true, score: "781", status: "pending", evidence: "score-report.pdf", submitted: d(1).slice(0, 16) },
  ],
  reports: [
    { id: "r-1", report: "cohort health", metric: "weekly_active_rate", value: 0.71, unit: "ratio", generated: d(0).slice(0, 16) },
    { id: "r-2", report: "drop off", metric: "lapsed_learners", value: 6, unit: "count", generated: d(0).slice(0, 16) },
    { id: "r-3", report: "mentor performance", metric: "median_review_hours", value: 31, unit: "hours", generated: d(0).slice(0, 16) },
    { id: "r-4", report: "revenue", metric: "revenue_pesewas", value: 1500000, unit: "pesewas", generated: d(0).slice(0, 16) },
  ],
  audit: [],
};

export const AUDIT: AuditEntry[] = [
  { id: "aud-1", actor: "admin@cohort", action: "certificates.revoke", target: "cert-3", reason: "Integrity case IC-14: shared answers", at: d(40), ip: "196.168.1.10" },
  { id: "aud-2", actor: "admin@cohort", action: "payments.refund", target: "pay-2", reason: "Charged twice", at: d(7), ip: "196.168.1.10" },
  { id: "aud-3", actor: "admin@cohort", action: "access.transition", target: "enr-4", reason: "Hospital stay, evidence seen", at: d(5), ip: "196.168.1.10" },
];

/* ---------- CMS ---------- */

export const CMS_ITEMS: ContentItem[] = [
  {
    id: "cms-1",
    kind: "lesson",
    title: "How data moves: packets and ports",
    track_slug: "cybersecurity",
    module_title: "Networking basics",
    status: "published",
    version: 3,
    author: "Efua Quaye",
    reviewer: "Fiifi Ankrah",
    updated_at: d(4),
    objective_tags: ["SY0-701 4.1"],
    body: {
      kind: "lesson",
      blocks: [
        { type: "text", text: "Every message you send online is cut into small pieces called **packets**." },
        { type: "heading", level: 2, text: "Ports are doors" },
        { type: "code", language: "bash", code: "ss -tuln" },
        { type: "callout", kind: "key", text: "Close ports you don't need." },
      ],
      check_questions: [
        { id: "q1", prompt: "Which port does HTTPS use by default?", options: [{ id: "a", text: "22" }, { id: "b", text: "443" }], answer: "b" },
      ],
    },
  },
  {
    id: "cms-2",
    kind: "practice",
    title: "Spot the risky ports",
    track_slug: "cybersecurity",
    module_title: "Networking basics",
    status: "in_review",
    version: 1,
    author: "Fiifi Ankrah",
    reviewer: null,
    updated_at: d(1),
    objective_tags: ["SY0-701 4.1"],
    body: {
      kind: "practice",
      instructions: "Print each risky port (21, 23, 3389) in input order, or `none`.",
      languages: ["python"],
      starter: { python: "import sys\nports = sys.stdin.read().split()\n" },
      solution:
        "import sys\nrisky={'21','23','3389'}\nout=[p for p in sys.stdin.read().split() if p in risky]\nprint('\\n'.join(out) if out else 'none')\n",
      sample_tests: [{ id: "s1", name: "Two risky ports", stdin: "22\n23\n443\n3389\n", expected: "23\n3389" }],
      hidden_tests: [{ id: "h1", name: "Empty", stdin: "", expected: "none" }],
      cpu_seconds: 2,
      memory_mb: 256,
      hints: ["Use a set.", "Filter with a list comprehension.", "Handle the empty case."],
    },
  },
  {
    id: "cms-3",
    kind: "lab",
    title: "Lab: explore a Linux network",
    track_slug: "cybersecurity",
    module_title: "Networking basics",
    status: "approved",
    version: 2,
    author: "Efua Quaye",
    reviewer: "Fiifi Ankrah",
    updated_at: d(3),
    objective_tags: ["SY0-701 4.1"],
    body: {
      kind: "lab",
      image: "lab-linux-basics:1.2",
      setup_script: "#!/bin/bash\nsystemctl start telnet\n",
      checker_script: "#!/bin/bash\n! ss -tln | grep -q ':23 ' && grep -q 22 /home/learner/report.txt\n",
      time_limit_minutes: 60,
      instructions: "Find listening ports, stop telnet, write report.txt.",
    },
  },
  {
    id: "cms-4",
    kind: "question",
    title: "Default HTTPS port",
    track_slug: "cybersecurity",
    module_title: "Networking basics",
    status: "draft",
    version: 1,
    author: "Efua Quaye",
    reviewer: null,
    updated_at: d(0),
    objective_tags: ["SY0-701 4.1"],
    body: {
      kind: "question",
      type: "single",
      exam_code: "SY0-701",
      domain: "4.0 Security Operations",
      objective: "4.1",
      difficulty: 1,
      stem: "A web server should only accept encrypted traffic. Which port should be open?",
      options: [
        { id: "a", text: "80", correct: false, explanation: "Port 80 is plain HTTP." },
        { id: "b", text: "443", correct: true, explanation: "HTTPS listens on 443 by default." },
        { id: "c", text: "23", correct: false, explanation: "Telnet, unencrypted." },
        { id: "d", text: "21", correct: false, explanation: "FTP, unencrypted." },
      ],
      scoring: "all_or_nothing",
      original_confirmed: false,
    },
  },
];

export const COVERAGE: CoverageRow[] = [
  { objective: "2.2", domain: "2.0 Threats", description: "Threat vectors and attack surfaces", lessons: 1, tasks: 0, questions: 4 },
  { objective: "2.3", domain: "2.0 Threats", description: "Types of vulnerabilities", lessons: 2, tasks: 1, questions: 9 },
  { objective: "2.4", domain: "2.0 Threats", description: "Indicators of malicious activity", lessons: 0, tasks: 0, questions: 0 },
  { objective: "3.2", domain: "3.0 Architecture", description: "Secure enterprise infrastructure", lessons: 1, tasks: 0, questions: 2 },
  { objective: "4.1", domain: "4.0 Operations", description: "Security techniques for computing resources", lessons: 3, tasks: 2, questions: 14 },
  { objective: "4.4", domain: "4.0 Operations", description: "Security alerting and monitoring", lessons: 1, tasks: 2, questions: 6 },
  { objective: "4.5", domain: "4.0 Operations", description: "Enterprise capabilities to enhance security", lessons: 0, tasks: 1, questions: 3 },
  { objective: "4.9", domain: "4.0 Operations", description: "Data sources to support an investigation", lessons: 1, tasks: 1, questions: 5 },
];
